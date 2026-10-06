import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getDatabaseConfig } from '../../config/db.config.js';
import { checkDbHealth } from '../health.js';
import { withTransaction, query } from '../query.js';
import { pool } from '../pool.js';

describe('Database Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  it('should parse individual environment variables correctly', () => {
    process.env.DB_HOST = 'custom-host';
    process.env.DB_PORT = '5433';
    process.env.DB_NAME = 'custom_db';
    process.env.DB_USER = 'custom_user';
    process.env.DB_PASSWORD = 'custom_password';
    process.env.DB_POOL_MIN = '3';
    process.env.DB_POOL_MAX = '15';

    // Clear DATABASE_URL to test individual vars
    delete process.env.DATABASE_URL;

    const config = getDatabaseConfig();
    expect(config.host).toBe('custom-host');
    expect(config.port).toBe(5433);
    expect(config.database).toBe('custom_db');
    expect(config.user).toBe('custom_user');
    expect(config.password).toBe('custom_password');
    expect(config.min).toBe(3);
    expect(config.max).toBe(15);
  });

  it('should support DATABASE_URL fallback when host and user are omitted', () => {
    delete process.env.DB_HOST;
    delete process.env.DB_USER;
    process.env.DATABASE_URL = 'postgresql://dbuser:secret@remotedb:5432/proddb';

    const config = getDatabaseConfig();
    expect(config.connectionString).toBe('postgresql://dbuser:secret@remotedb:5432/proddb');
  });
});

describe('Database Query and Transactions', () => {
  it('withTransaction should commit on success and release client', async () => {
    const mockClient = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      release: vi.fn(),
    };

    vi.spyOn(pool, 'connect').mockResolvedValue(mockClient as any);

    const result = await withTransaction(async (client) => {
      await client.query('SELECT 1');
      return 'transaction_ok';
    });

    expect(result).toBe('transaction_ok');
    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });

  it('withTransaction should rollback on error and rethrow', async () => {
    const mockClient = {
      query: vi.fn().mockImplementation((sql: string) => {
        if (sql === 'BEGIN' || sql === 'ROLLBACK') return Promise.resolve();
        if (sql === 'FAIL') return Promise.reject(new Error('Simulated failure'));
        return Promise.resolve();
      }),
      release: vi.fn(),
    };

    vi.spyOn(pool, 'connect').mockResolvedValue(mockClient as any);

    await expect(
      withTransaction(async (client) => {
        await client.query('FAIL');
      })
    ).rejects.toThrow('Simulated failure');

    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });
});

describe('Database Health Check', () => {
  it('should return healthy status when ping query succeeds', async () => {
    vi.spyOn(pool, 'query').mockResolvedValue({
      rows: [{ ping: 1 }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    } as any);

    const health = await checkDbHealth();
    expect(health.status).toBe('healthy');
    expect(health.latencyMs).toBeGreaterThanOrEqual(0);
    expect(health.pool).toBeDefined();
    expect(health.error).toBeUndefined();
  });

  it('should return unhealthy status when ping query fails', async () => {
    vi.spyOn(pool, 'query').mockRejectedValue(new Error('Connection refused'));

    const health = await checkDbHealth();
    expect(health.status).toBe('unhealthy');
    expect(health.error).toBe('Connection refused');
  });
});

