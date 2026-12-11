export type SurfaceType = 'tee' | 'fairway' | 'rough' | 'bunker' | 'green' | 'water';

export type SwingPhase = 'aim' | 'power' | 'impact' | 'flying' | 'rolling' | 'holed';

export interface Club {
  name: string;
  maxDistanceYards: number;
  loftDeg: number;
  isPutter?: boolean;
}

export const CLUBS: Club[] = [
  { name: '1W', maxDistanceYards: 230, loftDeg: 11 },
  { name: '3W', maxDistanceYards: 200, loftDeg: 15 },
  { name: '3I', maxDistanceYards: 175, loftDeg: 21 },
  { name: '5I', maxDistanceYards: 155, loftDeg: 27 },
  { name: '7I', maxDistanceYards: 135, loftDeg: 34 },
  { name: '9I', maxDistanceYards: 115, loftDeg: 42 },
  { name: 'PW', maxDistanceYards: 95, loftDeg: 48 },
  { name: 'SW', maxDistanceYards: 70, loftDeg: 56 },
  { name: 'PT', maxDistanceYards: 30, loftDeg: 2, isPutter: true },
];

export interface WindState {
  speedMps: number;
  angleRad: number; // 0 = +Z, PI/2 = +X
}
