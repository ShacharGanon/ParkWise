import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { pool } from '../../../database/index.js';
import {
  expireOverdueReservations,
  getRecentExpirationAudits,
  clearAuditBuffer,
  ExpirationWorker,
} from '../index.js';

describe('Background Expiration Service (PW-20)', () => {
  let mockClient: any;

  beforeEach(() => {
    clearAuditBuffer();
    vi.restoreAllMocks();

    mockClient = {
      query: vi.fn(),
      release: vi.fn(),
    };

    vi.spyOn(pool, 'connect').mockResolvedValue(mockClient as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC1 & AC2: automatically identifies overdue reservations, marks them EXPIRED, and releases spots to AVAILABLE', async () => {
    const pastDate = new Date(Date.now() - 15 * 60 * 1000); // 15 mins ago

    mockClient.query.mockImplementation(async (sql: string, params?: any[]) => {
      if (sql === 'BEGIN' || sql === 'COMMIT') {
        return { rows: [] };
      }
      // 1. SELECT query to find overdue reservations
      if (sql.includes('SELECT') && sql.includes('reservations r')) {
        return {
          rows: [
            {
              reservation_id: 101,
              spot_id: 1,
              user_id: 10,
              expires_at: pastDate,
              spot_code: 'A01',
            },
            {
              reservation_id: 102,
              spot_id: 2,
              user_id: 12,
              expires_at: pastDate,
              spot_code: 'A02',
            },
          ],
          rowCount: 2,
        };
      }
      // 2. UPDATE reservations or parking_spots
      if (sql.includes('UPDATE reservations')) {
        expect(params).toEqual([[101, 102]]);
        return { rows: [], rowCount: 2 };
      }
      if (sql.includes('UPDATE parking_spots')) {
        expect(params).toEqual([[1, 2]]);
        return { rows: [], rowCount: 2 };
      }
      return { rows: [] };
    });

    const result = await expireOverdueReservations();

    expect(result.expiredCount).toBe(2);
    expect(result.events.length).toBe(2);
    expect(result.events[0].reservationId).toBe(101);
    expect(result.events[0].spotCode).toBe('A01');
    expect(result.events[1].reservationId).toBe(102);
    expect(result.events[1].spotCode).toBe('A02');

    // Verify ACID transaction lifecycle
    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });

  it('AC1: handles gracefully when no reservations have expired', async () => {
    mockClient.query.mockImplementation(async (sql: string) => {
      if (sql === 'BEGIN' || sql === 'COMMIT') return { rows: [] };
      if (sql.includes('SELECT') && sql.includes('reservations r')) {
        return { rows: [], rowCount: 0 };
      }
      return { rows: [] };
    });

    const result = await expireOverdueReservations();

    expect(result.expiredCount).toBe(0);
    expect(result.events).toEqual([]);
    // Ensure no update queries were executed
    const calls = mockClient.query.mock.calls.map((c: any) => c[0]);
    expect(calls.some((c: string) => c.includes('UPDATE reservations'))).toBe(false);
    expect(calls.some((c: string) => c.includes('UPDATE parking_spots'))).toBe(false);
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
  });

  it('AC3: rolls back transaction when database error occurs during spot update', async () => {
    mockClient.query.mockImplementation(async (sql: string) => {
      if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.includes('SELECT') && sql.includes('reservations r')) {
        return {
          rows: [
            {
              reservation_id: 101,
              spot_id: 1,
              user_id: 10,
              expires_at: new Date(),
              spot_code: 'A01',
            },
          ],
        };
      }
      if (sql.includes('UPDATE reservations')) {
        return { rows: [] };
      }
      if (sql.includes('UPDATE parking_spots')) {
        throw new Error('Database disk error');
      }
      return { rows: [] };
    });

    await expect(expireOverdueReservations()).rejects.toThrow('Database disk error');

    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });

  it('AC4: records expiration events in audit buffer for monitoring', async () => {
    const pastDate = new Date();
    mockClient.query.mockImplementation(async (sql: string) => {
      if (sql === 'BEGIN' || sql === 'COMMIT') return { rows: [] };
      if (sql.includes('SELECT') && sql.includes('reservations r')) {
        return {
          rows: [
            {
              reservation_id: 999,
              spot_id: 42,
              user_id: 7,
              expires_at: pastDate,
              spot_code: 'B05',
            },
          ],
        };
      }
      return { rows: [] };
    });

    await expireOverdueReservations();

    const auditLogs = getRecentExpirationAudits();
    expect(auditLogs.length).toBe(1);
    expect(auditLogs[0].reservationId).toBe(999);
    expect(auditLogs[0].spotCode).toBe('B05');
    expect(auditLogs[0].userId).toBe(7);
    expect(auditLogs[0].processedAt).toBeInstanceOf(Date);
  });
});

describe('ExpirationWorker Lifecycle & Resilience (PW-20)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('AC3: starts worker, triggers recurring cycles, and stops cleanly', async () => {
    const worker = new ExpirationWorker(5000);
    const runCycleSpy = vi.spyOn(worker, 'runCycle').mockResolvedValue({
      expiredCount: 0,
      events: [],
      durationMs: 1,
    });

    worker.start();
    expect(worker.getStatus().isRunning).toBe(true);
    expect(runCycleSpy).toHaveBeenCalledTimes(1); // Immediate first run

    // Advance 5 seconds -> triggers next cycle
    await vi.advanceTimersByTimeAsync(5000);
    expect(runCycleSpy).toHaveBeenCalledTimes(2);

    // Advance another 5 seconds
    await vi.advanceTimersByTimeAsync(5000);
    expect(runCycleSpy).toHaveBeenCalledTimes(3);

    // Stop worker
    worker.stop();
    expect(worker.getStatus().isRunning).toBe(false);

    // Advance 10 seconds -> should not trigger again
    await vi.advanceTimersByTimeAsync(10000);
    expect(runCycleSpy).toHaveBeenCalledTimes(3);
  });

  it('AC3: handles cycle errors gracefully without throwing unhandled exceptions', async () => {
    const worker = new ExpirationWorker(10000);

    vi.spyOn(pool, 'connect').mockRejectedValue(new Error('Connection failure'));

    const result = await worker.runCycle();
    expect(result).toBeNull();
    expect(worker.getStatus().isProcessing).toBe(false);
  });
});

