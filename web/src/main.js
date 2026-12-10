import * as game from './game.js';
import * as audio from './audio.js';
import { PIECES } from './models.js';
import { save, persist, resetSave } from './save.js';
import { WORLDS, LEVEL_COUNT, PER_WORLD, levelConfig, endlessConfig } from './levels.js';
import { THEMES, DYNAMIC, applyTheme } from './themes.js';
import { dayKey, ensureMissions, missionText, missionIcon, missionDone, claimable, trackMissions, rankOf, rankInfo, CHEST, RANK_COINS } from './meta.js';

const VERSION = '1.3.0';
const REVIVE_COST = 30;
const ENDLESS_AFTER = 3;
const DAILY = [20, 30, 40, 50, 60, 80, 150];
const SCREENS = ['home', 'map', 'collection', 'missions'];

const $ = (id) => document.getElementById(id);
const el = {
  flash: $('flash'), combo: $('hud-combo'), fever: $('hud-fever'), home: $('home'), map: $('map'), collection: $('collection'), missions: $('missions'),
  hud: $('hud'), nav: $('nav'), modal: $('modal'), card: $('modal-card'), fx: $('fx'), hint: $('tap-hint'), snack: $('snack'),
};

const svg = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = {
  star: svg('M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7-6.3-3.4-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z'),
  heart: svg('M12 21.3l-1.5-1.3C5 15.1 2 12.3 2 8.6 2 5.7 4.3 3.5 7.1 3.5c1.7 0 3.5.9 4.9 2.6 1.4-1.7 3.2-2.6 4.9-2.6C19.7 3.5 22 5.7 22 8.6c0 3.7-3 6.5-8.5 11.400z'),
  lock: svg('M17 9V7A5 5 0 007 7v2H5.5A1.5 1.5 0 004 10.500V20a2 2 0 002 2h12a2 2 0 002-2v-9.500A1.5 1.5 0 0018.500 9zm-8-2a3 3 0 016 0v2H9z'),
  gear: svg('M19.4 13a7.600 7.600 0 000-2l2-1.600-2-3.400-2.400 1a7.400 7.400 0 00-1.700-1L15 3.500h-4l-.4 2.500a7.400 7.400 0 00-1.700 1l-2.400-1-2 3.400L6.600 11a7.600 7.600 0 000 2l-2 1.600 2 3.400 2.400-1a7.400 7.400 0 001.700 1l.4 2.500h4l.4-2.500a7.400 7.400 0 001.700-1l2.400 1 2-3.400zM13 15.500a3.500 3.500 0 110-7 3.500 3.500 0 010 7z'),
  home: svg('M4 11.200L12 4l8 7.200V19.500a1.500 1.500 0 01-1.500 1.500H14.500v-6h-5v6H5.500A1.500 1.500 0 014 19.500z'),
  map: svg('M9 3.500L3.500 5.500v15L9 18.500l6 2 5.500-2v-15L15 5.500zm.800 2.400l4.400 1.500v10.700l-4.400-1.500z'),
  rolls: svg('M12 3a9 9 0 100 18 9 9 0 000-18zm0 5.500a3.500 3.500 0 110 7 3.500 3.500 0 010-7z'),
  target: svg('M12 2a10 10 0 100 20 10 10 0 000-20zm0 3a7 7 0 110 14 7 7 0 010-14zm0 3.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7z'),
  play: svg('M8 5.200v13.600a1 1 0 001.500.900l11-6.800a1 1 0 000-1.800l-11-6.800A1 1 0 008 5.200z'),
  flame: svg('M12 2c1 3.500 5.500 5.500 5.500 11a5.500 5.500 0 01-11 0c0-1.900.700-3.400 1.800-4.500.300 1.600 1 2.500 1.900 2.500C10 8 10.500 4.500 12 2z'),
  check: svg('M9.500 16.200L5.300 12l-1.400 1.400 5.600 5.600 11-11-1.400-1.400z'),
  gift: svg('M3.500 8.500h17v3.500h-17zm1.500 5h6v7.500H6.500A1.500 1.500 0 015 19.500zm8 0h6v6a1.500 1.500 0 01-1.500 1.500H13zM12 8C10.500 3 5.500 4.500 7.500 8zm0 0c1.500-5 6.500-3.500 4.500 0z'),
  bolt: svg('M13.500 2L5 13.500h5.500L9.500 22 19 9.500h-5.500z'),
  tower: svg('M12 2.500l6.500 7.500h-4v4h-5v-4h-4zM6 16.500h12V21H6z'),
};

