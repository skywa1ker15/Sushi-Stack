// Local-only persistence. Nothing leaves the device.
const KEY = 'sushi-stack-save-v1';

const defaults = () => ({
  coins: 0,
  stars: {},
  unlockedLevel: 1,
  best: 0,
  owned: [],
  daily: { last: null, streak: 0 },
  settings: { sfx: true, music: true, haptics: true, hq: true },
  tutorialDone: false,
  stats: { pieces: 0, perfects: 0 },
  theme: 'peach',
  xp: 0,
  streak: 0,
  missions: null,
});

function load() {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return d;
    return {
      ...d,
      ...s,
      stars: { ...(s.stars || {}) },
      owned: Array.isArray(s.owned) ? s.owned : [],
      daily: { ...d.daily, ...(s.daily || {}) },
      settings: { ...d.settings, ...(s.settings || {}) },
      stats: { ...d.stats, ...(s.stats || {}) },
      xp: Number.isFinite(s.xp) ? s.xp : 0,
      streak: Number.isFinite(s.streak) ? s.streak : 0,
      missions: s.missions && typeof s.missions === 'object' ? s.missions : null,
    };
  } catch (e) {
    return d;
  }
}

export const save = load();

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    /* storage unavailable: play on without saving */
  }
}

export function resetSave() {
  const d = defaults();
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, d);
  persist();
}
