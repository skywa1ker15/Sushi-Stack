// Boosters, level twists, the lucky wheel, achievements and cosmetic styles.

// Consumables used during a run.
export const BOOSTS = [
  { id: 'slow', name: 'Slow-mo', desc: 'Rolls slide at half speed for 10 seconds', price: 60 },
  { id: 'shield', name: 'Shield', desc: 'Your next miss costs no life', price: 80 },
  { id: 'magnet', name: 'Magnet', desc: 'Your next 3 landings snap to PERFECT', price: 100 },
];

// Rule changes that give some levels their own flavour.
export const TWISTS = {
  wind: { name: 'Windy', desc: 'Gusts push falling rolls' },
  turbo: { name: 'Turbo', desc: 'Faster rolls, double coins' },
  blind: { name: 'No guide', desc: 'The landing shadow is hidden' },
  gold: { name: 'Gold rush', desc: 'Lucky rolls everywhere' },
};
export const TWIST_IDS = Object.keys(TWISTS);

// Serving boards. `classic` takes its colours from the world.
export const BOARDS = [
  { id: 'classic', name: 'Classic', desc: 'Matches every world', price: 0, tray: '#f2a65a', top: '#fff5e6' },
  { id: 'bamboo', name: 'Bamboo', desc: 'Fresh green slats', price: 150, tray: '#9cc46a', top: '#eef6cf' },
  { id: 'marble', name: 'Marble', desc: 'Cool polished stone', price: 300, tray: '#cfd2de', top: '#ffffff', mat: { roughness: 0.18 } },
  { id: 'lacquer', name: 'Lacquer', desc: 'Glossy black and red', price: 450, tray: '#231417', top: '#b3262b', mat: { roughness: 0.14 } },
  { id: 'neon', name: 'Neon', desc: 'Glows in the dark', price: 600, tray: '#2a2470', top: '#151538', glow: '#6ef3ff' },
  { id: 'gold', name: 'Golden', desc: 'For true sushi royalty', price: 900, tray: '#ffcf5a', top: '#fff3bf', mat: { roughness: 0.25, metalness: 1 } },
];

// What a roll leaves behind as it drops.
export const TRAILS = [
  { id: 'sparkle', name: 'Sparkle', desc: 'A soft white shimmer', price: 0, kind: 'dots', colors: ['#ffffff'] },
  { id: 'stars', name: 'Stardust', desc: 'Golden stars', price: 120, kind: 'stars', colors: ['#ffe27a', '#ffc24a', '#ffffff'] },
  { id: 'hearts', name: 'Hearts', desc: 'Stack with love', price: 200, kind: 'hearts', colors: ['#ff7a9a', '#ffb3c4'] },
  { id: 'bubbles', name: 'Bubbles', desc: 'Cool blue fizz', price: 280, kind: 'dots', colors: ['#bfeaff', '#7cc4ff', '#ffffff'] },
  { id: 'rainbow', name: 'Rainbow', desc: 'Every colour at once', price: 400, kind: 'dots', colors: ['#ff7a9a', '#ffd257', '#7be0a8', '#7cc4ff', '#c9a0ff'] },
];

// Lucky wheel segments, clockwise from the top. `w` is the relative chance.
export const WHEEL = [
  { type: 'coins', n: 20, w: 22 },
  { type: 'boost', id: 'slow', w: 12 },
  { type: 'coins', n: 40, w: 20 },
  { type: 'boost', id: 'shield', w: 11 },
  { type: 'coins', n: 75, w: 14 },
  { type: 'boost', id: 'magnet', w: 10 },
  { type: 'coins', n: 120, w: 8 },
  { type: 'coins', n: 300, w: 3 },
];

export function pickSegment(rand = Math.random()) {
  const total = WHEEL.reduce((a, s) => a + s.w, 0);
  let r = rand * total;
  for (let i = 0; i < WHEEL.length; i++) { r -= WHEEL[i].w; if (r < 0) return i; }
  return WHEEL.length - 1;
}

export const CHALLENGE_REWARD = 100;
export const WORLD_REWARD = 50;

// Long-term goals. `v` reads the current value from a snapshot of the player's numbers.
const A = (id, name, desc, key, goal, coins, ticket = 0) => ({ id, name, desc, key, goal, coins, ticket });
export const ACHIEVEMENTS = [
  A('stack1', 'First tower', 'Stack 100 rolls', 'pieces', 100, 40),
  A('stack2', 'Roll machine', 'Stack 1,000 rolls', 'pieces', 1000, 150, 1),
  A('stack3', 'Sushi factory', 'Stack 5,000 rolls', 'pieces', 5000, 400, 2),
  A('perf1', 'Sharp eye', 'Land 50 perfect drops', 'perfects', 50, 40),
  A('perf2', 'Surgeon', 'Land 500 perfect drops', 'perfects', 500, 200, 1),
  A('combo1', 'On a roll', 'Reach a ×10 combo', 'combo', 10, 60),
  A('combo2', 'Unstoppable', 'Reach a ×20 combo', 'combo', 20, 200, 1),
  A('star1', 'Star collector', 'Earn 30 stars', 'stars', 30, 60),
  A('star2', 'Star hoarder', 'Earn 90 stars', 'stars', 90, 200, 1),
  A('star3', 'Constellation', 'Earn 150 stars', 'stars', 150, 400, 2),
  A('high1', 'Skyscraper', 'Reach height 25 in Endless', 'best', 25, 80),
  A('high2', 'Space elevator', 'Reach height 50 in Endless', 'best', 50, 250, 1),
  A('world1', 'Globetrotter', 'Clear 5 worlds', 'worlds', 5, 150, 1),
  A('world2', 'Sushi master', 'Clear every world', 'worlds', 10, 500, 3),
  A('rolls1', 'Menu expert', 'Collect 15 rolls', 'rolls', 15, 100),
  A('rolls2', 'Full menu', 'Collect every roll', 'rolls', 30, 500, 2),
  A('spin1', 'Lucky streak', 'Spin the wheel 10 times', 'spins', 10, 80),
  A('chal1', 'Challenger', 'Win 5 daily challenges', 'challenges', 5, 150, 1),
  A('rank1', 'Head chef', 'Reach chef rank 20', 'rank', 20, 250, 1),
];
