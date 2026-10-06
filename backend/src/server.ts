import { app } from './app.js';
import { checkDbHealth, closePool } from './database/index.js';

const PORT = parseInt(process.env.PORT || '5000', 10);

const server = app.listen(PORT, async () => {
  console.log(`=========================================`);
  console.log(`🚀 ParkWise Backend Server running on port ${PORT}`);
  console.log(`📍 Health Check URL: http://localhost:${PORT}/health`);
  console.log(`=========================================`);

  // Acceptance Criterion: Health check ping successfully verifies database connectivity on server startup
  try {
    const health = await checkDbHealth();
    if (health.status === 'healthy') {
      console.log(`✅ [Database Health Check] Connection established successfully! (Latency: ${health.latencyMs}ms)`);
      console.log(`📊 [Pool Stats] Total: ${health.pool.totalCount} | Idle: ${health.pool.idleCount} | Waiting: ${health.pool.waitingCount}`);
    } else {
      console.warn(`⚠️ [Database Health Check] Database connection ping failed: ${health.error}`);
      console.warn(`👉 Make sure PostgreSQL is running (e.g. "docker compose up -d db")`);
    }
  } catch (error) {
    console.error(`❌ [Database Health Check] Unexpected error during initial ping:`, error);
  }
});

// Graceful Shutdown
async function handleShutdown(signal: string) {
  console.log(`\n[Server] Received ${signal}. Initiating graceful shutdown...`);
  server.close(async () => {
    console.log('[Server] HTTP server closed.');
    await closePool();
    console.log('[Server] Graceful shutdown completed.');
    process.exit(0);
  });

  // Force exit after 10s if graceful shutdown hangs
  setTimeout(() => {
    console.error('[Server] Forcing shutdown after timeout.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

