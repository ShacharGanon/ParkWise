import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'parkwise_jwt_super_secret_key_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export interface TokenPayload {
  userId: number;
  email: string;
  preferredVehicleType?: string;
  [key: string]: any;
}

/**
 * Generates a signed JWT session token for an authenticated user.
 */
export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });
}

/**
 * Verifies and decodes a JWT token.
 */
export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_SECRET) as TokenPayload;
}