// Scalloped "cookie" badge, one of the Material 3 Expressive shapes.
const COOKIE = (() => {
  let d = '';
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2, r = 10.5 + 1.15 * Math.cos(a * 9);
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  }
  return `${d}Z`;
})();
const badge = (n, cls = '') => `<span class="rank-badge ${cls}"><svg viewBox="-12 -12 24 24"><path d="${COOKIE}"/></svg><b>${n}</b></span>`;
const wavy = (p, cls = '') => `<div class="wavy ${cls}" style="--p:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%"><div><i></i></div><b></b></div>`;
const starSvg = (on) => ICON.star.replace('<svg', `<svg class="${on ? 'on' : ''}"`);

let screen = 'home';
let modalKind = null;
let run = null;          // { type: 'level' | 'endless', n, c: totals already banked, lost, streakBefore }
let thumbs = {};
let resetArmed = false;
let tab = 'rolls';
let dynamic = null;      // Material You colours handed over by Android 12+

// ---------- helpers ----------
const unlockedPieces = () => PIECES.filter((p) => (p.unlock && p.unlock <= save.unlockedLevel) || save.owned.includes(p.id));
const poolFor = (n) => PIECES.filter((p) => (p.unlock && p.unlock <= n) || save.owned.includes(p.id));
const coinHtml = (n) => `<span class="ico coin"></span><span>${n}</span>`;
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
const worldOf = (n) => Math.min(WORLDS.length - 1, Math.floor((n - 1) / PER_WORLD));
const currentWorld = () => worldOf(save.unlockedLevel);
const endlessOpen = () => save.unlockedLevel > ENDLESS_AFTER;

function haptic(p) {
  if (save.settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* unsupported */ } }
}

function themeDef(id) {
  if (id === 'dynamic') return dynamic ? { ...DYNAMIC, c: dynamic, dark: dynamic.dark } : null;
  return THEMES.find((t) => t.id === id) || null;
}

function useTheme() {
  const t = themeDef(save.theme) || THEMES[0];
  applyTheme(t.c, t.dark);
}

function setWorld(w, progress = 0) {
  const world = WORLDS[w];
  document.documentElement.style.setProperty('--sky', `linear-gradient(to top, ${world.sky.join(', ')})`);
  document.body.style.backgroundPosition = `50% ${100 - progress * 100}%`;
  game.setWorld(w, world.petal);
  game.setSky(world.sky);
  game.setProgress(progress);
  audio.setWorld(w);
}

function floatText(text, x, y, cls) {
  const d = document.createElement('div');
  d.className = `float ${cls || ''}`;
  d.textContent = text;
  d.style.left = `${x}px`;
  d.style.top = `${y}px`;
  el.fx.appendChild(d);
  d.addEventListener('animationend', () => d.remove());
}

function flash(kind) {
  el.flash.className = '';
  void el.flash.offsetWidth;
  el.flash.className = kind;
}

const snacks = [];
let snackBusy = false;
function nextSnack() {
  const t = snacks.shift();
  if (!t) { snackBusy = false; return; }
  snackBusy = true;
  el.snack.textContent = t;
  el.snack.className = 'show';
  setTimeout(() => { el.snack.className = ''; setTimeout(nextSnack, 260); }, 2300);
}
function snack(text) {
  snacks.push(text);
  if (!snackBusy) nextSnack();
}

function dailyState() {
  const now = new Date();
  const today = dayKey(now);
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  const claimed = save.daily.last === today;
  const streak = claimed ? save.daily.streak : save.daily.last === dayKey(y) ? (save.daily.streak % 7) + 1 : 1;
  return { today, claimed, streak };
}

// ---------- screens ----------
const RENDER = { home: renderHome, map: renderMap, collection: renderCollection, missions: renderMissions };

function show(name) {
  screen = name;
  for (const k of SCREENS) el[k].classList.toggle('hidden', name !== k);
  el.hud.classList.toggle('hidden', name !== 'game');
  el.nav.classList.toggle('hidden', name === 'game');
  document.body.classList.remove('fever');
  game.setRender(name === 'home' || name === 'game');
  if (RENDER[name]) RENDER[name]();
  renderNav();
}

function toIdle() {
  if (game.state().mode === 'idle') return;
  setWorld(currentWorld());
  game.startIdle(unlockedPieces());
}

function renderNav() {
  ensureMissions(endlessOpen());
  const waiting = claimable();
  const items = [['home', 'Home', ICON.home, dailyState().claimed ? '' : '<i class="badge"></i>'], ['map', 'Journey', ICON.map, ''], ['collection', 'Collection', ICON.rolls, ''], ['missions', 'Missions', ICON.target, waiting ? `<i class="badge num">${waiting}</i>` : '']];
  el.nav.innerHTML = items.map(([id, label, icon, extra]) => `<button class="nav-item ${screen === id ? 'on' : ''}" data-act="${id}"><span class="nav-ind">${icon}${extra}</span><span>${label}</span></button>`).join('');
}

