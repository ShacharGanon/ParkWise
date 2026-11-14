import { Router, type Request, type Response } from 'express';
import { query, withTransaction } from '../database/index.js';
import { createFloor1Graph } from '../engine/sampleTopology.js';
import { allocateOptimalSpot } from '../engine/allocator.js';
import { findShortestPaths, reconstructPath } from '../engine/dijkstra.js';

export const bookingRouter = Router();

/**
 * Live parking spots availability count
 * GET /api/booking/availability or GET /api/spots/availability
 * (Supports User Story 1 & User Story 6)
 */
bookingRouter.get('/availability', async (_req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const availableResult = await query(
      `SELECT COUNT(*)::int as total_available
       FROM parking_spots
       WHERE status = 'AVAILABLE'`
    );

    const spotsByTypeResult = await query(
      `SELECT spot_type, COUNT(*)::int as count
       FROM parking_spots
       WHERE status = 'AVAILABLE'
       GROUP BY spot_type`
    );

    const totalAvailable = availableResult.rows[0]?.total_available ?? 0;

    const byType: Record<string, number> = {
      REGULAR: 0,
      ELECTRIC: 0,
      ACCESSIBLE: 0,
    };

    for (const row of spotsByTypeResult.rows) {
      if (row.spot_type) {
        byType[row.spot_type] = row.count;
      }
    }

    // Also fetch the full list of spots for dynamic map rendering
    const allSpotsResult = await query(
      `SELECT id, spot_code, spot_type, status, distance_weight, center_x, center_y
       FROM parking_spots
       ORDER BY spot_code ASC`
    );

    return res.status(200).json({
      success: true,
      total_available: totalAvailable,
      by_type: byType,
      spots: allSpotsResult.rows,
    });
  } catch (error: any) {
    console.error('[Availability Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve spots availability',
      error: error?.message,
    });
  }
});

/**
 * Driver spot reservation & allocation
 * POST /api/booking/reserve (Matches User Story 3 and User Story 10)
 */
bookingRouter.post('/reserve', async (req: Request, res: Response) => {
  try {
    const userIdInput = req.body.driver_id || req.body.user_id;
    const requestedVehicleType = req.body.vehicle_type || 'REGULAR';

    // Query all available parking spots from the database
    const spotsResult = await query(
      `SELECT id, floor_id, spot_code, spot_type, status, distance_weight
       FROM parking_spots
       WHERE status = 'AVAILABLE'`
    );

    const availableSpots = spotsResult.rows;

    // Acceptance Criterion 2 & User Story 10: If no spots are available, notify lot is full
    if (availableSpots.length === 0) {
      return res.status(200).json({
        status: 'full',
        assigned_spot: null,
        message: 'The parking lot is full',
      });
    }

    // Build the parking lot routing graph and run the allocation algorithm from engine
    const graph = createFloor1Graph(availableSpots);
    const routeResult = allocateOptimalSpot(
      graph,
      'ENTRY',
      availableSpots,
      requestedVehicleType
    );

    // If allocation algorithm found no suitable spot (e.g. no accessible or EV spot available)
    if (!routeResult.success || !routeResult.allocatedSpot) {
      return res.status(200).json({
        status: 'full',
        assigned_spot: null,
        message: routeResult.message || 'The parking lot is full',
      });
    }

    const selectedSpot = routeResult.allocatedSpot;
    const spotId = selectedSpot.id;
    const spotCode = selectedSpot.spot_code || selectedSpot.code;

    // Acceptance Criterion 2: Reserve the selected spot atomically so no other driver can book it simultaneously
    const reservationData = await withTransaction(async (client) => {
      // Lock and update the spot to RESERVED
      const updateRes = await client.query(
        `UPDATE parking_spots
         SET status = 'RESERVED', updated_at = NOW()
         WHERE id = $1 AND status = 'AVAILABLE'
         RETURNING *`,
        [spotId]
      );

      // Handle race condition: Another driver grabbed this spot concurrently
      if (updateRes.rows.length === 0) {
        return null;
      }

      // Ensure valid integer user_id for the foreign key constraint
      let validUserId = 1;
      const parsedId = parseInt(String(userIdInput), 10);
      if (!isNaN(parsedId)) {
        const userExists = await client.query('SELECT id FROM users WHERE id = $1', [parsedId]);
        if (userExists.rows.length > 0) {
          validUserId = parsedId;
        }
      } else {
        // Fallback to first existing user
        const firstUser = await client.query('SELECT id FROM users LIMIT 1');
        if (firstUser.rows.length > 0) {
          validUserId = firstUser.rows[0].id;
        }
      }

      // Create 4-minute active reservation hold
      const reservationRes = await client.query(
        `INSERT INTO reservations (user_id, spot_id, status, assigned_at, expires_at)
         VALUES ($1, $2, 'ACTIVE', NOW(), NOW() + INTERVAL '4 minutes')
         RETURNING id, status, expires_at`,
        [validUserId, spotId]
      );

      return {
        reservation: reservationRes.rows[0],
        spot: updateRes.rows[0],
      };
    });

    if (!reservationData) {
      // Race condition occurred
      return res.status(200).json({
        status: 'full',
        assigned_spot: null,
        message: 'The selected spot was taken concurrently. Please retry.',
      });
    }

    return res.status(200).json({
      status: 'allocated',
      assigned_spot: spotCode,
      spot_type: selectedSpot.spot_type || selectedSpot.type,
      reservation_id: reservationData.reservation.id,
      expires_at: reservationData.reservation.expires_at,
      distance: routeResult.distance,
      steps: routeResult.routeWaypoints || ['ENTRY', spotCode],
      route: routeResult,
      is_fallback: routeResult.isFallback || false,
      fallback_notice: routeResult.fallbackNotice,
    });
  } catch (error: any) {
    console.error('[Booking Reserve Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to reserve parking spot',
      error: error?.message,
    });
  }
});

