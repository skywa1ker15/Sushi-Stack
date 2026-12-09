export const PER_WORLD = 6;

// sky: gradient stops from ground to stratosphere
export const WORLDS = [
  { name: 'Sushi Bar', sky: ['#ffe8c4', '#ffd0a0', '#ffb5a0', '#c7a0e0'], petal: '#fff6e0', tint: '#f08a5a' },
  { name: 'Bamboo Garden', sky: ['#e9f8cf', '#c4ecc0', '#9fdcd0', '#8cc4e8'], petal: '#e4f8b8', tint: '#5fb07a' },
  { name: 'Sakura Park', sky: ['#ffeaf1', '#ffd0e0', '#f8b4d4', '#b8a4ec'], petal: '#ffa8c8', tint: '#ee6f9f' },
  { name: 'Koi Pond', sky: ['#e2f6ff', '#c6eaf8', '#b0d6f4', '#a4b6ec'], petal: '#ffd0e0', tint: '#3d9bc8' },
  { name: 'Snowy Fuji', sky: ['#f4f8ff', '#dce8ff', '#c4d0f8', '#a8a8e8'], petal: '#ffffff', tint: '#6a8ad8' },
  { name: 'Night Market', sky: ['#f4a488', '#c878a8', '#7a5ab8', '#3a3478'], petal: '#ffe08a', tint: '#8a5ab8' },
  { name: 'Neo Tokyo', sky: ['#6a5ac8', '#4a48a8', '#2e3484', '#1c1c54'], petal: '#8af4ff', tint: '#5a6ae0' },
  { name: 'Starlight', sky: ['#4a3a8a', '#2e2868', '#1c1a4c', '#0c0c2c'], petal: '#fff6c8', tint: '#8a6ae0' },
];
export const LEVEL_COUNT = WORLDS.length * PER_WORLD;

export function patternsFor(step) {
  if (step < 3) return ['linear'];
  if (step < 8) return ['linear', 'sine'];
  if (step < 16) return ['linear', 'sine', 'burst'];
  if (step < 26) return ['linear', 'sine', 'burst', 'dash'];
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
    target: 8 + Math.floor(n * 0.6) + (boss ? 4 : 0),
    speed: Math.min(6.2, 2.6 + n * 0.075 + (boss ? 0.3 : 0)),
    patterns: patternsFor(n),
  };
}

export function endlessConfig() {
  return { mode: 'endless', n: 0, world: 0, target: 0, speed: 3, patterns: ['linear'] };
}