function renderHome() {
  const endless = endlessOpen();
  const daily = dailyState();
  const rk = rankInfo(save.xp);
  const lvl = Math.min(LEVEL_COUNT, save.unlockedLevel);
  const finished = (save.stars[LEVEL_COUNT] || 0) > 0;
  el.home.innerHTML = `
    <div class="appbar">
      <button class="rank-chip" data-act="missions" aria-label="Chef rank ${rk.rank}">${badge(rk.rank)}<span><b>${rk.title}</b>${wavy(rk.frac)}</span></button>
      <div class="spacer"></div>
      <div class="chip">${coinHtml(save.coins)}</div>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${ICON.gear}</button>
    </div>
    <div class="logo"><span>SUSHI</span><span>STACK</span><em>STACK IT SKY HIGH</em></div>
    <div class="spacer"></div>
    <div class="home-btns">
      ${save.streak > 1 ? `<div class="chip streak">${ICON.flame}<span>Win streak ×${save.streak}</span></div>` : ''}
      <button class="fab" data-act="play"><span class="fab-ico">${ICON.play}</span><span class="fab-text"><b>${finished ? 'Replay' : 'Play'}</b><small>Level ${lvl} · ${WORLDS[worldOf(lvl)].name}</small></span></button>
      <div class="group">
        <button class="btn tonal" data-act="endless" ${endless ? '' : 'disabled'}>${ICON.tower}<span>Endless<small>${endless ? `Best ${save.best}` : `Beat level ${ENDLESS_AFTER}`}</small></span></button>
        <button class="btn tertiary" data-act="daily">${ICON.gift}<span>Daily gift<small>${daily.claimed ? 'Back tomorrow' : 'Ready to claim!'}</small></span>${daily.claimed ? '' : '<i class="dot"></i>'}</button>
      </div>
    </div>`;
}

function renderMap() {
  const NODE = 104, BAND = 60;
  const pos = [];
  let y = 70;
  const bands = [];
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    if ((n - 1) % PER_WORLD === 0) { bands.push({ w: (n - 1) / PER_WORLD, y }); y += BAND; }
    pos.push({ n, x: 50 + 27 * Math.sin(n * 1.15), y });
    y += NODE;
  }
  const total = y + 40;
  const pts = pos.map((p) => `${p.x},${total - p.y - 33}`).join(' ');
  let html = `<svg viewBox="0 0 100 ${total}" preserveAspectRatio="none"><polyline points="${pts}" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="0.9"/><polyline points="${pts}" stroke="#e0b98a" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  bands.forEach((b, i) => {
    const topY = i + 1 < bands.length ? bands[i + 1].y : total;
    const w = WORLDS[b.w];
    html = `<div class="world-band" style="bottom:${b.y - 20}px;height:${topY - b.y}px;background:linear-gradient(to top, ${w.sky[0]}, ${w.sky[1]})"></div>` + html;
    html += `<div class="world-tag" style="bottom:${b.y - 4}px;background:${w.tint}">${w.name}</div>`;
  });
  for (const p of pos) {
    const stars = save.stars[p.n] || 0;
    const locked = p.n > save.unlockedLevel;
    const cls = locked ? 'locked' : p.n === save.unlockedLevel && !stars ? 'current' : stars ? 'done' : '';
    const gift = PIECES.find((q) => q.unlock === p.n && p.n > 1);
    html += `<button class="node ${cls} ${p.n % PER_WORLD === 0 ? 'boss' : ''}" data-act="level" data-n="${p.n}" style="left:${p.x}%;bottom:${p.y}px">
      ${locked ? ICON.lock : p.n}
      ${gift && locked ? `<img src="${thumbs[gift.id]}" alt="">` : ''}
      ${locked ? '' : `<span class="stars">${[1, 2, 3].map((s) => starSvg(s <= stars)).join('')}</span>`}
    </button>`;
  }
  el.map.innerHTML = `
    <div class="appbar">
      <h1>Journey</h1>
      <div class="chip">${ICON.star.replace('<svg', '<svg class="ico gold"')}<span>${totalStars()}/${LEVEL_COUNT * 3}</span></div>
      <div class="chip">${coinHtml(save.coins)}</div>
    </div>
    <div id="map-scroll"><div id="map-inner" style="height:${total}px">${html}</div></div>`;
  const sc = $('map-scroll');
  const cur = pos[Math.min(LEVEL_COUNT, save.unlockedLevel) - 1];
  sc.scrollTop = total - cur.y - sc.clientHeight / 2;
}

function renderCollection() {
  let body;
  if (tab === 'themes') {
    const stars = totalStars();
    const active = themeDef(save.theme) ? save.theme : 'peach';
    const list = dynamic ? [{ ...DYNAMIC, c: dynamic }, ...THEMES] : THEMES;
    body = list.map((t) => {
      const on = active === t.id;
      const foot = on ? `<div class="tag ok">${ICON.check}Applied</div>`
        : stars >= t.need ? `<button class="btn tonal" data-act="theme" data-id="${t.id}">Apply</button>`
          : `<div class="tag">${ICON.lock}${t.need} stars</div>`;
      return `<div class="tcard ${on ? 'on' : ''}">
        <div class="swatch" style="background:${t.c.surface}"><i style="background:${t.c.primary}"></i><i style="background:${t.c['secondary-container']}"></i><i style="background:${t.c['tertiary-container']}"></i></div>
        <b>${t.name}</b><span>${t.desc}</span>${foot}</div>`;
    }).join('');
  } else {
    body = PIECES.map((p) => {
      const owned = save.owned.includes(p.id);
      const open = p.unlock ? p.unlock <= save.unlockedLevel : owned;
      let foot;
      if (open) foot = `<div class="tag ok">${ICON.check}Unlocked</div>`;
      else if (p.unlock) foot = `<div class="tag">${ICON.lock}Level ${p.unlock}</div>`;
      else foot = `<button class="btn tertiary" data-act="buy" data-id="${p.id}" ${save.coins >= p.price ? '' : 'disabled'}>${coinHtml(p.price)}</button>`;
      return `<div class="card ${open || p.price ? '' : 'locked'}"><img src="${thumbs[p.id]}" alt=""><b>${p.name}</b><span>${p.desc}</span>${foot}</div>`;
    }).join('');
  }
  const tabBtn = (id, label, count) => `<button class="tab ${tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${label}<small>${count}</small></button>`;
  el.collection.innerHTML = `
    <div class="appbar">
      <h1>Collection</h1>
      <div class="chip">${coinHtml(save.coins)}</div>
    </div>
    <div class="tabs">${tabBtn('rolls', 'Rolls', `${unlockedPieces().length}/${PIECES.length}`)}${tabBtn('themes', 'Themes', `${THEMES.filter((t) => totalStars() >= t.need).length}/${THEMES.length}`)}</div>
    <div class="grid">${body}</div>`;
}

