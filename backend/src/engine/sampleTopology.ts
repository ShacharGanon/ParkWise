import { Graph } from './graph.js';

export function createFloor1Graph(): Graph {
  const graph = new Graph();

  // Driving route from ENTRY to Intersection 1 (Main Entrance Lane)
  graph.addEdge("ENTRY", "INTERSECTION_1", 5.0);

  // Left Bay (Aisle A - Accessible, EV & Regular)
  graph.addEdge("INTERSECTION_1", "A01", 2.0); // 7.0m (Accessible)
  graph.addEdge("INTERSECTION_1", "A02", 4.0); // 9.0m (Accessible)
  graph.addEdge("INTERSECTION_1", "A06", 2.5); // 7.5m (Regular)
  graph.addEdge("INTERSECTION_1", "A07", 4.5); // 9.5m (Regular)

  // Continuation of Main Lane to Intersection 2
  graph.addEdge("INTERSECTION_1", "INTERSECTION_2", 3.0);

  // Right Bay (Aisle B - EV & Regular)
  graph.addEdge("INTERSECTION_2", "A03", 2.0); // 10.0m (Electric)
  graph.addEdge("INTERSECTION_2", "A04", 1.5); // 9.5m (Electric)
  graph.addEdge("INTERSECTION_2", "A05", 3.0); // 11.0m (Regular)
  graph.addEdge("INTERSECTION_2", "A08", 2.5); // 10.5m (Regular)
  graph.addEdge("INTERSECTION_2", "A09", 3.5); // 11.5m (Regular)
  graph.addEdge("INTERSECTION_2", "A10", 4.5); // 12.5m (Regular)

  return graph;
}

