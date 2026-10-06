import pg from 'pg';
import { dbConfig } from '../config/db.config.js';

const { Pool } = pg;

export const pool = new Pool(dbConfig);

// Pool event listeners
pool.on('connect', () => {
  // Connection acquired/opened in the pool
});

pool.on('error', (err: Error) => {
  console.error('[Database Pool Error]: Unexpected error on idle database client', err);
});

pool.on('remove', () => {
  // Client removed from the pool
});

/**
 * Gracefully close all active connections in the pool.
 */
export async function closePool(): Promise<void> {
  console.log('[Database] Closing database connection pool...');
  await pool.end();
  console.log('[Database] Database connection pool closed.');
}