function renderMissions() {
  const m = ensureMissions(endlessOpen());
  const rk = rankInfo(save.xp);
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const mins = Math.max(1, Math.round((midnight - now) / 60000));
  const left = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  const rows = m.list.map((x, i) => {
    const done = missionDone(x);
    const act = x.claimed ? `<div class="tag ok">${ICON.check}Done</div>`
      : done ? `<button class="btn filled" data-act="mclaim" data-i="${i}">${coinHtml(x.reward)}</button>`
        : `<div class="tag">${coinHtml(x.reward)}</div>`;
    return `<div class="mission ${done ? 'done' : ''} ${x.claimed ? 'claimed' : ''}"><div class="m-ico">${ICON[missionIcon(x)]}</div><div class="m-body"><b>${missionText(x)}</b>${wavy(x.progress / x.n)}<small>${x.progress} / ${x.n}</small></div>${act}</div>`;
  }).join('');
  const all = m.list.every((x) => x.claimed);
  const bonus = `<div class="bonus ${all && !m.chest ? 'ready' : ''}"><div class="m-ico">${ICON.gift}</div><div class="m-body"><b>Daily bonus</b><small>${m.chest ? 'Collected. See you tomorrow!' : 'Claim all three missions'}</small></div>${m.chest ? `<div class="tag ok">${ICON.check}Done</div>` : `<button class="btn filled" data-act="chest" ${all ? '' : 'disabled'}>${coinHtml(CHEST)}</button>`}</div>`;
  const stat = (v, label) => `<div><b>${v}</b><small>${label}</small></div>`;
  el.missions.innerHTML = `
    <div class="appbar">
      <h1>Missions</h1>
      <div class="chip">${coinHtml(save.coins)}</div>
    </div>
    <div class="scroll">
      <div class="rank-card">${badge(rk.rank, 'big')}<div><small>CHEF RANK ${rk.rank}</small><b>${rk.title}</b>${wavy(rk.frac)}<small>${rk.top ? 'Top rank reached' : `${rk.cur} / ${rk.need} XP · next rank +${RANK_COINS} coins`}</small></div></div>
      <h3>Daily missions<span>New in ${left}</span></h3>
      ${rows}${bonus}
      <h3>Your kitchen</h3>
      <div class="statgrid">${stat(save.stats.pieces, 'Rolls stacked')}${stat(save.stats.perfects, 'Perfect drops')}${stat(save.best, 'Best endless')}${stat(totalStars(), 'Stars')}${stat(save.streak, 'Win streak')}${stat(`${unlockedPieces().length}/${PIECES.length}`, 'Rolls found')}</div>
    </div>`;
}

