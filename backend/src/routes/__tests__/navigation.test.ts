import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../app.js';

describe('Turn-by-Turn Navigation and Route Calculation (PW-8)', () => {
  describe('Acceptance Criterion 1: API GET /api/navigation/route returns 200 OK and non-empty steps array', () => {
    it('should return 200 OK and steps array for a valid assigned spot', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          user_id: 'usr_101',
          assigned_spot: 'A01',
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 200);
      expect(res.body).toHaveProperty('user_id', 'usr_101');
      expect(res.body).toHaveProperty('assigned_spot', 'A01');
      expect(res.body).toHaveProperty('waypoints');
      expect(Array.isArray(res.body.waypoints)).toBe(true);
      expect(res.body.waypoints).toContain('ENTRY');

      expect(res.body).toHaveProperty('steps');
      expect(Array.isArray(res.body.steps)).toBe(true);
      expect(res.body.steps.length).toBeGreaterThan(0);
    });

    it('should return 400 Bad Request when assigned_spot query parameter is missing', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          user_id: 'usr_101',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('assigned_spot');
    });
  });

  describe("Acceptance Criterion 2: Each route step contains concise text guidance matching layout's permitted driving directions and lanes", () => {
    it('should format each step with step number, concise text, direction, and distance', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          user_id: 'usr_202',
          assigned_spot: 'A02',
        });

      expect(res.status).toBe(200);
      const steps = res.body.steps;

      steps.forEach((step: any, index: number) => {
        expect(step.number).toBe(index + 1);
        expect(typeof step.text).toBe('string');
        expect(step.text.length).toBeGreaterThan(5);
        expect(['straight', 'turn_left', 'turn_right', 'arrive']).toContain(step.direction);
        expect(typeof step.distance).toBe('string');
        expect(step.distance).toMatch(/\d+m/);
      });

      // Verify traffic rules compliance (one-way lane from main entrance)
      expect(steps[0].text.toLowerCase()).toContain('entrance');
      expect(steps[0].direction).toBe('straight');
    });

    it('should route Left Bay spots (A01-A05) through Intersection 1 with left turn', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          user_id: 'usr_left',
          assigned_spot: 'A03',
        });

      expect(res.status).toBe(200);
      const steps = res.body.steps;
      expect(steps.some((s: any) => s.direction === 'turn_left')).toBe(true);
      expect(steps[steps.length - 1].direction).toBe('arrive');
    });

    it('should route Right Bay spots (A06+) through Intersection 2 with right turn', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          user_id: 'usr_right',
          assigned_spot: 'A07',
        });

      expect(res.status).toBe(200);
      const steps = res.body.steps;
      expect(steps.some((s: any) => s.direction === 'turn_right')).toBe(true);
      expect(steps[steps.length - 1].direction).toBe('arrive');
    });
  });

  describe('Acceptance Criterion 3: Navigation functions fully offline within parking structure without GPS', () => {
    it('should calculate complete route using internal graph nodes independently of any external GPS service', async () => {
      const res = await request(app)
        .get('/api/navigation/route')
        .query({
          assigned_spot: 'A10',
        });

      expect(res.status).toBe(200);
      expect(res.body.steps.length).toBeGreaterThanOrEqual(3);
      // Starts from Entry and leads to destination spot
      expect(res.body.waypoints[0]).toBe('ENTRY');
      expect(res.body.waypoints[res.body.waypoints.length - 1]).toBe('A10');
    });
  });
});

