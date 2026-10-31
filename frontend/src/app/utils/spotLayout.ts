export interface DynamicSpot {
  code: string;
  type: 'accessible' | 'electric' | 'regular';
  bay: 'left' | 'right';
  bayIndex: number;
  distanceWeight?: number;
}

/**
 * Automatically builds the garage 2-column layout (Left Bay / Right Bay)
 * dynamically from whatever spots are currently configured in the database / calibration!
 */
export function buildDynamicGarageSpots(rawSpots: any[]): {
  allSpots: DynamicSpot[];
  leftBaySpots: DynamicSpot[];
  rightBaySpots: DynamicSpot[];
} {
  if (!rawSpots || rawSpots.length === 0) {
    return { allSpots: [], leftBaySpots: [], rightBaySpots: [] };
  }

  // Normalize spot objects
  const spots = rawSpots.map((s) => {
    const code = String(s.spot_code || s.code || '').toUpperCase().trim();
    const rawType = String(s.spot_type || s.type || 'REGULAR').toUpperCase();
    const type: 'accessible' | 'electric' | 'regular' =
      rawType === 'ACCESSIBLE' ? 'accessible' : rawType === 'ELECTRIC' ? 'electric' : 'regular';
    const dist = typeof s.distance_weight === 'number' ? s.distance_weight : 10.0;
    return { code, type, distanceWeight: dist };
  });

  // Sort spots by code or number
  spots.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  const half = Math.ceil(spots.length / 2);
  const leftRaw = spots.slice(0, half);
  const rightRaw = spots.slice(half);

  const leftBaySpots: DynamicSpot[] = leftRaw.map((s, idx) => ({
    ...s,
    bay: 'left',
    bayIndex: idx,
  }));

  const rightBaySpots: DynamicSpot[] = rightRaw.map((s, idx) => ({
    ...s,
    bay: 'right',
    bayIndex: idx,
  }));

  const allSpots = [...leftBaySpots, ...rightBaySpots];

  return { allSpots, leftBaySpots, rightBaySpots };
}