// ---------- HUD ----------
let lastScore = -1;
function hud(S) {
  const cfg = S.cfg;
  if (!cfg) return;
  const endless = cfg.mode === 'endless';
  $('hud-title').textContent = endless ? 'Endless' : `Level ${cfg.n}`;
  const bar = $('hud-barwrap');
  bar.classList.toggle('hidden', endless);
  bar.style.setProperty('--p', endless ? '0%' : `${Math.min(100, (S.placed / cfg.target) * 100)}%`);
  $('hud-count').textContent = endless ? `Height ${S.placed} · Best ${save.best}` : `${S.placed} / ${cfg.target}`;
  $('hud-lives').innerHTML = [1, 2, 3].map((i) => ICON.heart.replace('<svg', `<svg class="${i <= S.lives ? '' : 'off'}"`)).join('');
  $('hud-coins').textContent = S.coins;
  const sc = $('hud-score');
  sc.textContent = S.score;
  if (S.score !== lastScore) {
    lastScore = S.score;
    sc.classList.remove('bump');
    void sc.offsetWidth;
    sc.classList.add('bump');
  }
  const fever = S.combo >= 5;
  for (let i = 0; i < el.fever.children.length; i++) el.fever.children[i].className = i < S.combo ? 'on' : '';
  el.fever.classList.toggle('max', fever);
  el.combo.classList.toggle('hidden', S.combo < 2);
  el.combo.classList.toggle('fever', fever);
  el.combo.textContent = fever ? `FEVER ×${S.combo} · 2× coins` : `COMBO ×${S.combo}`;
  document.body.classList.toggle('fever', fever && S.mode === 'play');
  const progress = endless ? Math.min(1, S.placed / 60) : S.placed / cfg.target;
  document.body.style.backgroundPosition = `50% ${100 - progress * 100}%`;
  game.setProgress(progress);
}

// ---------- runs ----------
function newRun(type, n) {
  run = { type, n, c: { coins: 0, placed: 0, perfects: 0, luckies: 0, score: 0 }, lost: false, streakBefore: 0 };
}

function startLevel(n) {
  const cfg = levelConfig(n);
  cfg.pool = poolFor(n);
  newRun('level', n);
  begin(cfg, `Stack ${cfg.target} rolls!`);
}

function startEndless() {
  const cfg = endlessConfig();
  cfg.pool = unlockedPieces();
  cfg.world = currentWorld();
  newRun('endless', 0);
  begin(cfg, 'How high can you go?');
}

function begin(cfg, msg) {
  closeModal();
  setWorld(cfg.world);
  show('game');
  lastScore = -1;
  game.startRun(cfg);
  audio.sfx('start');
  el.hint.classList.toggle('hidden', save.tutorialDone);
  floatText(msg, window.innerWidth / 2, window.innerHeight * 0.34, 'big');
}

// Banks whatever the run has earned since the last call: coins, stats, XP and mission progress.
// Safe to call any number of times (pause > quit, lose > continue > lose again, ...).
function settle(r, extra = {}) {
  const c = run.c;
  const d = { coins: r.coins - c.coins, placed: r.placed - c.placed, perfects: r.perfects - c.perfects, luckies: r.luckies - c.luckies, score: r.score - c.score };
  run.c = { coins: r.coins, placed: r.placed, perfects: r.perfects, luckies: r.luckies, score: r.score };
  save.coins += Math.max(0, d.coins);
  save.stats.pieces += Math.max(0, d.placed);
  save.stats.perfects += Math.max(0, d.perfects);
  const rank0 = rankOf(save.xp);
  const xp = Math.max(0, Math.round(d.score / 10)) + (extra.xp || 0);
  save.xp += xp;
  ensureMissions(endlessOpen());
  const done = trackMissions({
    perfects: Math.max(0, d.perfects), pieces: Math.max(0, d.placed), lucky: Math.max(0, d.luckies),
    combo: r.bestCombo, score: r.score, endless: run.type === 'endless' ? r.placed : 0,
    wins: extra.win ? 1 : 0, stars: extra.stars === 3 ? 1 : 0,
  });
  const rank1 = rankOf(save.xp);
  const rankUp = rank1 > rank0 ? rank1 : 0;
  if (rankUp) save.coins += RANK_COINS * (rank1 - rank0);
  persist();
  return { xp, done, rankUp, rankCoins: RANK_COINS * (rank1 - rank0) };
}

// Leaving a run: bank it. Walking away from an unfinished level breaks the win streak.
function endRun() {
  if (!run) return;
  if (run.type === 'level' && game.state().mode !== 'win') save.streak = 0;
  const s = settle(game.result());
  for (const m of s.done) snack(`Mission complete · ${missionText(m)}`);
  if (s.rankUp) snack(`Rank up! ${rankInfo(save.xp).title} · +${s.rankCoins} coins`);
  run = null;
}

