import * as game from './game.js';
import * as audio from './audio.js';
import { PIECES } from './models.js';
import { save, persist, resetSave } from './save.js';
import { WORLDS, LEVEL_COUNT, PER_WORLD, levelConfig, endlessConfig } from './levels.js';

const VERSION = '1.1.0';
const REVIVE_COST = 30;
const ENDLESS_AFTER = 3;
const DAILY = [20, 30, 40, 50, 60, 80, 150];

const $ = (id) => document.getElementById(id);
const el = { flash: $('flash'), combo: $('hud-combo'), home: $('home'), map: $('map'), collection: $('collection'), hud: $('hud'), modal: $('modal'), card: $('modal-card'), fx: $('fx'), hint: $('tap-hint') };

const ICON = {
  star: '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7-6.3-3.4-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21.3l-1.5-1.3C5 15.1 2 12.3 2 8.6 2 5.7 4.3 3.5 7.1 3.5c1.7 0 3.5.9 4.9 2.6 1.4-1.7 3.2-2.6 4.9-2.6C19.7 3.5 22 5.7 22 8.6c0 3.7-3 6.5-8.5 11.4z"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M17 9V7A5 5 0 007 7v2H5.5A1.5 1.5 0 004 10.500V20a2 2 0 002 2h12a2 2 0 002-2v-9.500A1.5 1.5 0 0018.500 9zm-8-2a3 3 0 016 0v2H9z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M14.7 4.3a1.500 1.500 0 010 2.100L9.100 12l5.600 5.600a1.500 1.500 0 01-2.100 2.100L5.900 13a1.500 1.500 0 010-2.100l6.700-6.700a1.500 1.500 0 012.100 0z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.600 7.600 0 000-2l2-1.600-2-3.400-2.400 1a7.400 7.400 0 00-1.700-1L15 3.500h-4l-.4 2.500a7.400 7.400 0 00-1.700 1l-2.400-1-2 3.400L6.600 11a7.600 7.600 0 000 2l-2 1.600 2 3.400 2.400-1a7.400 7.400 0 001.700 1l.4 2.500h4l.4-2.500a7.400 7.400 0 001.700-1l2.400 1 2-3.400zM13 15.500a3.500 3.500 0 110-7 3.500 3.500 0 010 7z"/></svg>',
};

let screen = 'home';
let modalKind = null;
let run = null;          // { type: 'level' | 'endless', n, paid }
let thumbs = {};
let resetArmed = false;

// ---------- helpers ----------
const unlockedPieces = () => PIECES.filter((p) => (p.unlock && p.unlock <= save.unlockedLevel) || save.owned.includes(p.id));
const poolFor = (n) => PIECES.filter((p) => (p.unlock && p.unlock <= n) || save.owned.includes(p.id));
const coinHtml = (n) => `<span class="ico coin"></span><span>${n}</span>`;
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

function haptic(p) {
  if (save.settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* unsupported */ } }
}

function setWorld(w, progress = 0) {
  const world = WORLDS[w];
  document.documentElement.style.setProperty('--sky', `linear-gradient(to top, ${world.sky.join(', ')})`);
  document.body.style.backgroundPosition = `50% ${100 - progress * 100}%`;
  game.setWorld(w, world.petal);
  audio.setWorld(w);
}

