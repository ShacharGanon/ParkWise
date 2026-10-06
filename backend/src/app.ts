סimport express, { type Request, type Response } from 'express';
import cors from 'cors';
import { checkDbHealth } from './database/index.js';
import { getRecentExpirationAudits, expireOverdueReservations } from './services/expiration/index.js';
import { getRecentExpirationAudits, expireOverdueReservations } from './services/expiration/index.js';
import { authRouter, driverRouter } from './routes/auth.routes.js';
import { bookingRouter, navigationRouter } from './routes/booking.routes.js';
import { cvRouter } from './routes/cv.routes.js';
import { errorHandler } from './middleware/error.middleware.js';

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

// Background Expiration Auditing and Monitoring endpoints (PW-20)
app.get('/api/reservations/expired/audit', (_req: Request, res: Response) => {
  const events = getRecentExpirationAudits();
  res.json({
    status: 'ok',
    totalEvents: events.length,
    events,
  });
});

app.post('/api/reservations/expired/trigger', async (_req: Request, res: Response) => {
  try {
    const result = await expireOverdueReservations();
    res.json({
      status: 'ok',
      result,
    });
  } catch (error: any) {
    res.status(500).json({
      status: 'error',
      message: error.message,
    });
  }
});


// Background Expiration Auditing and Monitoring endpoints (PW-20)
app.get('/api/reservations/expired/audit', (_req: Request, res: Response) => {
  const events = getRecentExpirationAudits();
  res.json({
    status: 'ok',
    totalEvents: events.length,
    events,
  });
});

app.post('/api/reservations/expired/trigger', async (_req: Request, res: Response) => {
  try {
    const result = await expireOverdueReservations();
    res.json({
      status: 'ok',
      result,
    });
  } catch (error: any) {
    res.status(500).json({
      status: 'error',
      message: error.message,
    });
  }
});


// Core REST API Routes
app.use('/api/auth', authRouter);
app.use('/api/driver', driverRouter);
app.use('/api/booking', bookingRouter);
app.use('/api/navigation', navigationRouter);
app.use('/api/cv', cvRouter);

// Global Error Handling Middleware
app.use(errorHandler);
