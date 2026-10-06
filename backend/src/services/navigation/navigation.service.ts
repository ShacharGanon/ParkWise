export interface NavigationStep {
  number: number;
  text: string;
  direction: 'straight' | 'turn_left' | 'turn_right' | 'arrive';
  distance: string;
}

/**
 * Generates clear, turn-by-turn text navigation instructions that follow
 * garage one-way traffic rules without requiring an active GPS signal.
 */
export function generateTurnByTurnDirections(
  assignedSpot: string,
  _waypoints: string[] = []
): NavigationStep[] {
  const spot = (assignedSpot || 'B01').toUpperCase().trim();
  const aisle = spot[0] || 'B';
  const spotNum = parseInt(spot.slice(1), 10) || 1;

  // Derive side of the aisle based on odd/even bay number
  const side = spotNum % 2 === 1 ? 'left' : 'right';

  if (aisle === 'A') {
    return [
      {
        number: 1,
        text: 'Drive straight 20m from the main entrance along the central lane.',
        direction: 'straight',
        distance: '20m',
      },
      {
        number: 2,
        text: 'Turn left at Intersection 1 into Aisle A (follow one-way traffic flow).',
        direction: 'turn_left',
        distance: '15m',
      },
      {
        number: 3,
        text: `Spot ${spot} is on your ${side}, bay ${spotNum} (look for the illuminated cyan indicator).`,
        direction: 'arrive',
        distance: '5m',
      },
    ];
  }

  if (aisle === 'C') {
    return [
      {
        number: 1,
        text: 'Drive straight 35m past Intersection 1 towards Intersection 2.',
        direction: 'straight',
        distance: '35m',
      },
      {
        number: 2,
        text: 'Turn right at Intersection 2 into Aisle C (follow one-way traffic flow).',
        direction: 'turn_right',
        distance: '15m',
      },
      {
        number: 3,
        text: `Spot ${spot} is on your ${side}, bay ${spotNum} (look for the illuminated cyan indicator).`,
        direction: 'arrive',
        distance: '5m',
      },
    ];
  }

  // Default / Aisle B:
  return [
    {
      number: 1,
      text: 'Drive straight 25m from the main entrance along the central lane.',
      direction: 'straight',
      distance: '25m',
    },
    {
      number: 2,
      text: 'Keep right at Intersection 1, then take the first right into Aisle B (Column E).',
      direction: 'turn_right',
      distance: '15m',
    },
    {
      number: 3,
      text: `Spot ${spot} is on your ${side}, bay ${spotNum} (look for the illuminated cyan indicator).`,
      direction: 'arrive',
      distance: '5m',
    },
  ];
}
