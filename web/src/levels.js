export const LEVEL_COUNT = 30;
export const PER_WORLD = 6;

// sky: gradient stops from ground to stratosphere
export const WORLDS = [
  { name: 'Sushi Bar', sky: ['#ffd9a8', '#ffb37e', '#ff8e72', '#7a4a8c'], petal: '#fff3d6', tint: '#e8553d' },
  { name: 'Bamboo Garden', sky: ['#e3f6c8', '#a8dfa0', '#5fbf9a', '#2a7f8f'], petal: '#d8f5a2', tint: '#3d9b6a' },
  { name: 'Sakura Park', sky: ['#ffe3ee', '#ffc0d6', '#f59ac0', '#8a6bd1'], petal: '#ff9cc2', tint: '#e0558f' },
  { name: 'Night Market', sky: ['#ff9e6d', '#c9507a', '#5b2a86', '#1a1440'], petal: '#ffd27a', tint: '#8a3f9e' },
  { name: 'Neo Tokyo', sky: ['#3a1c71', '#24246b', '#0f1b4d', '#050816'], petal: '#6ef3ff', tint: '#3d5bd9' },
];

export function patternsFor(step) {
  if (step < 3) return ['linear'];
  if (step < 7) return ['linear', 'sine'];
  if (step < 13) return ['linear', 'sine', 'burst'];
  if (step < 19) return ['linear', 'sine', 'burst', 'dash'];
  return ['linear', 'sine', 'burst', 'dash', 'feint'];
}

export function levelConfig(n) {
  const world = Math.floor((n - 1) / PER_WORLD);
  const boss = n % PER_WORLD === 0;
  return {
    mode: 'level',
    n,
    world,
    boss,
    target: 8 + Math.floor(n * 0.8) + (boss ? 4 : 0),
    speed: Math.min(6.2, 2.6 + n * 0.11 + (boss ? 0.3 : 0)),
    patterns: patternsFor(n),
  };
}

export function endlessConfig() {
  return { mode: 'endless', n: 0, world: 0, target: 0, speed: 3, patterns: ['linear'] };
}
