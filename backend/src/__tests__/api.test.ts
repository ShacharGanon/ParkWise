import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import * as dbModule from '../database/index.js';
import bcrypt from 'bcryptjs';

describe('Core REST API Endpoints', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('User Authentication & Registration (Acceptance Criterion 1 & 4)', () => {
    it('should successfully register a new user and return an authorized JWT session token', async () => {
      // Mock duplicate check -> not found
      vi.spyOn(dbModule, 'query')
        .mockResolvedValueOnce({ rows: [] } as any) // email check
        .mockResolvedValueOnce({
          rows: [
            {
              id: 10,
              full_name: 'יוסי כהן',
              email: 'yossi@parkwise.com',
              preferred_vehicle_type: 'REGULAR',
              created_at: new Date().toISOString(),
            },
          ],
        } as any); // insert

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          full_name: 'יוסי כהן',
          email: 'yossi@parkwise.com',
          password: 'secretPassword123',
          preferred_vehicle_type: 'REGULAR',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.user.email).toBe('yossi@parkwise.com');
      expect(res.body.token).toBeDefined();
      expect(typeof res.body.token).toBe('string');
    });

    it('should reject registration if email is already taken (409 Conflict)', async () => {
      vi.spyOn(dbModule, 'query').mockResolvedValueOnce({
        rows: [{ id: 1 }],
      } as any);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          full_name: 'ישראל ישראלי',
          email: 'test@parkwise.com',
          password: 'password123',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already registered');
    });

    it('should reject invalid registration data with 400 Bad Request (Validation)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          full_name: '',
          email: 'invalid-email',
          password: '123', // too short
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Validation failed');
    });

    it('should successfully authenticate user with correct credentials and return session token', async () => {
      const hashedPassword = await bcrypt.hash('myPassword123', 10);

      vi.spyOn(dbModule, 'query').mockResolvedValueOnce({
        rows: [
          {
            id: 5,
            full_name: 'דנה לוי',
            email: 'dana@parkwise.com',
            password_hash: hashedPassword,
            preferred_vehicle_type: 'ELECTRIC',
          },
        ],
      } as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'dana@parkwise.com',
          password: 'myPassword123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('dana@parkwise.com');
    });

    it('should reject login with incorrect credentials (401 Unauthorized)', async () => {
      const hashedPassword = await bcrypt.hash('correctPassword', 10);

      vi.spyOn(dbModule, 'query').mockResolvedValueOnce({
        rows: [
          {
            id: 5,
            email: 'dana@parkwise.com',
            password_hash: hashedPassword,
          },
        ],
      } as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'dana@parkwise.com',
          password: 'wrongPassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid email or password');
    });

    it('should register driver vehicle preference (User Story 2)', async () => {
      const res = await request(app)
        .post('/api/driver/preferences')
        .send({
          driver_id: 'drv_101',
          vehicle_type: 'Accessible',
        });

      expect(res.status).toBe(200);
      expect(res.body.registered_type).toBe('Accessible');
    });
  });

  describe('Driver Reservations & Allocation Process (Acceptance Criterion 2)', () => {
    it('should allocate and reserve spot successfully (User Story 3)', async () => {
      // Mock available spots
      vi.spyOn(dbModule, 'query').mockResolvedValueOnce({
        rows: [
          { id: 1, spot_code: 'A01', spot_type: 'REGULAR', status: 'AVAILABLE', distance_weight: 1.0 },
          { id: 2, spot_code: 'A02', spot_type: 'REGULAR', status: 'AVAILABLE', distance_weight: 1.2 },
        ],
      } as any);

      // Mock withTransaction
      vi.spyOn(dbModule, 'withTransaction').mockImplementation(async (callback: any) => {
        const mockClient = {
          query: vi.fn().mockImplementation((sql: string) => {
            if (sql.includes('UPDATE parking_spots')) {
              return Promise.resolve({ rows: [{ id: 1, spot_code: 'A01', status: 'RESERVED' }] });
            }
            if (sql.includes('INSERT INTO reservations')) {
              return Promise.resolve({ rows: [{ id: 101, status: 'ACTIVE', expires_at: new Date().toISOString() }] });
            }
            return Promise.resolve({ rows: [{ id: 1 }] });
          }),
        };
        return callback(mockClient);
      });

      const res = await request(app)
        .post('/api/booking/reserve')
        .send({
          driver_id: 'drv_101',
          vehicle_type: 'Regular',
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('allocated');
      expect(res.body.assigned_spot).toBe('A01');
      expect(res.body.steps).toBeDefined();
      expect(res.body.steps.length).toBeGreaterThan(0);
    });

    it('should notify driver when lot is full (User Story 10)', async () => {
      // Mock no available spots
      vi.spyOn(dbModule, 'query').mockResolvedValueOnce({
        rows: [],
      } as any);

      const res = await request(app)
        .post('/api/booking/reserve')
        .send({
          user_id: 'usr_999',
          vehicle_type: 'Regular',
        });

      expect(res.status).toBe(200);
      expect(res.body.assigned_spot).toBeNull();
      expect(res.body.status).toBe('full');
      expect(res.body.message.toLowerCase()).toContain('full');
    });

    it('should return step-by-step navigation instructions (User Story 4)', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          user_id: 'usr_101',
          assigned_spot: 'B04',
        });

      expect(res.status).toBe(200);
      expect(res.body.steps).toBeDefined();
      expect(Array.isArray(res.body.steps)).toBe(true);
      expect(res.body.steps.length).toBeGreaterThan(0);
      expect(res.body.steps[0]).toHaveProperty('number');
      expect(res.body.steps[0]).toHaveProperty('text');
      expect(res.body.steps[0]).toHaveProperty('direction');
    });
  });

  describe('Computer Vision Spot Occupancy Updates (Acceptance Criterion 3)', () => {
    it('should update spot status to OCCUPIED when vehicle is detected', async () => {
      vi.spyOn(dbModule, 'query')
        .mockResolvedValueOnce({
          rows: [{ id: 1, spot_code: 'A01', status: 'AVAILABLE', spot_type: 'REGULAR' }],
        } as any) // spot check
        .mockResolvedValueOnce({
          rows: [{ id: 1, spot_code: 'A01', status: 'OCCUPIED', spot_type: 'REGULAR', updated_at: new Date().toISOString() }],
        } as any); // update

      const res = await request(app)
        .post('/api/cv/spot-status')
        .send({
          spot_code: 'A01',
          occupied: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.spot.status).toBe('OCCUPIED');
      expect(res.body.spot.spot_code).toBe('A01');
    });

    it('should update spot status to AVAILABLE when vehicle departs', async () => {
      vi.spyOn(dbModule, 'query')
        .mockResolvedValueOnce({
          rows: [{ id: 1, spot_code: 'A01', status: 'OCCUPIED', spot_type: 'REGULAR' }],
        } as any) // spot check
        .mockResolvedValueOnce({
          rows: [{ id: 1, spot_code: 'A01', status: 'AVAILABLE', spot_type: 'REGULAR', updated_at: new Date().toISOString() }],
        } as any) // update
        .mockResolvedValueOnce({ rows: [] } as any); // expire reservations

      const res = await request(app)
        .post('/api/cv/spot-status')
        .send({
          spot_code: 'A01',
          occupied: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.spot.status).toBe('AVAILABLE');
    });

    it('should reject update if spot_code does not exist (404 Not Found)', async () => {
      vi.spyOn(dbModule, 'query').mockResolvedValueOnce({
        rows: [],
      } as any);

      const res = await request(app)
        .post('/api/cv/spot-status')
        .send({
          spot_code: 'NON_EXISTENT',
          occupied: true,
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('not found');
    });

    it('should reject update with missing fields (400 Bad Request)', async () => {
      const res = await request(app)
        .post('/api/cv/spot-status')
        .send({
          // missing spot_code and occupied
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
