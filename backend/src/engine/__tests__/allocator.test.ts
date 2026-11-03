import { describe, it, expect } from 'vitest';
import {
  Graph,
  findShortestPaths,
  reconstructPath,
  allocateOptimalSpot,
  precomputeRoutes,
  createFloor1Graph,
  ParkingSpot,
} from '../index.js';

describe('Graph Model', () => {
  it('creates a graph, adds nodes and edges with non-negative weights', () => {
    const graph = new Graph();
    graph.addEdge('A', 'B', 4);
    graph.addEdge('B', 'C', 2);

    expect(graph.hasNode('A')).toBe(true);
    expect(graph.hasNode('B')).toBe(true);
    expect(graph.hasNode('C')).toBe(true);
    expect(graph.hasNode('D')).toBe(false);

    const neighborsA = graph.getNeighbors('A');
    expect(neighborsA).toEqual([{ node: 'B', weight: 4 }]);
  });

  it('throws error when edge has negative weight', () => {
    const graph = new Graph();
    expect(() => graph.addEdge('A', 'B', -1)).toThrow(/Weights must be non-negative/);
  });

  it('adds bidirectional edges correctly', () => {
    const graph = new Graph();
    graph.addBidirectionalEdge('A', 'B', 3);

    expect(graph.getNeighbors('A')).toEqual([{ node: 'B', weight: 3 }]);
    expect(graph.getNeighbors('B')).toEqual([{ node: 'A', weight: 3 }]);
  });
});

describe('Dijkstra Algorithm', () => {
  it('calculates shortest paths correctly', () => {
    const graph = new Graph();
    // Path 1: A -> B (5) -> D (5) = total 10
    // Path 2: A -> C (2) -> D (3) = total 5
    graph.addEdge('A', 'B', 5);
    graph.addEdge('B', 'D', 5);
    graph.addEdge('A', 'C', 2);
    graph.addEdge('C', 'D', 3);

    const { distances, previous } = findShortestPaths(graph, 'A');

    expect(distances['A']).toBe(0);
    expect(distances['C']).toBe(2);
    expect(distances['D']).toBe(5);
    expect(distances['B']).toBe(5);

    const path = reconstructPath(previous, 'D', 'A');
    expect(path).toEqual(['A', 'C', 'D']);
  });

  it('throws error if startNode does not exist in graph', () => {
    const graph = new Graph();
    graph.addEdge('A', 'B', 1);

    expect(() => findShortestPaths(graph, 'NON_EXISTENT')).toThrow(
      /Start node "NON_EXISTENT" does not exist in graph/
    );
  });

  it('reconstructPath handles unreachable targets and start node edge cases', () => {
    const graph = new Graph();
    graph.addEdge('A', 'B', 1);
    graph.addNode('ISOLATED');

    const { previous } = findShortestPaths(graph, 'A');

    // Target is unreachable
    const unreachablePath = reconstructPath(previous, 'ISOLATED', 'A');
    expect(unreachablePath).toEqual([]);

    // Target is start node itself
    const startNodePath = reconstructPath(previous, 'A', 'A');
    expect(startNodePath).toEqual(['A']);
  });
});