function currentWorld() {
  return Math.min(WORLDS.length - 1, Math.floor((save.unlockedLevel - 1) / PER_WORLD));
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
function show(name) {
  screen = name;
  el.home.classList.toggle('hidden', name !== 'home');
  el.map.classList.toggle('hidden', name !== 'map');
  el.collection.classList.toggle('hidden', name !== 'collection');
  el.hud.classList.toggle('hidden', name !== 'game');
  game.setRender(name === 'home' || name === 'game');
  if (name === 'home') renderHome();
  if (name === 'map') renderMap();
  if (name === 'collection') renderCollection();
}

function goHome() {
  run = null;
  setWorld(currentWorld());
  game.startIdle(unlockedPieces());
  show('home');
}

function renderHome() {
  const endless = save.unlockedLevel > ENDLESS_AFTER;
  const daily = dailyState();
  el.home.innerHTML = `
    <div class="topbar">
      <div class="pill">${coinHtml(save.coins)}</div>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${ICON.gear}</button>
    </div>
    <div class="logo"><span>SUSHI</span><span>STACK</span><em>STACK IT SKY HIGH</em></div>
    <div class="spacer"></div>
    <div class="home-btns">
      <button class="btn primary big" data-act="map">PLAY<small>Level ${save.unlockedLevel} · ${WORLDS[currentWorld()].name}</small></button>
      <div class="row">
        <button class="btn" data-act="endless" ${endless ? '' : 'disabled'}>ENDLESS<small>${endless ? `Best ${save.best}` : `Beat level ${ENDLESS_AFTER}`}</small></button>
        <button class="btn" data-act="collection">ROLLS<small>${unlockedPieces().length}/${PIECES.length}</small></button>
      </div>
      <button class="btn gold" data-act="daily">DAILY GIFT${daily.claimed ? '<small>Come back tomorrow</small>' : '<i class="dot"></i><small>Ready to claim!</small>'}</button>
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
      ${locked ? '' : `<span class="stars">${[1, 2, 3].map((s) => ICON.star.replace('<svg', `<svg class="${s <= stars ? 'on' : ''}"`)).join('')}</span>`}
    </button>`;
  }
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  el.map.innerHTML = `
    <div class="topbar">
      <button class="icon-btn" data-act="home" aria-label="Back">${ICON.back}</button>
      <div class="pill">${ICON.star.replace('<svg', '<svg class="ico" style="color:#ffab1a"')}<span>${totalStars}/${LEVEL_COUNT * 3}</span></div>
      <div class="pill">${coinHtml(save.coins)}</div>
    </div>
    <div id="map-scroll"><div id="map-inner" style="height:${total}px">${html}</div></div>`;
  const sc = $('map-scroll');
  const cur = pos[Math.min(LEVEL_COUNT, save.unlockedLevel) - 1];
  sc.scrollTop = total - cur.y - sc.clientHeight / 2;
}

function renderCollection() {
  const cards = PIECES.map((p) => {
    const owned = save.owned.includes(p.id);
    const open = p.unlock ? p.unlock <= save.unlockedLevel : owned;
    let foot;
    if (open) foot = `<div class="tag ok">Unlocked</div>`;
    else if (p.unlock) foot = `<div class="tag">Reach level ${p.unlock}</div>`;
    else foot = `<button class="btn gold" data-act="buy" data-id="${p.id}" ${save.coins >= p.price ? '' : 'disabled'}>${coinHtml(p.price)}</button>`;
    return `<div class="card ${open || p.price ? '' : 'locked'}"><img src="${thumbs[p.id]}" alt=""><b>${p.name}</b><span>${p.desc}</span>${foot}</div>`;
  }).join('');
  el.collection.innerHTML = `
    <div class="topbar">
      <button class="icon-btn" data-act="home" aria-label="Back">${ICON.back}</button>
      <h2>Sushi Rolls</h2>
      <div class="pill">${coinHtml(save.coins)}</div>
    </div>
    <div class="grid">${cards}</div>`;
}

// ---------- HUD ----------
let lastScore = -1;
function hud(S) {
  const cfg = S.cfg;
  if (!cfg) return;
  const endless = cfg.mode === 'endless';
  $('hud-title').textContent = endless ? 'Endless' : `Level ${cfg.n}`;
  $('hud-barwrap').classList.toggle('hidden', endless);
  $('hud-bar').style.width = endless ? '0' : `${Math.min(100, (S.placed / cfg.target) * 100)}%`;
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
  el.combo.classList.toggle('hidden', S.combo < 2);
  el.combo.classList.toggle('fever', S.combo >= 5);
  el.combo.textContent = S.combo >= 5 ? `FEVER ×${S.combo}` : `COMBO ×${S.combo}`;
  const progress = endless ? Math.min(1, S.placed / 60) : S.placed / cfg.target;
  document.body.style.backgroundPosition = `50% ${100 - progress * 100}%`;
}

// ---------- runs ----------
function startLevel(n) {
  const cfg = levelConfig(n);
  cfg.pool = poolFor(n);
  run = { type: 'level', n, paid: 0 };
  begin(cfg, `Stack ${cfg.target} rolls!`);
}

