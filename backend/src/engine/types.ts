export type SpotType = 'REGULAR' | 'ELECTRIC' | 'ACCESSIBLE';

export interface ParkingSpot {
  id?: number;
  floor_id?: number;
  spot_code?: string;
  spot_type?: SpotType | string;
  status?: string;
  distance_weight?: number;
  // Alternative naming conventions
  code?: string;
  type?: string;
  nodeName?: string;
}

export interface RouteResult {
  success: boolean;
  message?: string;
  allocatedSpot?: ParkingSpot;
  distance?: number;
  routeWaypoints?: string[];
  isFallback?: boolean;
  fallbackNotice?: string;
}

export interface ShortestPathResult {
  distances: Record<string, number>;
  previous: Record<string, string | null>;
  startNode: string;
}

export interface GraphEdge {
  node: string;
  weight: number;
}

