import { Router, type Request, type Response } from 'express';
import { query } from '../database/index.js';

export const cvRouter = Router();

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

    return res.status(200).json({
      success: true,
      message: `Parking spot ${updatedSpot.spot_code} occupancy updated to ${updatedSpot.status}.`,
      spot: {
        spot_code: updatedSpot.spot_code,
        status: updatedSpot.status,
        spot_type: updatedSpot.spot_type,
        updated_at: updatedSpot.updated_at,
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
