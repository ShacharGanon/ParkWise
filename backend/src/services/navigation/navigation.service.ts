export interface NavigationStep {
  number: number;
  text: string;
  direction: 'straight' | 'turn_left' | 'turn_right' | 'arrive';
  distance: string;
}

/**
 * Generates clear, turn-by-turn text navigation instructions that follow
 * garage one-way traffic rules from ENTRY to the assigned spot (A01-A10).
 */
export function generateTurnByTurnDirections(
  assignedSpot: string,
  _waypoints: string[] = []
): NavigationStep[] {
  const spot = (assignedSpot || 'A01').toUpperCase().trim();
  const spotNum = parseInt(spot.replace(/\D/g, ''), 10) || 1;

  // Spots A01 - A05 are in Bay 1 (accessible from Intersection 1)
  // Spots A06 - A10 are in Bay 2 (accessible from Intersection 2)
  // Or A01-A05 on Left side, A06-A10 on Right side
  const isLeftBay = spotNum <= 5;
  const baySide = isLeftBay ? 'left' : 'right';

  if (spotNum <= 2) {
    // A01, A02: Left bay right after Intersection 1 (Accessible spots)
    return [
      {
        number: 1,
        text: 'Drive straight 15m from the main entrance along the central lane.',
        direction: 'straight',
        distance: '15m',
      },
      {
        number: 2,
        text: 'Turn left at Intersection 1 into Bay A (Accessible Zone).',
        direction: 'turn_left',
        distance: '5m',
      },
      {
        number: 3,
        text: `Spot ${spot} is on your left in Bay A (illuminated cyan indicator).`,
        direction: 'arrive',
        distance: '2m',
      },
    ];
  }

  if (spotNum <= 5) {
    // A03, A04, A05
    return [
      {
        number: 1,
        text: 'Drive straight 20m from the main entrance along the central lane.',
        direction: 'straight',
        distance: '20m',
      },
      {
        number: 2,
        text: `Turn ${baySide} at Intersection 1 towards bay ${spot}.`,
        direction: isLeftBay ? 'turn_left' : 'turn_right',
        distance: '8m',
      },
      {
        number: 3,
        text: `Spot ${spot} is on your ${baySide} (illuminated cyan indicator).`,
        direction: 'arrive',
        distance: '3m',
      },
    ];
  }

  // A06 - A10: Past Intersection 1 down the central lane to Intersection 2
  return [
    {
      number: 1,
      text: 'Drive straight 25m from the main entrance past Intersection 1.',
      direction: 'straight',
      distance: '25m',
    },
    {
      number: 2,
      text: `Turn right at Intersection 2 into Bay B towards spot ${spot}.`,
      direction: 'turn_right',
      distance: '10m',
    },
    {
      number: 3,
      text: `Spot ${spot} is directly ahead on your right (illuminated cyan indicator).`,
      direction: 'arrive',
      distance: '3m',
    },
  ];
}

