import * as game from './game.js';
import * as audio from './audio.js';
import { PIECES } from './models.js';
import { save, persist, resetSave } from './save.js';
import { WORLDS, LEVEL_COUNT, PER_WORLD, levelConfig, endlessConfig, challengeConfig } from './levels.js';
import { BOOSTS, TWISTS, BOARDS, TRAILS, WHEEL, pickSegment, ACHIEVEMENTS, CHALLENGE_REWARD, WORLD_REWARD } from './extras.js';
import { THEMES, DYNAMIC, applyTheme } from './themes.js';
import { dayKey, ensureMissions, missionText, missionIcon, missionDone, claimable, trackMissions, rankOf, rankInfo, CHEST, RANK_COINS } from './meta.js';

const VERSION = '1.4.0';
const REVIVE_COST = 30;
const ENDLESS_AFTER = 3;
const CHALLENGE_AFTER = 6;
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
  slow: svg('M12 2a10 10 0 100 20 10 10 0 000-20zm1 5v4.600l3.200 3.200-1.400 1.400L11 12.400V7z'),
  shield: svg('M12 2l8 3v6c0 5-3.400 9.300-8 11-4.600-1.700-8-6-8-11V5z'),
  magnet: svg('M4 3h5v9a3 3 0 006 0V3h5v9a8 8 0 01-16 0zm1.500 1.500v2h2v-2zm11 0v2h2v-2z'),
  ticket: svg('M3 6h18v4a2 2 0 000 4v4H3v-4a2 2 0 000-4z'),
  trophy: svg('M7 3h10v2h3v3a4 4 0 01-4 4h-.300A5 5 0 0113 14.900V18h3v3H8v-3h3v-3.100A5 5 0 018.300 12H8a4 4 0 01-4-4V5h3zM6 7v1a2 2 0 001 1.700V7zm11 0v2.700A2 2 0 0018 8V7z'),
  spin: svg('M12 2a10 10 0 100 20 10 10 0 000-20zm0 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z'),
  wind: svg('M3 8h11a3 3 0 10-3-3h2a1 1 0 111 1H3zm0 4h15a3 3 0 11-3 3h2a1 1 0 101-1H3zm0 4h8v2H3z'),
  calendar: svg('M6 2h2v2h8V2h2v2h2a1 1 0 011 1v15a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1h2zM5 10v9h14v-9z'),
};

// Round chef-rank badge.
const badge = (n, cls = '') => `<span class="rank-badge ${cls}"><svg viewBox="-12 -12 24 24"><circle r="11.500"/><circle r="9.300"/></svg><b>${n}</b></span>`;
const wavy = (p, cls = '') => `<div class="wavy ${cls}" style="--p:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%"><div><i></i></div><b></b></div>`;
const starSvg = (on) => ICON.star.replace('<svg', `<svg class="${on ? 'on' : ''}"`);

let screen = 'home';
let modalKind = null;
let run = null;          // { type: 'level' | 'endless', n, c: totals already banked, lost, streakBefore }
let thumbs = {};
let resetArmed = false;
let tab = 'rolls';
let dynamic = null;      // Material You colours handed over by Android 12+
let spinning = false;
let wheelRot = 0;

// ---------- helpers ----------
const unlockedPieces = () => PIECES.filter((p) => (p.unlock && p.unlock <= save.unlockedLevel) || save.owned.includes(p.id));
const poolFor = (n) => PIECES.filter((p) => (p.unlock && p.unlock <= n) || save.owned.includes(p.id));
const coinHtml = (n) => `<span class="ico coin"></span><span>${n}</span>`;
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
const worldOf = (n) => Math.min(WORLDS.length - 1, Math.floor((n - 1) / PER_WORLD));
const currentWorld = () => worldOf(save.unlockedLevel);
const endlessOpen = () => save.unlockedLevel > ENDLESS_AFTER;
const challengeOpen = () => save.unlockedLevel > CHALLENGE_AFTER;
const today = () => dayKey(new Date());
const challengeDone = () => save.challenge.day === today() && save.challenge.done;
const freeSpin = () => save.wheel.day !== today();
const spinsLeft = () => (freeSpin() ? 1 : 0) + save.tickets;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const boardDef = () => BOARDS.find((b) => b.id === save.board) || BOARDS[0];
const trailDef = () => TRAILS.find((t) => t.id === save.trail) || TRAILS[0];
const applyStyle = () => game.setStyle(boardDef(), trailDef());
const ownsStyle = (kind, d) => !d.price || save.styles.includes(`${kind}:${d.id}`);

