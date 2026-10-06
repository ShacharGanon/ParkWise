import { Graph } from './graph.js';
import { findShortestPaths, reconstructPath } from './dijkstra.js';
import { ParkingSpot, RouteResult, ShortestPathResult, SpotType } from './types.js';

const TYPE_NORMALIZATION: Record<string, SpotType> = {
  REGULAR: "REGULAR",
  ELECTRIC: "ELECTRIC",
  EV: "ELECTRIC",
  ACCESSIBLE: "ACCESSIBLE",
  HANDICAPPED: "ACCESSIBLE",
};

export function normalizeSpotType(type?: string): SpotType {
  if (!type) return "REGULAR";
  const upper = String(type).toUpperCase();
  return TYPE_NORMALIZATION[upper] || (upper as SpotType);
}

export function getRoutingPaths(
  graph: Graph,
  entryNode: string,
  useCache = true
): ShortestPathResult {
  if (useCache && graph?.routingCache?.has(entryNode)) {
    return graph.routingCache.get(entryNode)!;
  }

  const result = findShortestPaths(graph, entryNode);

  if (useCache && graph?.routingCache) {
    graph.routingCache.set(entryNode, result);
  }

  return result;
}

export function precomputeRoutes(graph: Graph, entryNodes: string[] = ["ENTRY"]): void {
  if (!graph) return;
  for (const entryNode of entryNodes) {
    getRoutingPaths(graph, entryNode, true);
  }
}

export function allocateOptimalSpot(
  graph: Graph,
  entryNode: string,
  spots: ParkingSpot[] = [],
  requestedType: string = "REGULAR",
  options: { useCache?: boolean } = { useCache: true }
): RouteResult {
  const normalizedRequestedType = normalizeSpotType(requestedType);
  const useCache = options?.useCache !== false;

  let shortestPathsResult: ShortestPathResult;
  try {
    shortestPathsResult = getRoutingPaths(graph, entryNode, useCache);
  } catch (error: any) {
    return {
      success: false,
      message: error.message,
    };
  }

  const { distances, previous } = shortestPathsResult;

  const eligibleSpots = spots.filter((spot) => {
    const status = spot.status ? String(spot.status).toUpperCase() : "";
    const spotType = normalizeSpotType(spot.spot_type || spot.type);
    return status === "AVAILABLE" && spotType === normalizedRequestedType;
  });

  if (eligibleSpots.length === 0) {
    return {
      success: false,
      message: `No available spots found for vehicle type: ${normalizedRequestedType}`,
    };
  }

  let bestSpot: ParkingSpot | null = null;
  let minDistance = Infinity;

  for (const spot of eligibleSpots) {
    const spotNode = spot.nodeName || spot.spot_code || spot.code;
    if (!spotNode) continue;
    const dist = distances[spotNode];
    if (dist !== undefined && dist < minDistance) {
      minDistance = dist;
      bestSpot = spot;
    }
  }

  if (!bestSpot || minDistance === Infinity) {
    return {
      success: false,
      message: "No reachable parking spots from entry point.",
    };
  }

  const bestSpotNode = (bestSpot.nodeName || bestSpot.spot_code || bestSpot.code)!;
  const routeWaypoints = reconstructPath(previous, bestSpotNode, entryNode);

  return {
    success: true,
    allocatedSpot: bestSpot,
    distance: minDistance,
    routeWaypoints,
  };
}

