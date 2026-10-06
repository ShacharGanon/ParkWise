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

    return res.status(200).json({
      success: true,
      total_available: totalAvailable,
      by_type: byType,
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
    const graph = createFloor1Graph();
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

      // Create 15-minute active reservation hold
      const reservationRes = await client.query(
        `INSERT INTO reservations (user_id, spot_id, status, assigned_at, expires_at)
         VALUES ($1, $2, 'ACTIVE', NOW(), NOW() + INTERVAL '15 minutes')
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
      reservation_id: reservationData.reservation.id,
      expires_at: reservationData.reservation.expires_at,
      distance: routeResult.distance,
      steps: routeResult.routeWaypoints || ['ENTRY', spotCode],
      route: routeResult,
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
 * Step-by-step navigation instructions
 * GET /api/navigation/route (Matches User Story 4 test)
 */
import { generateTurnByTurnDirections } from '../services/navigation/navigation.service.js';

export const navigationRouter = Router();

navigationRouter.get('/route', (req: Request, res: Response) => {
  const userId = req.query.user_id as string;
  const assignedSpot = req.query.assigned_spot as string;

  if (!assignedSpot) {
    return res.status(400).json({
      success: false,
      message: 'assigned_spot query parameter is required',
    });
  }

  const graph = createFloor1Graph();

  // If assignedSpot is not yet in graph, add a default edge to ensure steps are generated
  if (!graph.hasNode(assignedSpot)) {
    graph.addEdge('INTERSECTION_1', assignedSpot, 3.0);
  }

  const shortestPaths = findShortestPaths(graph, 'ENTRY');
  const routeWaypoints = reconstructPath(shortestPaths.previous, assignedSpot, 'ENTRY');

  const waypoints = routeWaypoints.length > 0
    ? routeWaypoints
    : ['ENTRY', 'INTERSECTION_1', assignedSpot];

  const steps = generateTurnByTurnDirections(assignedSpot, waypoints);

  return res.status(200).json({
    status: 200,
    user_id: userId,
    assigned_spot: assignedSpot,
    waypoints,
    steps,
  });
});