describe('Spot Allocation Engine (PW-18 Acceptance Criteria)', () => {
  const seedSpots: ParkingSpot[] = [
    { spot_code: 'A01', spot_type: 'REGULAR', status: 'AVAILABLE' },
    { spot_code: 'A02', spot_type: 'REGULAR', status: 'AVAILABLE' },
    { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'AVAILABLE' },
    { spot_code: 'A04', spot_type: 'ACCESSIBLE', status: 'AVAILABLE' },
  ];

  it('AC1 & AC2: calculates shortest path and selects the closest available spot', () => {
    const graph = createFloor1Graph();
    // ENTRY -> INTERSECTION_1 -> A01 = 5 + 2 = 7
    // ENTRY -> INTERSECTION_1 -> A02 = 5 + 4 = 9
    const result = allocateOptimalSpot(graph, 'ENTRY', seedSpots, 'REGULAR');

    expect(result.success).toBe(true);
    expect(result.allocatedSpot?.spot_code).toBe('A01');
    expect(result.distance).toBe(7);
    expect(result.routeWaypoints).toEqual(['ENTRY', 'INTERSECTION_1', 'A01']);
  });

  it('AC3: filters available spots by requested vehicle type (ELECTRIC)', () => {
    const graph = createFloor1Graph();
    const result = allocateOptimalSpot(graph, 'ENTRY', seedSpots, 'ELECTRIC');

    expect(result.success).toBe(true);
    expect(result.allocatedSpot?.spot_code).toBe('A03');
    expect(result.allocatedSpot?.spot_type).toBe('ELECTRIC');
    expect(result.distance).toBe(10); // 5 + 3 + 2 = 10
    expect(result.routeWaypoints).toEqual([
      'ENTRY',
      'INTERSECTION_1',
      'INTERSECTION_2',
      'A03',
    ]);
  });

  it('AC3: supports type aliases such as "EV" and "HANDICAPPED"', () => {
    const graph = createFloor1Graph();
    const evResult = allocateOptimalSpot(graph, 'ENTRY', seedSpots, 'EV');
    expect(evResult.success).toBe(true);
    expect(evResult.allocatedSpot?.spot_code).toBe('A03');

    const accessibleResult = allocateOptimalSpot(graph, 'ENTRY', seedSpots, 'HANDICAPPED');
    expect(accessibleResult.success).toBe(true);
    expect(accessibleResult.allocatedSpot?.spot_code).toBe('A04');
  });

  it('ignores OCCUPIED or RESERVED spots', () => {
    const graph = createFloor1Graph();
    const spotsWithOccupied: ParkingSpot[] = [
      { spot_code: 'A01', spot_type: 'REGULAR', status: 'OCCUPIED' },
      { spot_code: 'A02', spot_type: 'REGULAR', status: 'AVAILABLE' },
    ];

    const result = allocateOptimalSpot(graph, 'ENTRY', spotsWithOccupied, 'REGULAR');

    expect(result.success).toBe(true);
    expect(result.allocatedSpot?.spot_code).toBe('A02');
    expect(result.distance).toBe(9);
  });

  it('AC5: gracefully handles case when no suitable spots are available', () => {
    const graph = createFloor1Graph();
    const occupiedSpots: ParkingSpot[] = [
      { spot_code: 'A01', spot_type: 'REGULAR', status: 'OCCUPIED' },
    ];

    const result = allocateOptimalSpot(graph, 'ENTRY', occupiedSpots, 'REGULAR');

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/No available spots found for vehicle type: REGULAR/);
  });

  it('AC5: gracefully handles unreachable parking spots', () => {
    const graph = new Graph();
    graph.addNode('ENTRY');
    graph.addNode('ISOLATED_A01');

    const spots: ParkingSpot[] = [
      { spot_code: 'ISOLATED_A01', spot_type: 'REGULAR', status: 'AVAILABLE' },
    ];

    const result = allocateOptimalSpot(graph, 'ENTRY', spots, 'REGULAR');

    expect(result.success).toBe(false);
    expect(result.message).toBe('No reachable parking spots from entry point.');
  });

  it('supports alternative property naming convention (nodeName, type)', () => {
    const graph = createFloor1Graph();
    const customSpots: ParkingSpot[] = [
      { nodeName: 'A01', type: 'REGULAR', status: 'AVAILABLE' },
    ];

    const result = allocateOptimalSpot(graph, 'ENTRY', customSpots, 'REGULAR');
    expect(result.success).toBe(true);
    expect(result.allocatedSpot?.nodeName).toBe('A01');
  });
});