/**
 * Cancel reservation and release spot back to AVAILABLE
 * POST /api/booking/cancel
 */
bookingRouter.post('/cancel', async (req: Request, res: Response) => {
  try {
    const { reservation_id, spot_code } = req.body;

    if (!reservation_id && !spot_code) {
      return res.status(400).json({
        success: false,
        message: 'Either reservation_id or spot_code must be provided',
      });
    }

    const released = await withTransaction(async (client) => {
      let spotId: number | null = null;

      if (reservation_id) {
        const resCheck = await client.query(
          `UPDATE reservations
           SET status = 'EXPIRED'
           WHERE id = $1 AND status = 'ACTIVE'
           RETURNING spot_id`,
          [reservation_id]
        );
        if (resCheck.rows.length > 0) {
          spotId = resCheck.rows[0].spot_id;
        }
      }

      if (spot_code) {
        const spotCheck = await client.query(
          `SELECT id FROM parking_spots WHERE spot_code = $1`,
          [String(spot_code).toUpperCase().trim()]
        );
        if (spotCheck.rows.length > 0) {
          spotId = spotCheck.rows[0].id;
        }
      }

      if (spotId) {
        // Release spot back to AVAILABLE
        await client.query(
          `UPDATE parking_spots
           SET status = 'AVAILABLE', updated_at = NOW()
           WHERE id = $1`,
          [spotId]
        );

        // Expire any lingering active reservation for this spot
        await client.query(
          `UPDATE reservations
           SET status = 'EXPIRED'
           WHERE spot_id = $1 AND status = 'ACTIVE'`,
          [spotId]
        );

        return true;
      }

      return false;
    });

    return res.status(200).json({
      success: true,
      message: 'Reservation cancelled and parking spot released back to available.',
      released,
    });
  } catch (error: any) {
    console.error('[Booking Cancel Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel reservation',
      error: error?.message,
    });
  }
});

/**
 * Report an issue with an assigned parking spot (e.g. blocked, occupied, damaged)
 * POST /api/booking/report-issue
 * Changes spot status to 'ISSUE', logs the incident, and records it in spot_issues table
 */
bookingRouter.post('/report-issue', async (req: Request, res: Response) => {
  try {
    const { spot_code, user_id, reservation_id, reason } = req.body;

    if (!spot_code) {
      return res.status(400).json({
        success: false,
        message: 'spot_code is required',
      });
    }

    const cleanSpotCode = String(spot_code).toUpperCase().trim();
    console.warn(`🚨 [PARKING MANAGEMENT ALERT] Issue reported by driver for spot ${cleanSpotCode}! Reason: ${reason || 'Spot Blocked/Occupied'}`);

    const result = await withTransaction(async (client) => {
      // Find spot
      const spotRes = await client.query(
        'SELECT id, spot_code, spot_type FROM parking_spots WHERE spot_code = $1',
        [cleanSpotCode]
      );

      if (spotRes.rows.length === 0) {
        return null;
      }

      const spotId = spotRes.rows[0].id;

      // Update spot status to ISSUE
      await client.query(
        `UPDATE parking_spots
         SET status = 'ISSUE', updated_at = NOW()
         WHERE id = $1`,
        [spotId]
      );

      // Cancel/expire previous active reservation for this spot
      if (reservation_id) {
        await client.query(
          `UPDATE reservations
           SET status = 'EXPIRED'
           WHERE id = $1 AND status = 'ACTIVE'`,
          [reservation_id]
        );
      } else {
        await client.query(
          `UPDATE reservations
           SET status = 'EXPIRED'
           WHERE spot_id = $1 AND status = 'ACTIVE'`,
          [spotId]
        );
      }

      // Record issue in spot_issues table
      const parsedUserId = parseInt(String(user_id), 10) || 1;
      await client.query(
        `INSERT INTO spot_issues (spot_id, spot_code, user_id, issue_type, created_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [spotId, cleanSpotCode, parsedUserId, reason || 'BLOCKED_OR_OCCUPIED']
      );

      return {
        spot_code: cleanSpotCode,
        status: 'ISSUE',
      };
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: `Spot ${cleanSpotCode} not found`,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Issue logged for spot ${cleanSpotCode}. Spot status marked as ISSUE.`,
      spot: result,
    });
  } catch (error: any) {
    console.error('[Booking Report Issue Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to report spot issue',
      error: error?.message,
    });
  }
});




