// Long-term loops: daily missions and the chef rank ladder.
import { save } from './save.js';

export const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

const s = (n) => (n > 1 ? 's' : '');
const TEMPLATES = {
  perfects: { text: (n) => `Land ${n} perfect drops`, tiers: [10, 20, 35], icon: 'star' },
  pieces: { text: (n) => `Stack ${n} rolls`, tiers: [30, 60, 100], icon: 'rolls' },
  combo: { text: (n) => `Reach a ×${n} combo`, tiers: [4, 6, 8], max: true, icon: 'flame' },
  wins: { text: (n) => `Clear ${n} level${s(n)}`, tiers: [2, 3, 5], icon: 'check' },
  stars: { text: (n) => `Earn 3 stars ${n} time${s(n)}`, tiers: [1, 2, 3], icon: 'star' },
  score: { text: (n) => `Score ${n} in one run`, tiers: [300, 600, 1000], max: true, icon: 'bolt' },
  lucky: { text: (n) => `Catch ${n} lucky roll${s(n)}`, tiers: [1, 2, 3], icon: 'gift' },
  endless: { text: (n) => `Reach height ${n} in Endless`, tiers: [10, 15, 25], max: true, icon: 'tower' },
};
const REWARDS = [30, 50, 80];
export const CHEST = 100;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Three missions a day (easy, medium, hard), the same for the whole day.
export function ensureMissions(endlessOpen) {
  const today = dayKey(new Date());
  const m = save.missions;
  if (m && m.day === today && Array.isArray(m.list) && m.list.length === 3 && m.list.every((x) => TEMPLATES[x.id])) return m;
  let h = 2166136261;
  for (const ch of today) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = rng(h);
  const ids = Object.keys(TEMPLATES).filter((id) => id !== 'endless' || endlessOpen);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  save.missions = {
    day: today,
    chest: false,
    list: ids.slice(0, 3).map((id, tier) => ({ id, n: TEMPLATES[id].tiers[tier], reward: REWARDS[tier], progress: 0, claimed: false })),
  };
  return save.missions;
}

export const missionText = (m) => TEMPLATES[m.id].text(m.n);
export const missionIcon = (m) => TEMPLATES[m.id].icon;
export const missionDone = (m) => m.progress >= m.n;

// How many rewards are waiting to be collected (missions plus the bonus chest).
export function claimable() {
  const m = save.missions;
  if (!m) return 0;
  const open = m.list.filter((x) => missionDone(x) && !x.claimed).length;
  return open + (!m.chest && m.list.every((x) => x.claimed) ? 1 : 0);
}

// Feeds what happened since the last call into today's missions. Returns the ones that just completed.
export function trackMissions(delta) {
  const m = save.missions;
  if (!m) return [];
  const fresh = [];
  for (const x of m.list) {
    if (missionDone(x)) continue;
    const v = delta[x.id] || 0;
    x.progress = Math.min(x.n, TEMPLATES[x.id].max ? Math.max(x.progress, v) : x.progress + v);
    if (missionDone(x)) fresh.push(x);
  }
  return fresh;
}

// ---- chef rank ----
export const MAX_RANK = 40;
export const RANK_COINS = 20;
const TITLES = ['Dishwasher', 'Rice Washer', 'Apprentice', 'Roll Maker', 'Line Chef', 'Sushi Chef', 'Head Chef', 'Itamae', 'Master Itamae', 'Sushi Legend'];
const floorOf = (rank) => 50 * (rank - 1) * (rank - 1);

export const rankOf = (xp) => Math.min(MAX_RANK, Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1);

export function rankInfo(xp) {
  const rank = rankOf(xp);
  const top = rank >= MAX_RANK;
  const base = floorOf(rank), need = top ? 1 : floorOf(rank + 1) - base;
  const cur = top ? 1 : xp - base;
  return { rank, title: TITLES[Math.min(TITLES.length - 1, Math.floor((rank - 1) / 4))], cur, need, frac: Math.min(1, cur / need), top };
}
