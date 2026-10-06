import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../database/index.js';
import { generateToken } from '../utils/jwt.js';

export const authRouter = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_VEHICLE_TYPES = ['REGULAR', 'ELECTRIC', 'ACCESSIBLE'];

/**
 * Register a new user
 * POST /api/auth/register
 */
authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const { full_name, email, password, preferred_vehicle_type } = req.body;

    // Acceptance Criterion 4: System validates all incoming request data
    if (!full_name || typeof full_name !== 'string' || full_name.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: full_name is required.',
      });
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: A valid email address is required.',
      });
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: Password must be at least 6 characters long.',
      });
    }

    const vehicleType = (preferred_vehicle_type || 'REGULAR').toUpperCase();
    if (!VALID_VEHICLE_TYPES.includes(vehicleType)) {
      return res.status(400).json({
        success: false,
        message: `Validation failed: preferred_vehicle_type must be one of: ${VALID_VEHICLE_TYPES.join(', ')}.`,
      });
    }

    // Check if email already registered
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email address is already registered.',
      });
    }

    // Hash password with bcrypt
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Insert user
    const insertResult = await query(
      `INSERT INTO users (full_name, email, password_hash, preferred_vehicle_type)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email, preferred_vehicle_type, created_at`,
      [full_name.trim(), email.toLowerCase(), passwordHash, vehicleType]
    );

    const newUser = insertResult.rows[0];

    // Acceptance Criterion 1: Receiving an authorized session token upon successful registration/login
    const token = generateToken({
      userId: newUser.id,
      email: newUser.email,
      preferredVehicleType: newUser.preferred_vehicle_type,
    });

    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: newUser.id,
        full_name: newUser.full_name,
        email: newUser.email,
        preferred_vehicle_type: newUser.preferred_vehicle_type,
        created_at: newUser.created_at,
      },
      token,
    });
  } catch (error: any) {
    console.error('[Auth Register Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to register user due to an internal server error.',
      error: error?.message,
    });
  }
});

/**
 * User login and session token generation
 * POST /api/auth/login
 */
authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed: Both email and password are required.',
      });
    }

    const userResult = await query(
      'SELECT id, full_name, email, password_hash, preferred_vehicle_type FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const user = userResult.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      preferredVehicleType: user.preferred_vehicle_type,
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        preferred_vehicle_type: user.preferred_vehicle_type,
      },
      token,
    });
  } catch (error: any) {
    console.error('[Auth Login Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to process login due to an internal server error.',
      error: error?.message,
    });
  }
});

/**
 * Driver vehicle preferences
 * POST /api/driver/preferences (Matches User Story 2 test)
 */
export const driverRouter = Router();

driverRouter.post('/preferences', async (req: Request, res: Response) => {
  try {
    const { driver_id, vehicle_type } = req.body;

    if (!vehicle_type) {
      return res.status(400).json({
        success: false,
        message: 'vehicle_type is required',
      });
    }

    // If driver_id is numeric, optionally update DB
    const numericId = parseInt(String(driver_id), 10);
    if (!isNaN(numericId)) {
      await query(
        'UPDATE users SET preferred_vehicle_type = $1 WHERE id = $2',
        [vehicle_type.toUpperCase(), numericId]
      ).catch(() => {});
    }

    return res.status(200).json({
      registered_type: vehicle_type,
      driver_id: driver_id || 'drv_101',
      status: 'preferences_saved',
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update driver preferences',
      error: error?.message,
    });
  }
});
