import { withTransaction } from '../../database/index.js';
import { ExpirationBatchResult, ExpirationEvent } from './types.js';

// In-memory audit ring buffer for tracking/monitoring
const MAX_AUDIT_LOG_SIZE = 100;
const auditEventsBuffer: ExpirationEvent[] = [];

/**
 * Returns recent expiration events for monitoring and auditing
 */
export function getRecentExpirationAudits(): ExpirationEvent[] {
  return [...auditEventsBuffer];
}

/**
 * Clears in-memory audit buffer (useful for testing)
 */
export function clearAuditBuffer(): void {
  auditEventsBuffer.length = 0;
}

/**
 * Atomically marks overdue active reservations as EXPIRED
 * and restores associated parking spots to AVAILABLE status.
 * Executes within an atomic ACID transaction.
 */
export async function expireOverdueReservations(): Promise<ExpirationBatchResult> {
  const startTime = Date.now();

  return await withTransaction(async (client) => {
    // 1. Identify active reservations that have exceeded their designated arrival time limit
    // Row-lock reservations to prevent race conditions with active driver arrivals or cancellations
    const findQuery = `
      SELECT 
        r.id AS reservation_id, 
        r.spot_id, 
        r.user_id, 
        r.expires_at, 
        s.spot_code
      FROM reservations r
      JOIN parking_spots s ON s.id = r.spot_id
      WHERE r.status = 'ACTIVE' 
        AND r.expires_at <= CURRENT_TIMESTAMP
        AND s.status = 'RESERVED'
      FOR UPDATE OF r
    `;
    const overdueResult = await client.query(findQuery);

    if (overdueResult.rows.length === 0) {
      return {
        expiredCount: 0,
        events: [],
        durationMs: Date.now() - startTime,
      };
    }

    const reservationIds = overdueResult.rows.map((row) => row.reservation_id);
    const spotIds = overdueResult.rows.map((row) => row.spot_id);

    // 2. Mark overdue reservations as EXPIRED
    const updateReservationsQuery = `
      UPDATE reservations
      SET status = 'EXPIRED'
      WHERE id = ANY($1::int[])
    `;
    await client.query(updateReservationsQuery, [reservationIds]);

    // 3. Promptly return associated parking spots to AVAILABLE status
    const updateSpotsQuery = `
      UPDATE parking_spots
      SET status = 'AVAILABLE', updated_at = CURRENT_TIMESTAMP
      WHERE id = ANY($1::int[]) AND status = 'RESERVED'
    `;
    await client.query(updateSpotsQuery, [spotIds]);

    // 4. Record and track expiration events for auditing and monitoring
    const processedAt = new Date();
    const events: ExpirationEvent[] = overdueResult.rows.map((row) => ({
      reservationId: Number(row.reservation_id),
      spotId: Number(row.spot_id),
      spotCode: row.spot_code,
      userId: Number(row.user_id),
      expiresAt: new Date(row.expires_at),
      processedAt,
    }));

    for (const event of events) {
      console.log(
        `[AUDIT: RESERVATION_EXPIRED] ` +
          JSON.stringify({
            event: 'RESERVATION_EXPIRED',
            reservationId: event.reservationId,
            spotCode: event.spotCode,
            spotId: event.spotId,
            userId: event.userId,
            expiresAt: event.expiresAt.toISOString(),
            processedAt: event.processedAt.toISOString(),
          })
      );

      auditEventsBuffer.unshift(event);
      if (auditEventsBuffer.length > MAX_AUDIT_LOG_SIZE) {
        auditEventsBuffer.pop();
      }
    }

    return {
      expiredCount: events.length,
      events,
      durationMs: Date.now() - startTime,
    };
  });
}