// Shared rows for the end-of-run sheets: XP gained, rank-ups and finished missions.
function progressRows(s) {
  const rk = rankInfo(save.xp);
  let html = `<div class="xp-row">${badge(rk.rank)}<div><small>${rk.title} · +${s.xp} XP</small>${wavy(rk.frac)}</div></div>`;
  if (s.rankUp) html += `<div class="note up">${ICON.bolt}<span>Rank up! Chef rank ${s.rankUp} · +${s.rankCoins} coins</span></div>`;
  for (const m of s.done) html += `<div class="note">${ICON.check}<span>Mission complete · ${missionText(m)}</span></div>`;
  if (s.rankUp || s.done.length) setTimeout(() => audio.sfx('milestone'), 700);
  return html;
}

function onWin(r) {
  const n = run.n;
  const stars = r.livesLost === 0 && r.perfects >= Math.ceil(r.target / 3) ? 3 : r.livesLost <= 1 ? 2 : 1;
  const prev = save.stars[n] || 0;
  const starsBefore = totalStars();
  save.streak += 1;
  const streakBonus = Math.min(save.streak - 1, 5) * 2;
  const bonus = 10 + stars * 5 + Math.max(0, stars - prev) * 10 + streakBonus;
  const before = save.unlockedLevel;
  save.coins += bonus;
  save.stars[n] = Math.max(prev, stars);
  save.unlockedLevel = Math.max(before, Math.min(LEVEL_COUNT, n + 1));
  save.tutorialDone = true;
  const s = settle(r, { win: true, stars, xp: 15 + 5 * stars });
  document.body.classList.remove('fever');
  const fresh = save.unlockedLevel > before ? PIECES.filter((p) => p.unlock === save.unlockedLevel) : [];
  const endlessNew = before <= ENDLESS_AFTER && save.unlockedLevel > ENDLESS_AFTER;
  const starsNow = totalStars();
  const themes = THEMES.filter((t) => t.need > starsBefore && t.need <= starsNow);
  const last = n >= LEVEL_COUNT;
  openModal('win', `
    <h2>${last ? 'Sushi Master!' : `Level ${n} clear!`}</h2>
    <div class="stars-row">${[1, 2, 3].map((i) => starSvg(i <= stars)).join('')}</div>
    <div class="stats"><div>${r.score}<small>SCORE</small></div><div>${r.perfects}<small>PERFECTS</small></div><div>×${r.bestCombo}<small>BEST COMBO</small></div></div>
    <div class="reward">+${r.coins + bonus} <span class="ico coin"></span>${streakBonus ? `<span class="chip streak small">${ICON.flame}<span>Streak +${streakBonus}</span></span>` : ''}</div>
    ${progressRows(s)}
    ${stars < 3 ? `<p class="fine">3 stars: lose no lives and land ${Math.ceil(r.target / 3)} perfects</p>` : ''}
    ${fresh.map((p) => `<div class="unlock"><img src="${thumbs[p.id]}" alt=""><div><small>NEW ROLL UNLOCKED</small>${p.name}</div></div>`).join('')}
    ${endlessNew ? '<div class="unlock"><div><small>NEW MODE UNLOCKED</small>Endless tower</div></div>' : ''}
    ${themes.map((t) => `<div class="unlock"><div class="swatch mini" style="background:${t.c.surface}"><i style="background:${t.c.primary}"></i><i style="background:${t.c['tertiary-container']}"></i></div><div><small>NEW THEME UNLOCKED</small>${t.name}</div></div>`).join('')}
    <div class="col">
      ${last ? '' : `<button class="btn filled" data-act="next">Next level</button>`}
      <div class="group"><button class="btn tonal" data-act="retry">Replay</button><button class="btn tonal" data-act="map">Journey</button></div>
    </div>`);
  for (let i = 0; i < stars; i++) setTimeout(() => audio.sfx('star', i), 250 * i + 150);
  if (fresh.length || endlessNew || themes.length) setTimeout(() => audio.sfx('unlock'), 1000);
}

function onLose(r) {
  const endless = run.type === 'endless';
  if (!endless && !run.lost) { run.streakBefore = save.streak; save.streak = 0; }
  run.lost = true;
  if (endless && r.placed > save.best) { save.best = r.placed; run.best = true; }
  const s = settle(r);
  document.body.classList.remove('fever');
  let head;
  if (endless) {
    const best = !!run.best;
    const gap = save.best - r.placed;
    head = `<h2>${best ? 'New best!' : 'Tower toppled!'}</h2>
      <div class="stats"><div>${r.placed}<small>HEIGHT</small></div><div>${save.best}<small>BEST</small></div><div>${r.score}<small>SCORE</small></div></div>
      ${!best && gap <= 5 ? `<p class="near">${gap === 0 ? 'You tied your best. One more roll does it!' : `Only ${gap + 1} more to beat your best!`}</p>` : ''}`;
  } else {
    const leftN = r.target - r.placed;
    head = `<h2>So close!</h2>
      <div class="stats"><div>${r.placed}/${r.target}<small>STACKED</small></div><div>${r.perfects}<small>PERFECTS</small></div><div>${r.score}<small>SCORE</small></div></div>
      ${wavy(r.placed / r.target, 'thick')}
      <p class="near">Only ${leftN} more roll${leftN === 1 ? '' : 's'} to clear the level!</p>`;
  }
  const canRevive = !r.revived;
  openModal('lose', `${head}
    <div class="reward">+${r.coins} <span class="ico coin"></span></div>
    ${progressRows(s)}
    <div class="col">
      ${canRevive ? `<button class="btn green" data-act="revive" ${save.coins >= REVIVE_COST ? '' : 'disabled'}><span>Continue<small>2 lives for ${REVIVE_COST} coins · you have ${save.coins}</small></span></button>` : ''}
      <div class="group"><button class="btn filled" data-act="retry">Try again</button><button class="btn tonal" data-act="${endless ? 'home' : 'map'}">${endless ? 'Home' : 'Journey'}</button></div>
    </div>`);
}

