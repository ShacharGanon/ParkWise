import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { checkDbHealth } from './database/index.js';

export const app = express();

app.use(cors());
app.use(express.json());

// Base Route
app.get('/', (_req: Request, res: Response) => {
  res.json({
    name: 'ParkWise Backend API',
    status: 'running',
    version: '1.0.0',
  });
});

// Health check endpoint for monitoring and container orchestration
const healthHandler = async (_req: Request, res: Response) => {
  const dbHealth = await checkDbHealth();

  const isHealthy = dbHealth.status === 'healthy';
  const statusCode = isHealthy ? 200 : 503;

  return res.status(statusCode).json({
    status: isHealthy ? 'ok' : 'degraded',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: dbHealth,
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
