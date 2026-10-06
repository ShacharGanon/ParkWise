import { checkDbHealth, closePool, dbConfig } from '../database/index.js';

async function main() {
  console.log('--- ParkWise Database Connection Ping ---');
  console.log(`Connecting to database at ${dbConfig.host}:${dbConfig.port}/${dbConfig.database} (user: ${dbConfig.user})...`);

  const health = await checkDbHealth();

  if (health.status === 'healthy') {
    console.log(`✅ Success! Database is healthy.`);
    console.log(`⏱️ Latency: ${health.latencyMs}ms`);
    console.log(`🏊 Pool Status: Total: ${health.pool.totalCount}, Idle: ${health.pool.idleCount}, Waiting: ${health.pool.waitingCount}`);
  } else {
    console.error(`❌ Database ping failed!`);
    console.error(`Error details: ${health.error}`);
  }

  await closePool();
  process.exit(health.status === 'healthy' ? 0 : 1);
}

main().catch(async (err) => {
  console.error('Unexpected script error:', err);
  await closePool();
  process.exit(1);
});