function startEndless() {
  const cfg = endlessConfig();
  cfg.pool = unlockedPieces();
  cfg.world = currentWorld();
  run = { type: 'endless', n: 0, paid: 0 };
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

function payOut(r) {
  if (!run) return;
  const delta = r.coins - run.paid;
  if (delta > 0) { save.coins += delta; run.paid = r.coins; }
  persist();
}

function onWin(r) {
  const n = run.n;
  const stars = r.livesLost === 0 && r.perfects >= Math.ceil(r.target / 3) ? 3 : r.livesLost <= 1 ? 2 : 1;
  const prev = save.stars[n] || 0;
  const bonus = 10 + stars * 5 + Math.max(0, stars - prev) * 10;
  const before = save.unlockedLevel;
  payOut(r);
  save.coins += bonus;
  save.stars[n] = Math.max(prev, stars);
  save.unlockedLevel = Math.max(before, Math.min(LEVEL_COUNT, n + 1));
  save.tutorialDone = true;
  save.stats.pieces += r.placed;
  save.stats.perfects += r.perfects;
  persist();
  const fresh = save.unlockedLevel > before ? PIECES.filter((p) => p.unlock === save.unlockedLevel) : [];
  const endlessNew = before <= ENDLESS_AFTER && save.unlockedLevel > ENDLESS_AFTER;
  const last = n >= LEVEL_COUNT;
  openModal('win', `
    <h2>${last ? 'Sushi Master!' : `Level ${n} clear!`}</h2>
    <div class="stars-row">${[1, 2, 3].map((s) => ICON.star.replace('<svg', `<svg class="${s <= stars ? 'on' : ''}"`)).join('')}</div>
    <div class="stats"><div>${r.score}<small>SCORE</small></div><div>${r.perfects}<small>PERFECTS</small></div><div>×${r.bestCombo}<small>BEST COMBO</small></div></div>
    <div class="reward">+${r.coins + bonus} <span class="ico coin"></span></div>
    ${stars < 3 ? `<p class="fine">3 stars: lose no lives and land ${Math.ceil(r.target / 3)} perfects</p>` : ''}
    ${fresh.map((p) => `<div class="unlock"><img src="${thumbs[p.id]}" alt=""><div><small>NEW ROLL UNLOCKED</small>${p.name}</div></div>`).join('')}
    ${endlessNew ? '<div class="unlock"><div><small>NEW MODE UNLOCKED</small>Endless tower</div></div>' : ''}
    <div class="col">
      ${last ? '' : `<button class="btn primary" data-act="next">NEXT LEVEL</button>`}
      <div class="row"><button class="btn" data-act="retry">REPLAY</button><button class="btn" data-act="map">MAP</button></div>
    </div>`);
  for (let i = 0; i < stars; i++) setTimeout(() => audio.sfx('star', i), 250 * i + 150);
  if (fresh.length || endlessNew) setTimeout(() => audio.sfx('unlock'), 1000);
}

function onLose(r) {
  payOut(r);
  const endless = run.type === 'endless';
  let head;
  if (endless) {
    const best = r.placed > save.best;
    if (best) save.best = r.placed;
    save.stats.pieces += r.placed;
    save.stats.perfects += r.perfects;
    persist();
    head = `<h2>${best ? 'New best!' : 'Tower toppled!'}</h2>
      <div class="stats"><div>${r.placed}<small>HEIGHT</small></div><div>${save.best}<small>BEST</small></div><div>${r.score}<small>SCORE</small></div></div>`;
  } else {
    head = `<h2>So close!</h2>
      <div class="stats"><div>${r.placed}/${r.target}<small>STACKED</small></div><div>${r.perfects}<small>PERFECTS</small></div><div>${r.score}<small>SCORE</small></div></div>`;
  }
  const canRevive = !r.revived;
  openModal('lose', `${head}
    <div class="reward">+${r.coins} <span class="ico coin"></span></div>
    <div class="col">
      ${canRevive ? `<button class="btn green" data-act="revive" ${save.coins >= REVIVE_COST ? '' : 'disabled'}>CONTINUE<small>2 lives for ${REVIVE_COST} coins · you have ${save.coins}</small></button>` : ''}
      <button class="btn primary" data-act="retry">TRY AGAIN</button>
      <button class="btn" data-act="${endless ? 'home' : 'map'}">${endless ? 'HOME' : 'MAP'}</button>
    </div>`);
}

// ---------- modals ----------
function openModal(kind, html) {
  modalKind = kind;
  if (kind !== 'win' && kind !== 'lose') audio.sfx('open');
  el.card.innerHTML = html;
  el.modal.classList.remove('hidden');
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
      <button class="btn primary" data-act="resume">RESUME</button>
      <button class="btn" data-act="retry">RESTART</button>
      <button class="btn" data-act="quit">QUIT</button>
    </div>`);
}

function settingsModal() {
  const t = (key, label) => `<button class="toggle ${save.settings[key] ? 'on' : ''}" data-act="toggle" data-key="${key}">${label}<i></i></button>`;
  openModal('settings', `<h2>Settings</h2>
    <div class="col">${t('sfx', 'Sound effects')}${t('music', 'Music')}${t('haptics', 'Vibration')}</div>
    <p class="fine">Sushi Stack works fully offline and collects no personal data. Your progress is stored only on this device.</p>
    <div class="col">
      <button class="btn" data-act="reset">${resetArmed ? 'TAP AGAIN TO ERASE' : 'RESET PROGRESS'}</button>
      <button class="btn primary" data-act="close">DONE</button>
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
  openModal('daily', `<h2>Daily Gift</h2>
    <p>Come back every day for bigger rewards.</p>
    <div class="days">${days}</div>
    <div class="col">
      <button class="btn gold" data-act="claim" ${d.claimed ? 'disabled' : ''}>${d.claimed ? 'CLAIMED TODAY' : `CLAIM ${DAILY[d.streak - 1]}`}</button>
      <button class="btn" data-act="close">CLOSE</button>
    </div>`);
}

// ---------- actions ----------
const ACTIONS = {
  home() { if (run) payOut(game.result()); closeModal(); goHome(); },
  map() { if (run) payOut(game.result()); run = null; closeModal(); game.startIdle(unlockedPieces()); show('map'); },
  collection() { show('collection'); },
  endless() { if (save.unlockedLevel > ENDLESS_AFTER) startEndless(); },
  level(t) { const n = +t.dataset.n; if (n >= 1 && n <= save.unlockedLevel) startLevel(n); },
  next() { startLevel(Math.min(LEVEL_COUNT, run.n + 1)); },
  retry() { payOut(game.result()); if (run.type === 'endless') startEndless(); else startLevel(run.n); },
  pause,
  resume() { closeModal(); game.setPaused(false); },
  quit() { if (run && run.type === 'endless') ACTIONS.home(); else ACTIONS.map(); },
  revive() {
    if (save.coins < REVIVE_COST || game.state().revived) return;
    save.coins -= REVIVE_COST;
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
    settingsModal();
  },
  reset() {
    if (!resetArmed) { resetArmed = true; settingsModal(); return; }
    resetSave();
    audio.applySettings();
    closeModal();
    goHome();
  },
  claim() {
    const d = dailyState();
    if (d.claimed) return;
    save.coins += DAILY[d.streak - 1];
    save.daily = { last: d.today, streak: d.streak };
    persist();
    audio.sfx('coin');
    haptic(40);
    floatText(`+${DAILY[d.streak - 1]} coins`, window.innerWidth / 2, window.innerHeight / 2, 'coin big');
    closeModal();
    renderHome();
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
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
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
  if (modalKind === 'win' || modalKind === 'lose') { if (run && run.type === 'endless') ACTIONS.home(); else ACTIONS.map(); return true; }
  if (modalKind) { ACTIONS.close(); return true; }
  if (screen === 'game') { pause(); return true; }
  if (screen === 'map' || screen === 'collection') { goHome(); return true; }
  return false;
};
window.onAppPause = () => { pause(); audio.suspend(); };
window.onAppResume = () => { audio.resume(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAppPause(); else window.onAppResume(); });

// ---------- boot ----------
game.init($('c'), { hud, float: floatText, flash, win: onWin, lose: onLose, haptic });
thumbs = game.makeThumbs(200);
goHome();
if (save.tutorialDone && !dailyState().claimed) dailyModal();

window.__sushi = { game, save, startLevel, startEndless, thumbs, version: VERSION };