// ---------- dialogs and sheets ----------
function openModal(kind, html) {
  modalKind = kind;
  const sheet = kind === 'win' || kind === 'lose';
  if (!sheet) audio.sfx('open');
  el.card.innerHTML = (sheet ? '<div class="handle"></div>' : '') + html;
  el.modal.className = sheet ? 'sheet' : '';
  el.card.scrollTop = 0;
}

function closeModal() {
  modalKind = null;
  resetArmed = false;
  el.modal.classList.add('hidden');
}

function pause() {
  if (screen !== 'game' || modalKind) return;
  if (game.state().mode !== 'play') return;
  game.setPaused(true);
  openModal('pause', `<h2>Paused</h2>
    <div class="col">
      <button class="btn filled" data-act="resume">Resume</button>
      <button class="btn tonal" data-act="retry">Restart</button>
      <button class="btn text" data-act="quit">Quit</button>
    </div>`);
}

function settingsModal() {
  const t = (key, label) => `<button class="toggle ${save.settings[key] ? 'on' : ''}" data-act="toggle" data-key="${key}" role="switch" aria-checked="${!!save.settings[key]}"><span>${label}</span><i class="switch"></i></button>`;
  openModal('settings', `<h2>Settings</h2>
    <div class="list">${t('sfx', 'Sound effects')}${t('music', 'Music')}${t('haptics', 'Vibration')}${t('hq', 'High-quality graphics')}</div>
    <p class="fine">Sushi Stack works fully offline and collects no personal data. Your progress is stored only on this device.</p>
    <div class="col">
      <button class="btn text danger" data-act="reset">${resetArmed ? 'Tap again to erase everything' : 'Reset progress'}</button>
      <button class="btn filled" data-act="close">Done</button>
    </div>
    <p class="fine">Version ${VERSION}</p>`);
}

function dailyModal() {
  const d = dailyState();
  const days = DAILY.map((amt, i) => {
    const day = i + 1;
    const cls = day < d.streak || (day === d.streak && d.claimed) ? 'claimed' : day === d.streak ? 'today' : '';
    return `<div class="day ${cls}">Day ${day}<span class="ico coin"></span><b>${amt}</b></div>`;
  }).join('');
  openModal('daily', `<h2>Daily gift</h2>
    <p>Come back every day for bigger rewards.</p>
    <div class="days">${days}</div>
    <div class="col">
      <button class="btn tertiary" data-act="claim" ${d.claimed ? 'disabled' : ''}>${d.claimed ? 'Claimed today' : `Claim ${DAILY[d.streak - 1]} coins`}</button>
      <button class="btn text" data-act="close">Close</button>
    </div>`);
}

function reward(amount, sound) {
  audio.sfx(sound);
  haptic(40);
  floatText(`+${amount} coins`, window.innerWidth / 2, window.innerHeight / 2, 'coin big');
}