// ---------- achievements ----------
function achValues() {
  return {
    pieces: save.stats.pieces, perfects: save.stats.perfects, combo: save.stats.bestCombo, stars: totalStars(), best: save.best,
    worlds: WORLDS.filter((_, w) => save.stars[(w + 1) * PER_WORLD]).length, rolls: unlockedPieces().length,
    spins: save.stats.spins, challenges: save.stats.challenges, rank: rankOf(save.xp),
  };
}
const achReady = (v = achValues()) => ACHIEVEMENTS.filter((a) => !save.ach[a.id] && v[a.key] >= a.goal);
const achTold = new Set();
// Announces achievements the first time they become claimable.
function announceAchievements() {
  for (const a of achReady()) {
    if (achTold.has(a.id)) continue;
    achTold.add(a.id);
    snack(`Achievement unlocked · ${a.name}`);
    audio.sfx('achieve');
  }
}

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
  const waiting = claimable() + achReady().length;
  const items = [['home', 'Home', ICON.home, dailyState().claimed ? '' : '<i class="badge"></i>'], ['map', 'Journey', ICON.map, ''], ['collection', 'Collection', ICON.rolls, ''], ['missions', 'Missions', ICON.target, waiting ? `<i class="badge num">${waiting}</i>` : '']];
  el.nav.innerHTML = items.map(([id, label, icon, extra]) => `<button class="nav-item ${screen === id ? 'on' : ''}" data-act="${id}"><span class="nav-ind">${icon}${extra}</span><span>${label}</span></button>`).join('');
}

