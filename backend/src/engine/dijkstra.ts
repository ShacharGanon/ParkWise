import { Graph } from './graph.js';
import { ShortestPathResult } from './types.js';

export function findShortestPaths(graph: Graph, startNode: string): ShortestPathResult {
  if (!graph || typeof graph.getNodes !== "function") {
    throw new Error("Invalid graph instance provided.");
  }

  const nodes = graph.getNodes();
  if (!nodes.includes(startNode)) {
    throw new Error(`Start node "${startNode}" does not exist in graph.`);
  }

  const distances: Record<string, number> = {};
  const previous: Record<string, string | null> = {};
  const unvisited = new Set<string>(nodes);

  nodes.forEach((node) => {
    distances[node] = Infinity;
    previous[node] = null;
  });

  distances[startNode] = 0;

  while (unvisited.size > 0) {
    let closestNode: string | null = null;
    let shortestDist = Infinity;

    for (const node of unvisited) {
      if (distances[node] < shortestDist) {
        shortestDist = distances[node];
        closestNode = node;
      }
    }

    if (!closestNode || shortestDist === Infinity) {
      break;
    }

    unvisited.delete(closestNode);

    const neighbors = graph.getNeighbors(closestNode);
    for (const edge of neighbors) {
      if (unvisited.has(edge.node)) {
        const alt = distances[closestNode] + edge.weight;
        if (alt < distances[edge.node]) {
          distances[edge.node] = alt;
          previous[edge.node] = closestNode;
        }
      }
    }
  }

  return { distances, previous, startNode };
}

export function reconstructPath(
  previous: Record<string, string | null>,
  targetNode: string,
  startNode: string | null = null
): string[] {
  if (!targetNode || !previous || !(targetNode in previous)) {
    return [];
  }

  if (startNode && targetNode === startNode) {
    return [startNode];
  }

  if (previous[targetNode] === null) {
    return startNode ? [] : [targetNode];
  }

  const path: string[] = [];
  let current: string | null = targetNode;

  while (current) {
    path.unshift(current);
    current = previous[current];
  }

  if (startNode && path[0] !== startNode) {
    return [];
  }

  return path;
}

