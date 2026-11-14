import { Router, type Request, type Response } from 'express';
import { query } from '../database/index.js';

export const cvRouter = Router();

/**
 * Bulk sync calibrated spots configuration from Computer Vision calibration tool
 * POST /api/cv/sync-spots
 */
cvRouter.post('/sync-spots', async (req: Request, res: Response) => {
  try {
    const { spots } = req.body;
    if (!Array.isArray(spots) || spots.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: "spots" array is required and must not be empty.',
      });
    }

    const updated = [];
    const activeCodes: string[] = [];

    for (const spot of spots) {
      const code = String(spot.spot_code || '').toUpperCase().trim();
      const type = String(spot.spot_type || 'REGULAR').toUpperCase().trim();
      const distanceWeight = typeof spot.distance_weight === 'number' ? spot.distance_weight : 10.0;
      const centerX = Array.isArray(spot.center) ? spot.center[0] : (typeof spot.center_x === 'number' ? spot.center_x : null);
      const centerY = Array.isArray(spot.center) ? spot.center[1] : (typeof spot.center_y === 'number' ? spot.center_y : null);

      if (!code) continue;
      activeCodes.push(code);

      // Upsert into parking_spots table
      const upsertResult = await query(
        `INSERT INTO parking_spots (floor_id, spot_code, spot_type, status, distance_weight, center_x, center_y, updated_at)
         VALUES (1, $1, $2, 'AVAILABLE', $3, $4, $5, NOW())
         ON CONFLICT (spot_code) DO UPDATE
         SET spot_type = EXCLUDED.spot_type,
             distance_weight = EXCLUDED.distance_weight,
             center_x = EXCLUDED.center_x,
             center_y = EXCLUDED.center_y,
             updated_at = NOW()
         RETURNING id, spot_code, spot_type, status, distance_weight, center_x, center_y`,
        [code, type, distanceWeight, centerX, centerY]
      );

      if (upsertResult.rows[0]) {
        updated.push(upsertResult.rows[0]);
      }
    }

    // Clean up old spots that are no longer part of the new calibration layout!
    if (activeCodes.length > 0) {
      // First expire/cancel active reservations for spots being removed
      await query(
        `UPDATE reservations
         SET status = 'EXPIRED'
         WHERE spot_id IN (
           SELECT id FROM parking_spots WHERE spot_code != ALL($1::varchar[])
         ) AND status = 'ACTIVE'`,
        [activeCodes]
      );

      // Delete reservations for spots being removed so FK constraint doesn't block deletion
      await query(
        `DELETE FROM reservations
         WHERE spot_id IN (
           SELECT id FROM parking_spots WHERE spot_code != ALL($1::varchar[])
         )`,
        [activeCodes]
      );

      await query(
        `DELETE FROM parking_spots
         WHERE spot_code != ALL($1::varchar[])`,
        [activeCodes]
      );
    }

    return res.status(200).json({
      success: true,
      message: `Successfully synchronized ${updated.length} spots.`,
      spots: updated,
    });
  } catch (error: any) {
    console.error('[CV Sync-Spots Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to synchronize calibrated spots',
      error: error?.message,
    });
  }
});

/**
 * Update parking spot occupancy from Computer Vision detection events
 * POST /api/cv/spot-status
 * 
 * Acceptance Criterion 3: Physical vehicle detection events successfully update 
 * parking spot occupancy to reflect whether a spot is occupied or free.
 */
cvRouter.post('/spot-status', async (req: Request, res: Response) => {
  try {
    const { spot_code, occupied, status } = req.body;

    // Acceptance Criterion 4: Validation of incoming request data
    if (!spot_code || typeof spot_code !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: spot_code (string) is required.',
      });
    }

    if (occupied === undefined && status === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: Either "occupied" (boolean) or "status" (AVAILABLE/OCCUPIED) must be provided.',
      });
    }

    let targetStatus: 'AVAILABLE' | 'OCCUPIED';

    if (occupied !== undefined) {
      targetStatus = Boolean(occupied) ? 'OCCUPIED' : 'AVAILABLE';
    } else {
      const upperStatus = String(status).toUpperCase();
      if (upperStatus !== 'AVAILABLE' && upperStatus !== 'OCCUPIED') {
        return res.status(400).json({
          success: false,
          message: 'Validation failed: status must be either "AVAILABLE" or "OCCUPIED".',
        });
      }
      targetStatus = upperStatus as 'AVAILABLE' | 'OCCUPIED';
    }

    // Verify spot exists
    const spotCheck = await query(
      'SELECT id, spot_code, status, spot_type FROM parking_spots WHERE spot_code = $1',
      [spot_code.toUpperCase()]
    );

    if (spotCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Parking spot with code "${spot_code}" not found.`,
      });
    }

    const currentSpot = spotCheck.rows[0];

    // Protection for RESERVED spots (4-minute arrival hold):
    // When a driver reserves a spot, the camera will see an empty spot until they physically arrive.
    // We must NOT overwrite a RESERVED spot back to AVAILABLE while the 4-minute hold is still active.
    if (currentSpot.status === 'RESERVED' && targetStatus === 'AVAILABLE') {
      const activeRes = await query(
        `SELECT id, expires_at FROM reservations
         WHERE spot_id = $1 AND status = 'ACTIVE' AND expires_at > NOW()
         ORDER BY id DESC LIMIT 1`,
        [currentSpot.id]
      );

      if (activeRes.rows.length > 0) {
        // Driver is still within their 4-minute reservation window
        return res.status(200).json({
          success: true,
          message: `Spot ${currentSpot.spot_code} has an active 4-minute reservation hold. Preserving RESERVED state.`,
          spot: currentSpot,
        });
      }
    }

    // Update spot occupancy
    const updateResult = await query(
      `UPDATE parking_spots
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, spot_code, spot_type, status, updated_at`,
      [targetStatus, currentSpot.id]
    );

    const updatedSpot = updateResult.rows[0];

    // If car departed (status becomes AVAILABLE), expire any remaining active reservations
    if (targetStatus === 'AVAILABLE') {
      await query(
        `UPDATE reservations
         SET status = 'EXPIRED'
         WHERE spot_id = $1 AND status = 'ACTIVE'`,
        [currentSpot.id]
      );
    }

    // Calculate updated aggregated availability across all spot categories (User Story 5)
    const spotsByTypeResult = await query(
      `SELECT spot_type, COUNT(*)::int as count
       FROM parking_spots
       WHERE status = 'AVAILABLE'
       GROUP BY spot_type`
    );

    const availableResult = await query(
      `SELECT COUNT(*)::int as total_available
       FROM parking_spots
       WHERE status = 'AVAILABLE'`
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
      message: `Parking spot ${updatedSpot.spot_code} (${updatedSpot.spot_type}) occupancy updated to ${updatedSpot.status}.`,
      spot: {
        spot_code: updatedSpot.spot_code,
        status: updatedSpot.status,
        spot_type: updatedSpot.spot_type,
        updated_at: updatedSpot.updated_at,
      },
      availability: {
        total_available: totalAvailable,
        by_type: byType,
      },
    });
  } catch (error: any) {
    console.error('[CV Spot-Status Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update parking spot occupancy',
      error: error?.message,
    });
  }
});