describe('Routing Cache & Performance', () => {
  const seedSpots: ParkingSpot[] = [
    { spot_code: 'A01', spot_type: 'REGULAR', status: 'AVAILABLE' },
  ];

  it('caches shortest paths on first request and reuses on subsequent requests', () => {
    const graph = createFloor1Graph();
    expect(graph.routingCache.has('ENTRY')).toBe(false);

    // First call: computes and caches
    allocateOptimalSpot(graph, 'ENTRY', seedSpots, 'REGULAR');
    expect(graph.routingCache.has('ENTRY')).toBe(true);

    const cachedData = graph.routingCache.get('ENTRY');
    expect(cachedData!.distances['A01']).toBeGreaterThan(0);

    // Second call: uses cache directly
    const secondResult = allocateOptimalSpot(graph, 'ENTRY', seedSpots, 'REGULAR');
    expect(secondResult.success).toBe(true);
    expect(secondResult.allocatedSpot?.spot_code).toBe('A01');
  });

  it('precomputeRoutes populates cache ahead of time', () => {
    const graph = createFloor1Graph();
    expect(graph.routingCache.has('ENTRY')).toBe(false);

    precomputeRoutes(graph, ['ENTRY']);
    expect(graph.routingCache.has('ENTRY')).toBe(true);
  });

  it('modifying graph invalidates the cache automatically', () => {
    const graph = createFloor1Graph();
    precomputeRoutes(graph, ['ENTRY']);
    expect(graph.routingCache.has('ENTRY')).toBe(true);

    // Adding an edge invalidates the cache
    graph.addEdge('A01', 'A99', 1.0);
    expect(graph.routingCache.size).toBe(0);
  });

  it('clearCache method clears cached routes', () => {
    const graph = createFloor1Graph();
    precomputeRoutes(graph, ['ENTRY']);
    expect(graph.routingCache.size).toBe(1);

    graph.clearCache();
    expect(graph.routingCache.size).toBe(0);
  });

  describe('Vehicle Type Allocation & Fallback Rules', () => {
    const mixedSpots: ParkingSpot[] = [
      { spot_code: 'A01', spot_type: 'ACCESSIBLE', status: 'AVAILABLE' },
      { spot_code: 'A02', spot_type: 'ACCESSIBLE', status: 'AVAILABLE' },
      { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'AVAILABLE' },
      { spot_code: 'A04', spot_type: 'ELECTRIC', status: 'AVAILABLE' },
      { spot_code: 'A05', spot_type: 'REGULAR', status: 'AVAILABLE' },
    ];

    it('Rule 1: Regular vehicle ONLY gets regular spot and NEVER accessible or electric', () => {
      const graph = createFloor1Graph();
      // When regular spots exist
      const res = allocateOptimalSpot(graph, 'ENTRY', mixedSpots, 'REGULAR');
      expect(res.success).toBe(true);
      expect(res.allocatedSpot?.spot_code).toBe('A05');
      expect(res.allocatedSpot?.spot_type).toBe('REGULAR');

      // When regular spots are full, never assign accessible or electric
      const noRegularSpots: ParkingSpot[] = [
        { spot_code: 'A01', spot_type: 'ACCESSIBLE', status: 'AVAILABLE' },
        { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'AVAILABLE' },
        { spot_code: 'A05', spot_type: 'REGULAR', status: 'OCCUPIED' },
      ];
      const resFull = allocateOptimalSpot(graph, 'ENTRY', noRegularSpots, 'REGULAR');
      expect(resFull.success).toBe(false);
      expect(resFull.allocatedSpot).toBeUndefined();
    });

    it('Rule 2: Electric vehicle prefers electric, falls back to regular, NEVER accessible', () => {
      const graph = createFloor1Graph();
      // Electric spot available
      const resElectric = allocateOptimalSpot(graph, 'ENTRY', mixedSpots, 'ELECTRIC');
      expect(resElectric.success).toBe(true);
      expect(resElectric.allocatedSpot?.spot_type).toBe('ELECTRIC');
      expect(resElectric.isFallback).toBeFalsy();

      // Electric full, regular available -> gets regular spot with fallback flag
      const electricFullSpots: ParkingSpot[] = [
        { spot_code: 'A01', spot_type: 'ACCESSIBLE', status: 'AVAILABLE' },
        { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'OCCUPIED' },
        { spot_code: 'A04', spot_type: 'ELECTRIC', status: 'OCCUPIED' },
        { spot_code: 'A05', spot_type: 'REGULAR', status: 'AVAILABLE' },
      ];
      const resFallback = allocateOptimalSpot(graph, 'ENTRY', electricFullSpots, 'ELECTRIC');
      expect(resFallback.success).toBe(true);
      expect(resFallback.allocatedSpot?.spot_code).toBe('A05');
      expect(resFallback.isFallback).toBe(true);
      expect(resFallback.fallbackNotice).toContain('EV charging');

      // Both electric and regular full, accessible available -> fails (never assign accessible to EV)
      const onlyAccessibleSpots: ParkingSpot[] = [
        { spot_code: 'A01', spot_type: 'ACCESSIBLE', status: 'AVAILABLE' },
        { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'OCCUPIED' },
        { spot_code: 'A05', spot_type: 'REGULAR', status: 'OCCUPIED' },
      ];
      const resBlocked = allocateOptimalSpot(graph, 'ENTRY', onlyAccessibleSpots, 'ELECTRIC');
      expect(resBlocked.success).toBe(false);
    });

    it('Rule 3: Accessible vehicle prefers accessible, falls back to regular, NEVER electric', () => {
      const graph = createFloor1Graph();
      // Accessible spot available
      const resAccessible = allocateOptimalSpot(graph, 'ENTRY', mixedSpots, 'ACCESSIBLE');
      expect(resAccessible.success).toBe(true);
      expect(resAccessible.allocatedSpot?.spot_type).toBe('ACCESSIBLE');
      expect(resAccessible.isFallback).toBeFalsy();

      // Accessible full, regular available -> gets regular spot with fallback flag
      const accessibleFullSpots: ParkingSpot[] = [
        { spot_code: 'A01', spot_type: 'ACCESSIBLE', status: 'OCCUPIED' },
        { spot_code: 'A02', spot_type: 'ACCESSIBLE', status: 'OCCUPIED' },
        { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'AVAILABLE' },
        { spot_code: 'A05', spot_type: 'REGULAR', status: 'AVAILABLE' },
      ];
      const resFallback = allocateOptimalSpot(graph, 'ENTRY', accessibleFullSpots, 'ACCESSIBLE');
      expect(resFallback.success).toBe(true);
      expect(resFallback.allocatedSpot?.spot_code).toBe('A05');
      expect(resFallback.isFallback).toBe(true);
      expect(resFallback.fallbackNotice).toContain('accessible');

      // Both accessible and regular full, electric available -> fails (never assign electric to accessible car)
      const onlyElectricSpots: ParkingSpot[] = [
        { spot_code: 'A01', spot_type: 'ACCESSIBLE', status: 'OCCUPIED' },
        { spot_code: 'A03', spot_type: 'ELECTRIC', status: 'AVAILABLE' },
        { spot_code: 'A05', spot_type: 'REGULAR', status: 'OCCUPIED' },
      ];
      const resBlocked = allocateOptimalSpot(graph, 'ENTRY', onlyElectricSpots, 'ACCESSIBLE');
      expect(resBlocked.success).toBe(false);
    });
  });
});

