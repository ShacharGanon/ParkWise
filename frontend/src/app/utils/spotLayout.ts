export interface DynamicSpot {
  code: string;
  type: 'accessible' | 'electric' | 'regular';
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'ISSUE';
  columnIndex: number; // 0 (left), 1 (middle), 2 (right)...
  rowIndex: number;    // 0, 1, 2...
  centerX?: number;
  centerY?: number;
  distanceWeight?: number;
}

export interface GarageLayout {
  allSpots: DynamicSpot[];
  columns: DynamicSpot[][]; // Columns in natural Left-to-Right order
  numColumns: number;
  maxRows: number;
}

/**
 * Builds the garage layout preserving exact user input order.
 * Groups consecutive spots into columns based on horizontal cluster breaks.
 * Columns are arranged naturally from Left (Col 0) to Right (Col N-1).
 */
export function buildDynamicGarageSpots(rawSpots: any[]): GarageLayout {
  if (!rawSpots || rawSpots.length === 0) {
    return { allSpots: [], columns: [], numColumns: 0, maxRows: 0 };
  }

  // 1. Normalize spots
  const spots = rawSpots.map((s) => {
    const code = String(s.spot_code || s.code || '').toUpperCase().trim();
    const rawType = String(s.spot_type || s.type || 'REGULAR').toUpperCase();
    const type: 'accessible' | 'electric' | 'regular' =
      rawType === 'ACCESSIBLE' ? 'accessible' : rawType === 'ELECTRIC' ? 'electric' : 'regular';
    const rawStatus = String(s.status || 'AVAILABLE').toUpperCase();
    const status = (['AVAILABLE', 'OCCUPIED', 'RESERVED', 'ISSUE'].includes(rawStatus)
      ? rawStatus
      : 'AVAILABLE') as DynamicSpot['status'];
    const dist = typeof s.distance_weight === 'number' ? s.distance_weight : 10.0;
    const cx = typeof s.center_x === 'number' ? s.center_x : (Array.isArray(s.center) ? s.center[0] : undefined);
    const cy = typeof s.center_y === 'number' ? s.center_y : (Array.isArray(s.center) ? s.center[1] : undefined);

    return {
      code,
      type,
      status,
      distanceWeight: dist,
      centerX: cx,
      centerY: cy,
    };
  });

  // Always keep user's natural calibration sequence (A01, A02, A03...)
  spots.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  // 2. Group into columns by horizontal clustering (Left to Right)
  const hasCoordinates = spots.every((s) => s.centerX !== undefined);
  let columnsRaw: Array<typeof spots> = [];

  if (hasCoordinates && spots.length >= 2) {
    // Sort all spots by horizontal center (X from Left to Right)
    const sortedByX = [...spots].sort((a, b) => (a.centerX ?? 0) - (b.centerX ?? 0));

    let currentColumn: typeof spots = [sortedByX[0]];

    for (let i = 1; i < sortedByX.length; i++) {
      const prevSpot = currentColumn[currentColumn.length - 1];
      const currSpot = sortedByX[i];
      const dx = Math.abs((currSpot.centerX ?? 0) - (prevSpot.centerX ?? 0));

      // If X jumps by more than 0.08, this belongs to the next physical column!
      if (dx > 0.08) {
        columnsRaw.push(currentColumn);
        currentColumn = [currSpot];
      } else {
        currentColumn.push(currSpot);
      }
    }
    columnsRaw.push(currentColumn);
  } else {
    // Fallback if coordinates are not yet available:
    if (spots.length === 6) {
      columnsRaw = [spots.slice(0, 2), spots.slice(2, 4), spots.slice(4, 6)];
    } else if (spots.length === 9) {
      columnsRaw = [spots.slice(0, 3), spots.slice(3, 6), spots.slice(6, 9)];
    } else {
      const half = Math.ceil(spots.length / 2);
      columnsRaw = [spots.slice(0, half), spots.slice(half)];
    }
  }

  // 3. Ensure columns are ordered Left-to-Right by their average X coordinate
  columnsRaw.sort((colA, colB) => {
    const avgA = colA.reduce((sum, s) => sum + (s.centerX ?? 0), 0) / colA.length;
    const avgB = colB.reduce((sum, s) => sum + (s.centerX ?? 0), 0) / colB.length;
    return avgA - avgB;
  });

  // 4. In each column, sort vertically from Entrance (top) inward (bottom)
  const columns: DynamicSpot[][] = columnsRaw.map((colSpots, colIdx) => {
    colSpots.sort((a, b) => {
      if (a.centerY !== undefined && b.centerY !== undefined) {
        return a.centerY - b.centerY;
      }
      return (a.distanceWeight || 0) - (b.distanceWeight || 0);
    });

    return colSpots.map((s, rowIdx) => ({
      ...s,
      columnIndex: colIdx,
      rowIndex: rowIdx,
    }));
  });

  const allSpots = columns.flat();
  const maxRows = Math.max(0, ...columns.map((c) => c.length));

  return {
    allSpots,
    columns,
    numColumns: columns.length,
    maxRows,
  };
}
