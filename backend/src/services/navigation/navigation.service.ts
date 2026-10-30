export interface NavigationStep {
  number: number;
  text: string;
  direction: 'straight' | 'turn_left' | 'turn_right' | 'arrive';
  distance: string;
}

/**
 * Generates clear, turn-by-turn text navigation instructions that follow
 * garage one-way traffic rules from ENTRY to the assigned spot (A01-A12).
 * Works completely offline without GPS.
 */
export function generateTurnByTurnDirections(
  assignedSpot: string,
  _waypoints: string[] = [],
  customDistanceWeight?: number,
  customIsLeftBay?: boolean
): NavigationStep[] {
  const spot = (assignedSpot || 'A01').toUpperCase().trim();
  const spotNum = parseInt(spot.replace(/\D/g, ''), 10) || 1;

  // If dynamic info is provided, use it directly!
  let isLeftBay: boolean;
  let straightDist: number;

  if (customIsLeftBay !== undefined && customDistanceWeight !== undefined) {
    isLeftBay = customIsLeftBay;
    straightDist = Math.max(5, Math.round(customDistanceWeight - 4));
  } else {
    // Dynamic fallback for any number of spots:
    // If spots are A01-A14 (half left, half right):
    isLeftBay = spotNum <= 7;
    const rowIndex = isLeftBay ? (spotNum - 1) : (spotNum - 8);
    const clampedRow = Math.max(0, rowIndex);
    straightDist = 6 + clampedRow * 4;
  }

  const sideText = isLeftBay ? 'left' : 'right';
  const turnDirection: 'turn_left' | 'turn_right' = isLeftBay ? 'turn_left' : 'turn_right';

  return [
    {
      number: 1,
      text: `Drive straight ${straightDist}m from the main entrance along the central one-way lane.`,
      direction: 'straight',
      distance: `${straightDist}m`,
    },
    {
      number: 2,
      text: `Turn ${sideText} towards spot ${spot}.`,
      direction: turnDirection,
      distance: '4m',
    },
    {
      number: 3,
      text: `Spot ${spot} is on your ${sideText}.`,
      direction: 'arrive',
      distance: '2m',
    },
  ];
}
