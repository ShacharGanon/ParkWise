import { pool } from './pool.js';

export interface DbHealthStatus {
  status: 'healthy' | 'unhealthy';
  latencyMs: number;
  timestamp: string;
  pool: {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  };
  error?: string;
}

/**
 * Health check ping function that verifies PostgreSQL connectivity.
 * Performs a lightweight "SELECT 1 AS ping;" query and measures round-trip latency.
 */
export async function checkDbHealth(): Promise<DbHealthStatus> {
  const start = Date.now();
  const poolStats = {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  };

  try {
    const res = await pool.query('SELECT 1 AS ping;');
    const latencyMs = Date.now() - start;

    if (res.rows && res.rows.length > 0 && res.rows[0].ping === 1) {
      return {
        status: 'healthy',
        latencyMs,
        timestamp: new Date().toISOString(),
        pool: poolStats,
      };
    }

    return {
      status: 'unhealthy',
      latencyMs,
      timestamp: new Date().toISOString(),
      pool: poolStats,
      error: 'Unexpected ping response from database',
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return {
      status: 'unhealthy',
      latencyMs,
      timestamp: new Date().toISOString(),
      pool: poolStats,
      error: err?.message || 'Database connection error',
    };
  }
}