function renderHome() {
  const endless = endlessOpen();
  const daily = dailyState();
  const rk = rankInfo(save.xp);
  const lvl = Math.min(LEVEL_COUNT, save.unlockedLevel);
  const finished = (save.stars[LEVEL_COUNT] || 0) > 0;
  const chOpen = challengeOpen(), chDone = challengeDone(), spins = spinsLeft();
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
      <div class="group mini">
        <button class="btn tonal" data-act="challenge" ${chOpen ? '' : 'disabled'}>${ICON.calendar}<span>Challenge<small>${!chOpen ? `Beat level ${CHALLENGE_AFTER}` : chDone ? 'Done today' : `${TWISTS[challengeConfig(today(), save.unlockedLevel).twist].name} · +${CHALLENGE_REWARD}`}</small></span>${chOpen && !chDone ? '<i class="dot"></i>' : ''}</button>
        <button class="btn tertiary" data-act="wheel">${ICON.spin}<span>Lucky spin<small>${freeSpin() ? 'Free spin!' : save.tickets ? plural(save.tickets, 'ticket') : 'Back tomorrow'}</small></span>${spins ? '<i class="dot"></i>' : ''}</button>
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
  } else if (tab === 'style') {
    const card = (kind, d, sw) => {
      const on = save[kind] === d.id;
      const foot = on ? `<div class="tag ok">${ICON.check}Applied</div>`
        : ownsStyle(kind, d) ? `<button class="btn tonal" data-act="style" data-kind="${kind}" data-id="${d.id}">Apply</button>`
          : `<button class="btn tertiary" data-act="style" data-kind="${kind}" data-id="${d.id}" ${save.coins >= d.price ? '' : 'disabled'}>${coinHtml(d.price)}</button>`;
      return `<div class="tcard ${on ? 'on' : ''}">${sw}<b>${d.name}</b><span>${d.desc}</span>${foot}</div>`;
    };
    body = '<h3>Serving boards</h3>' + BOARDS.map((b) => card('board', b, `<div class="swatch board"><i style="background:${b.top};border-color:${b.tray}${b.glow ? `;box-shadow:0 0 12px ${b.glow}` : ''}"></i></div>`)).join('')
      + '<h3>Drop trails</h3>' + TRAILS.map((t) => card('trail', t, `<div class="swatch trail" style="background:#3a2a5a">${[0, 1, 2, 3, 4].map((i) => `<i style="background:${t.colors[i % t.colors.length]}"></i>`).join('')}</div>`)).join('');
  } else if (tab === 'boosts') {
    body = BOOSTS.map((b) => `<div class="tcard"><div class="swatch boostico">${ICON[b.id]}</div><b>${b.name}</b><span>${b.desc}</span>
      <div class="tag ok">Owned ×${save.boosts[b.id] || 0}</div>
      <button class="btn tertiary" data-act="bbuy" data-id="${b.id}" ${save.coins >= b.price ? '' : 'disabled'}>${coinHtml(b.price)}</button></div>`).join('');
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
  const tabBtn = (id, label, count) => `<button class="tab ${tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${label}${count ? `<small>${count}</small>` : ''}</button>`;
  el.collection.innerHTML = `
    <div class="appbar">
      <h1>Collection</h1>
      <div class="chip">${coinHtml(save.coins)}</div>
    </div>
    <div class="tabs four">${tabBtn('rolls', 'Rolls', `${unlockedPieces().length}/${PIECES.length}`)}${tabBtn('themes', 'Themes', `${THEMES.filter((t) => totalStars() >= t.need).length}/${THEMES.length}`)}${tabBtn('style', 'Style', '')}${tabBtn('boosts', 'Boosts', '')}</div>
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
  const av = achValues();
  const order = (a) => (save.ach[a.id] ? 2 : av[a.key] >= a.goal ? 0 : 1);
  const achs = [...ACHIEVEMENTS].sort((a, b) => order(a) - order(b)).map((a) => {
    const got = !!save.ach[a.id], done = av[a.key] >= a.goal;
    const prize = `${coinHtml(a.coins)}${a.ticket ? `<span class="ticket-chip">+${a.ticket}${ICON.ticket}</span>` : ''}`;
    const act = got ? `<div class="tag ok">${ICON.check}Done</div>` : done ? `<button class="btn filled" data-act="aclaim" data-id="${a.id}">${prize}</button>` : `<div class="tag">${prize}</div>`;
    return `<div class="mission ach ${done ? 'done' : ''} ${got ? 'claimed' : ''}"><div class="m-ico">${ICON.trophy}</div><div class="m-body"><b>${a.name}</b>${wavy(Math.min(1, av[a.key] / a.goal))}<small>${a.desc} · ${Math.min(av[a.key], a.goal)} / ${a.goal}</small></div>${act}</div>`;
  }).join('');
  el.missions.innerHTML = `
    <div class="appbar">
      <h1>Missions</h1>
      <div class="chip">${coinHtml(save.coins)}</div>
    </div>
    <div class="scroll">
      <div class="rank-card">${badge(rk.rank, 'big')}<div><small>CHEF RANK ${rk.rank}</small><b>${rk.title}</b>${wavy(rk.frac)}<small>${rk.top ? 'Top rank reached' : `${rk.cur} / ${rk.need} XP · next rank +${RANK_COINS} coins`}</small></div></div>
      <h3>Daily missions<span>New in ${left}</span></h3>
      ${rows}${bonus}
      <h3>Achievements<span>${ACHIEVEMENTS.filter((a) => save.ach[a.id]).length} / ${ACHIEVEMENTS.length}</span></h3>
      ${achs}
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
  $('hud-title').textContent = endless ? 'Endless' : cfg.title || `Level ${cfg.n}`;
  const tw = $('hud-twist');
  tw.classList.toggle('hidden', !cfg.twist);
  if (cfg.twist) tw.innerHTML = `${ICON[cfg.twist === 'wind' ? 'wind' : cfg.twist === 'gold' ? 'star' : cfg.twist === 'turbo' ? 'bolt' : 'target']}<span>${TWISTS[cfg.twist].name}</span>`;
  const active = { slow: S.slowT > 0, shield: S.shield, magnet: S.magnet > 0 };
  $('hud-boosts').innerHTML = S.mode === 'play' ? BOOSTS.map((b) => `<button class="boost ${active[b.id] ? 'on' : ''}" data-act="boost" data-id="${b.id}" aria-label="${b.name}" ${active[b.id] || !save.boosts[b.id] ? 'disabled' : ''}>${ICON[b.id]}<b>${b.id === 'magnet' && S.magnet > 0 ? S.magnet : save.boosts[b.id] || 0}</b></button>`).join('') : '';
  document.body.classList.toggle('slowmo', S.slowT > 0 && S.mode === 'play');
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

function startChallenge() {
  if (!challengeOpen()) return;
  const cfg = challengeConfig(today(), save.unlockedLevel);
  cfg.pool = unlockedPieces();
  newRun('challenge', 0);
  begin(cfg, `Stack ${cfg.target} rolls!`);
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
  if (cfg.twist) setTimeout(() => { if (run && screen === 'game') floatText(`${TWISTS[cfg.twist].name}: ${TWISTS[cfg.twist].desc}`, window.innerWidth / 2, window.innerHeight * 0.44, 'twist'); }, 900);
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
  save.stats.bestCombo = Math.max(save.stats.bestCombo, r.bestCombo);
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
  setTimeout(announceAchievements, 1200);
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

function onChallengeWin(r) {
  const first = !challengeDone();
  if (first) {
    save.coins += CHALLENGE_REWARD;
    save.tickets += 1;
    save.stats.challenges += 1;
    save.challenge = { day: today(), done: true };
  }
  const s = settle(r, { win: true, xp: 30 });
  document.body.classList.remove('fever', 'slowmo');
  openModal('win', `
    <h2>Challenge complete!</h2>
    <div class="stats"><div>${r.score}<small>SCORE</small></div><div>${r.perfects}<small>PERFECTS</small></div><div>×${r.bestCombo}<small>BEST COMBO</small></div></div>
    <div class="reward">+${r.coins + (first ? CHALLENGE_REWARD : 0)} <span class="ico coin"></span></div>
    ${first ? `<div class="note up">${ICON.ticket}<span>Daily reward · +${CHALLENGE_REWARD} coins and a spin ticket</span></div>` : '<p class="fine">Today\'s reward is already collected. A new challenge arrives tomorrow.</p>'}
    ${progressRows(s)}
    <div class="col">
      <button class="btn filled" data-act="wheel">Lucky spin</button>
      <div class="group"><button class="btn tonal" data-act="retry">Replay</button><button class="btn tonal" data-act="home">Home</button></div>
    </div>`);
  setTimeout(() => audio.sfx('unlock'), 600);
}

function onWin(r) {
  if (run.type === 'challenge') { onChallengeWin(r); return; }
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
  // first clear of a world's boss level: a bonus and a spin ticket
  const w = worldOf(n);
  const worldNew = n % PER_WORLD === 0 && !save.worldsDone.includes(w);
  if (worldNew) { save.worldsDone.push(w); save.coins += WORLD_REWARD; save.tickets += 1; }
  const s = settle(r, { win: true, stars, xp: 15 + 5 * stars });
  document.body.classList.remove('fever', 'slowmo');
  const fresh = save.unlockedLevel > before ? PIECES.filter((p) => p.unlock === save.unlockedLevel) : [];
  const endlessNew = before <= ENDLESS_AFTER && save.unlockedLevel > ENDLESS_AFTER;
  const starsNow = totalStars();
  const themes = THEMES.filter((t) => t.need > starsBefore && t.need <= starsNow);
  const last = n >= LEVEL_COUNT;
  openModal('win', `
    <h2>${last ? 'Sushi Master!' : `Level ${n} clear!`}</h2>
    <div class="stars-row">${[1, 2, 3].map((i) => starSvg(i <= stars)).join('')}</div>
    <div class="stats"><div>${r.score}<small>SCORE</small></div><div>${r.perfects}<small>PERFECTS</small></div><div>×${r.bestCombo}<small>BEST COMBO</small></div></div>
    <div class="reward">+${r.coins + bonus + (worldNew ? WORLD_REWARD : 0)} <span class="ico coin"></span>${streakBonus ? `<span class="chip streak small">${ICON.flame}<span>Streak +${streakBonus}</span></span>` : ''}</div>
    ${worldNew ? `<div class="note up">${ICON.ticket}<span>${WORLDS[w].name} complete · +${WORLD_REWARD} coins and a spin ticket</span></div>` : ''}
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
  if (run.type === 'level' && !run.lost) { run.streakBefore = save.streak; save.streak = 0; }
  run.lost = true;
  if (endless && r.placed > save.best) { save.best = r.placed; run.best = true; }
  const s = settle(r);
  document.body.classList.remove('fever', 'slowmo');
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
      <div class="group"><button class="btn filled" data-act="retry">Try again</button><button class="btn tonal" data-act="${run.type === 'level' ? 'map' : 'home'}">${run.type === 'level' ? 'Journey' : 'Home'}</button></div>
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

function prizeHtml(seg) {
  if (seg.type === 'coins') return `<span class="ico coin"></span>${seg.n}`;
  return `${ICON[seg.id]}<small>+1</small>`;
}

function wheelModal(won) {
  const free = freeSpin();
  const segs = WHEEL.map((sg, i) => `<span style="transform:rotate(${i * 45 + 22.5}deg)"><b>${prizeHtml(sg)}</b></span>`).join('');
  const label = spinning ? 'Spinning…' : free ? 'Free spin' : save.tickets ? `Spin · ${plural(save.tickets, 'ticket')}` : 'No spins left';
  openModal('wheel', `<h2>Lucky wheel</h2>
    <div class="wheel-wrap"><div class="wheel-pin"></div><div class="wheel" id="wheel" style="transform:rotate(${wheelRot}deg)">${segs}</div><div class="wheel-hub"></div></div>
    ${won ? `<div class="reward prize">${won.type === 'coins' ? `+${won.n} <span class="ico coin"></span>` : `${ICON[won.id]} +1 ${BOOSTS.find((b) => b.id === won.id).name}`}</div>` : ''}
    <div class="col">
      <button class="btn filled" data-act="spin" ${spinning || !spinsLeft() ? 'disabled' : ''}>${label}</button>
      <button class="btn text" data-act="close">Close</button>
    </div>
    <p class="fine">One free spin every day. Win tickets from world bosses, daily challenges and achievements.</p>`);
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
  challenge() { endRun(); startChallenge(); },
  missions() { if (run) return; show('missions'); },
  play() { startLevel(Math.min(LEVEL_COUNT, save.unlockedLevel)); },
  endless() { if (endlessOpen()) startEndless(); },
  level(t) { const n = +t.dataset.n; if (n >= 1 && n <= save.unlockedLevel) startLevel(n); },
  next() { const n = run ? run.n : save.unlockedLevel - 1; endRun(); startLevel(Math.min(LEVEL_COUNT, n + 1)); },
  retry() {
    if (!run) return;
    const { type, n } = run;
    endRun();
    if (type === 'endless') startEndless(); else if (type === 'challenge') startChallenge(); else startLevel(n);
  },
  pause,
  resume() { closeModal(); game.setPaused(false); },
  quit() { if (run && run.type !== 'level') ACTIONS.home(); else ACTIONS.map(); },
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
  close() { closeModal(); if (screen === 'home') { renderHome(); renderNav(); } },
  boost(t) {
    const id = t.dataset.id;
    if (!run || !(save.boosts[id] > 0) || !game.useBoost(id)) return;
    save.boosts[id] -= 1;
    persist();
    hud(game.state());
  },
  wheel() {
    if (run) { endRun(); closeModal(); toIdle(); show('home'); }
    wheelModal();
  },
  spin() {
    if (spinning || !spinsLeft()) return;
    if (freeSpin()) save.wheel.day = today(); else save.tickets -= 1;
    const i = pickSegment();
    const seg = WHEEL[i];
    // the prize is banked straight away, so closing the app mid-spin loses nothing
    if (seg.type === 'coins') save.coins += seg.n; else save.boosts[seg.id] = (save.boosts[seg.id] || 0) + 1;
    save.stats.spins += 1;
    persist();
    spinning = true;
    const w = $('wheel');
    const target = 360 * 6 - (i * 45 + 22.5) + (Math.random() - 0.5) * 30;
    w.classList.add('go');
    w.style.transform = `rotate(${target}deg)`;
    for (let k = 0, at = 0; at < 3100; k++, at += 40 + k * k * 1.6) setTimeout(() => { if (modalKind === 'wheel') audio.sfx('tick'); }, at);
    for (const b of el.card.querySelectorAll('button')) b.disabled = b.dataset.act === 'spin';
    setTimeout(() => {
      spinning = false;
      wheelRot = ((target % 360) + 360) % 360;
      audio.sfx('prize');
      haptic([30, 40, 60]);
      if (modalKind === 'wheel') wheelModal(seg);
      else snack(seg.type === 'coins' ? `Lucky wheel · +${seg.n} coins` : `Lucky wheel · +1 ${BOOSTS.find((b) => b.id === seg.id).name}`);
      announceAchievements();
      if (screen === 'home') renderHome();
      renderNav();
    }, 3550);
  },
  aclaim(t) {
    const a = ACHIEVEMENTS.find((x) => x.id === t.dataset.id);
    if (!a || save.ach[a.id] || achValues()[a.key] < a.goal) return;
    save.ach[a.id] = 1;
    save.coins += a.coins;
    save.tickets += a.ticket;
    persist();
    reward(a.coins, 'achieve');
    renderMissions();
    renderNav();
  },
  bbuy(t) {
    const b = BOOSTS.find((x) => x.id === t.dataset.id);
    if (!b || save.coins < b.price) return;
    save.coins -= b.price;
    save.boosts[b.id] = (save.boosts[b.id] || 0) + 1;
    persist();
    audio.sfx('buy');
    haptic(40);
    renderCollection();
  },
  style(t) {
    const kind = t.dataset.kind === 'trail' ? 'trail' : 'board';
    const d = (kind === 'trail' ? TRAILS : BOARDS).find((x) => x.id === t.dataset.id);
    if (!d) return;
    if (!ownsStyle(kind, d)) {
      if (save.coins < d.price) return;
      save.coins -= d.price;
      save.styles.push(`${kind}:${d.id}`);
    }
    save[kind] = d.id;
    persist();
    applyStyle();
    audio.sfx('buy');
    haptic(30);
    renderCollection();
  },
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
    applyStyle();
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
  tab(t) { tab = ['themes', 'style', 'boosts'].includes(t.dataset.tab) ? t.dataset.tab : 'rolls'; renderCollection(); },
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
applyStyle();
setWorld(currentWorld());
for (const a of achReady()) achTold.add(a.id);
game.startIdle(unlockedPieces());
show('home');
if (save.tutorialDone && !dailyState().claimed) dailyModal();

window.__sushi = { game, save, startLevel, startEndless, startChallenge, thumbs, version: VERSION };
