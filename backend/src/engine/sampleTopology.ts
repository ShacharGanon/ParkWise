import { Graph } from './graph.js';

export function createFloor1Graph(): Graph {
  const graph = new Graph();

  graph.addEdge("ENTRY", "INTERSECTION_1", 5.0);
  graph.addEdge("INTERSECTION_1", "A01", 2.0);
  graph.addEdge("INTERSECTION_1", "A02", 4.0);
  graph.addEdge("INTERSECTION_1", "INTERSECTION_2", 3.0);
  graph.addEdge("INTERSECTION_2", "A03", 2.0);
  graph.addEdge("INTERSECTION_2", "A04", 1.5);

  return graph;
}

