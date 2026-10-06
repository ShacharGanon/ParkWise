import type { QueryResult, QueryResultRow, PoolClient } from 'pg';
import { pool } from './pool.js';

/**
 * Execute a parameterized SQL query using the connection pool.
 * Automatically handles client checkout and return.
 * 
 * @param text SQL query string with parameter placeholders ($1, $2, etc.)
 * @param params Array of parameter values
 */
export async function query<R extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<R>> {
  const start = Date.now();
  try {
    const result = await pool.query<R>(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === 'development') {
      // debug metrics can be logged here
    }
    return result;
  } catch (error) {
    console.error(`[Database Query Error] Failed query: "${text}"`, error);
    throw error;
  }
}

/**
 * Executes a sequence of database operations within an atomic ACID transaction.
 * 
 * 1. Checks out a client from the pool
 * 2. Issues 'BEGIN'
 * 3. Invokes the provided callback function with the transaction client
 * 4. Issues 'COMMIT' on success
 * 5. Issues 'ROLLBACK' if any error is thrown
 * 6. Always releases the client back to the pool in the finally block
 * 
 * @param callback Function receiving a PoolClient to perform transactional operations
 * @returns The return value of the callback
 */
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('[Database Transaction Error] Rollback failed:', rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}
