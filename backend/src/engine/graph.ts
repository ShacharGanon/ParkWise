import { GraphEdge, ShortestPathResult } from './types.js';

export class Graph {
  private adjacencyList: Map<string, GraphEdge[]>;
  public routingCache: Map<string, ShortestPathResult>;

  constructor() {
    this.adjacencyList = new Map();
    this.routingCache = new Map();
  }

  addNode(node: string): void {
    if (!this.adjacencyList.has(node)) {
      this.adjacencyList.set(node, []);
      this.routingCache.clear();
    }
  }

  hasNode(node: string): boolean {
    return this.adjacencyList.has(node);
  }

  addEdge(fromNode: string, toNode: string, weight: number): void {
    if (weight < 0) {
      throw new Error("Weights must be non-negative for Dijkstra.");
    }
    this.addNode(fromNode);
    this.addNode(toNode);
    this.adjacencyList.get(fromNode)!.push({ node: toNode, weight });
    this.routingCache.clear();
  }

  addBidirectionalEdge(nodeA: string, nodeB: string, weight: number): void {
    this.addEdge(nodeA, nodeB, weight);
    this.addEdge(nodeB, nodeA, weight);
  }

  clearCache(): void {
    this.routingCache.clear();
  }

  getNeighbors(node: string): GraphEdge[] {
    return this.adjacencyList.get(node) || [];
  }

  getNodes(): string[] {
    return Array.from(this.adjacencyList.keys());
  }
}

