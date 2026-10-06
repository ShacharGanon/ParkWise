import dotenv from 'dotenv';
import type { PoolConfig } from 'pg';

dotenv.config();

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password?: string;
  min: number;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  connectionString?: string;
}

export function getDatabaseConfig(): PoolConfig {
  const connectionString = process.env.DATABASE_URL;

  const baseConfig: PoolConfig = {
    min: parseInt(process.env.DB_POOL_MIN || '2', 10),
    max: parseInt(process.env.DB_POOL_MAX || '10', 10),
    idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT_MS || '30000', 10),
    connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT_MS || '5000', 10),
  };

  if (connectionString && (!process.env.DB_HOST && !process.env.DB_USER)) {
    return {
      ...baseConfig,
      connectionString,
    };
  }

  return {
    ...baseConfig,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'parkwise_db',
    user: process.env.DB_USER || 'parkwise_user',
    password: process.env.DB_PASSWORD || 'parkwise_password',
    connectionString: connectionString || undefined,
  };
}

export const dbConfig = getDatabaseConfig();
