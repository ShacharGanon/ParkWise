import { Graph } from './graph.js';
import { ParkingSpot } from './types.js';

export function createFloor1Graph(customSpots?: ParkingSpot[]): Graph {
  const graph = new Graph();

  // Driving route from ENTRY to Intersection 1 (Main Entrance Lane)
  graph.addEdge("ENTRY", "INTERSECTION_1", 5.0);

  // If custom spots (from DB or calibration) are provided, build graph dynamically!
  if (customSpots && customSpots.length > 0) {
    for (const spot of customSpots) {
      const code = (spot.spot_code || spot.code || spot.nodeName || '').toUpperCase().trim();
      if (!code) continue;
      const weight = typeof spot.distance_weight === 'number' 
        ? Math.max(1.0, spot.distance_weight - 5.0) 
        : 3.0;
      graph.addEdge("INTERSECTION_1", code, weight);
    }
    return graph;
  }

  // Row 0 (Closest to entrance - 7.0m total)
  graph.addEdge("INTERSECTION_1", "A01", 2.0); // 7.0m (Accessible, Row 0)
  graph.addEdge("INTERSECTION_1", "A06", 2.0); // 7.0m (Regular, Row 0)

  // Row 1 (9.0m total)
  graph.addEdge("INTERSECTION_1", "A02", 4.0); // 9.0m (Accessible, Row 1)
  graph.addEdge("INTERSECTION_1", "A07", 4.0); // 9.0m (Regular, Row 1)

  // Continuation of Main Lane to Intersection 2 (8.0m total from ENTRY)
  graph.addEdge("INTERSECTION_1", "INTERSECTION_2", 3.0);

  // Row 2 (10.0m total)
  graph.addEdge("INTERSECTION_2", "A03", 2.0); // 10.0m (Electric, Row 2)
  graph.addEdge("INTERSECTION_2", "A08", 2.0); // 10.0m (Regular, Row 2)

  // Row 3 (11.0m total)
  graph.addEdge("INTERSECTION_2", "A04", 3.0); // 11.0m (Electric, Row 3)
  graph.addEdge("INTERSECTION_2", "A09", 3.0); // 11.0m (Regular, Row 3)

  // Row 4 (12.0m / 12.1m total)
  graph.addEdge("INTERSECTION_2", "A05", 4.0); // 12.0m (Regular, Row 4)
  graph.addEdge("INTERSECTION_2", "A10", 4.1); // 12.1m (Regular, Row 4)

  // Row 5 (13.0m / 13.1m total)
  graph.addEdge("INTERSECTION_2", "A11", 5.0); // 13.0m (Regular, Row 5)
  graph.addEdge("INTERSECTION_2", "A12", 5.1); // 13.1m (Regular, Row 5)

  // Row 6 (14.0m / 14.1m total)
  graph.addEdge("INTERSECTION_2", "A13", 6.0); // 14.0m (Regular, Row 6)
  graph.addEdge("INTERSECTION_2", "A14", 6.1); // 14.1m (Regular, Row 6)

  return graph;
}