// ---------- actions ----------
const ACTIONS = {
  home() { endRun(); closeModal(); toIdle(); show('home'); },
  map() { endRun(); closeModal(); toIdle(); show('map'); },
  collection() { if (run) return; tab = 'rolls'; show('collection'); },
  missions() { if (run) return; show('missions'); },
  play() { startLevel(Math.min(LEVEL_COUNT, save.unlockedLevel)); },
  endless() { if (endlessOpen()) startEndless(); },
  level(t) { const n = +t.dataset.n; if (n >= 1 && n <= save.unlockedLevel) startLevel(n); },
  next() { const n = run ? run.n : save.unlockedLevel - 1; endRun(); startLevel(Math.min(LEVEL_COUNT, n + 1)); },
  retry() {
    if (!run) return;
    const { type, n } = run;
    endRun();
    if (type === 'endless') startEndless(); else startLevel(n);
  },
  pause,
  resume() { closeModal(); game.setPaused(false); },
  quit() { if (run && run.type === 'endless') ACTIONS.home(); else ACTIONS.map(); },
  revive() {
    if (!run || save.coins < REVIVE_COST || game.state().revived) return;
    save.coins -= REVIVE_COST;
    if (run.type === 'level') save.streak = run.streakBefore;
    run.lost = false;
    persist();
    closeModal();
    game.revive();
  },
  settings: settingsModal,
  daily: dailyModal,
  close() { closeModal(); if (screen === 'home') renderHome(); },
  toggle(t) {
    const k = t.dataset.key;
    save.settings[k] = !save.settings[k];
    persist();
    audio.applySettings();
    if (k === 'haptics') haptic(30);
    if (k === 'hq') {
      if (save.settings.hq) { try { localStorage.removeItem('sushi-stack-gfx'); } catch (e) { /* no storage */ } }
      game.setQuality(save.settings.hq ? 2 : 0, save.settings.hq);
    }
    settingsModal();
  },
  reset() {
    if (!resetArmed) { resetArmed = true; settingsModal(); return; }
    resetSave();
    audio.applySettings();
    useTheme();
    closeModal();
    setWorld(currentWorld());
    game.startIdle(unlockedPieces());
    show('home');
  },
  claim() {
    const d = dailyState();
    if (d.claimed) return;
    save.coins += DAILY[d.streak - 1];
    save.daily = { last: d.today, streak: d.streak };
    persist();
    reward(DAILY[d.streak - 1], 'coin');
    closeModal();
    renderHome();
    renderNav();
  },
  buy(t) {
    const p = PIECES.find((q) => q.id === t.dataset.id);
    if (!p || !p.price || save.owned.includes(p.id) || save.coins < p.price) return;
    save.coins -= p.price;
    save.owned.push(p.id);
    persist();
    audio.sfx('buy');
    haptic(40);
    renderCollection();
  },
  tab(t) { tab = t.dataset.tab === 'themes' ? 'themes' : 'rolls'; renderCollection(); },
  theme(t) {
    const d = themeDef(t.dataset.id);
    if (!d || totalStars() < d.need) return;
    save.theme = d.id;
    persist();
    useTheme();
    audio.sfx('buy');
    haptic(30);
    renderCollection();
  },
  mclaim(t) {
    const m = save.missions && save.missions.list[+t.dataset.i];
    if (!m || m.claimed || !missionDone(m)) return;
    m.claimed = true;
    save.coins += m.reward;
    persist();
    reward(m.reward, 'coin');
    renderMissions();
    renderNav();
  },
  chest() {
    const m = save.missions;
    if (!m || m.chest || !m.list.every((x) => x.claimed)) return;
    m.chest = true;
    save.coins += CHEST;
    persist();
    reward(CHEST, 'unlock');
    renderMissions();
    renderNav();
  },
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled || !ACTIONS[t.dataset.act]) return;
  audio.unlock();
  audio.sfx('click');
  ACTIONS[t.dataset.act](t);
});

window.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (screen !== 'game' || modalKind || e.target.closest('button')) return;
  if (game.tap()) el.hint.classList.add('hidden');
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && screen === 'game' && !modalKind) { e.preventDefault(); if (game.tap()) el.hint.classList.add('hidden'); }
  if (e.code === 'Escape') window.onAndroidBack();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- host (Android) hooks ----------
window.onAndroidBack = () => {
  if (modalKind === 'pause') { ACTIONS.resume(); return true; }
  if (modalKind === 'win' || modalKind === 'lose') { ACTIONS.quit(); return true; }
  if (modalKind) { ACTIONS.close(); return true; }
  if (screen === 'game') { pause(); return true; }
  if (screen !== 'home') { ACTIONS.home(); return true; }
  return false;
};
window.onAppPause = () => { pause(); audio.suspend(); };
window.onAppResume = () => { audio.resume(); };
// Android 12+ passes its wallpaper-based Material You palette (colour roles as #rrggbb, plus `dark`).
window.onAndroidTheme = (c) => {
  if (!c || typeof c !== 'object') return;
  const clean = { dark: !!c.dark };
  for (const k of Object.keys(THEMES[0].c)) {
    if (!/^#[0-9a-f]{6}$/i.test(c[k])) return;
    clean[k] = c[k];
  }
  dynamic = clean;
  useTheme();
  if (screen === 'collection') renderCollection();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAppPause(); else window.onAppResume(); });

// ---------- boot ----------
useTheme();
game.init($('c'), { hud, float: floatText, flash, win: onWin, lose: onLose, haptic });
if (!save.settings.hq) game.setQuality(0);
thumbs = game.makeThumbs(200);
setWorld(currentWorld());
game.startIdle(unlockedPieces());
show('home');
if (save.tutorialDone && !dailyState().claimed) dailyModal();

window.__sushi = { game, save, startLevel, startEndless, thumbs, version: VERSION };
