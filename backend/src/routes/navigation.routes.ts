import { Router, type Request, type Response } from 'express';
import { createFloor1Graph } from '../engine/sampleTopology.js';
import { findShortestPaths, reconstructPath } from '../engine/dijkstra.js';
import { generateTurnByTurnDirections } from '../services/navigation/navigation.service.js';

export const navigationRouter = Router();

/**
 * Step-by-step navigation instructions
 * GET /api/navigation/route (PW-8 Acceptance Criteria)
 *
 * Query params:
 * - user_id (string, optional)
 * - assigned_spot (string, required - e.g. 'A01', 'A02')
 */
navigationRouter.get('/route', (req: Request, res: Response) => {
  const userId = req.query.user_id as string;
  const assignedSpot = req.query.assigned_spot as string;

  if (!assignedSpot) {
    return res.status(400).json({
      success: false,
      message: 'assigned_spot query parameter is required',
    });
  }

  const cleanSpot = assignedSpot.toUpperCase().trim();
  const graph = createFloor1Graph();

  // If assignedSpot is not yet explicitly in graph, attach to closest intersection
  if (!graph.hasNode(cleanSpot)) {
    graph.addEdge('INTERSECTION_1', cleanSpot, 3.0);
  }

  const shortestPaths = findShortestPaths(graph, 'ENTRY');
  const routeWaypoints = reconstructPath(shortestPaths.previous, cleanSpot, 'ENTRY');

  const waypoints = routeWaypoints.length > 0
    ? routeWaypoints
    : ['ENTRY', 'INTERSECTION_1', cleanSpot];

  const steps = generateTurnByTurnDirections(cleanSpot, waypoints);

  return res.status(200).json({
    status: 200,
    user_id: userId,
    assigned_spot: cleanSpot,
    waypoints,
    steps,
  });
});

