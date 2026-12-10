// End-to-end test of the bundled game in headless Chromium.
// Also captures the Play Store screenshots, app icons and feature graphic.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright is taken from the machine (global install or NODE_PATH) rather than added as a dependency.
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'android/app/src/main/assets/www');
const shots = join(root, 'store/screenshots');
const extra = join(root, 'store/extra');
const res = join(root, 'android/app/src/main/res');
mkdirSync(shots, { recursive: true });
mkdirSync(extra, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = createServer((req, rsp) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (path === '/favicon.ico') { rsp.writeHead(204); return rsp.end(); }
  if (path === '/__blank.html') {
    rsp.writeHead(200, { 'content-type': 'text/html' });
    return rsp.end('<!doctype html><link rel="stylesheet" href="style.css"><body style="background:none"></body>');
  }
  const file = join(www, path === '/' ? 'index.html' : path);
  if (!file.startsWith(www) || !existsSync(file)) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  rsp.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== '' ? `  [${info}]` : ''}`); };
const problems = [];

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

function watch(page) {
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`); });
}

// Drops the sliding piece at an offset (in world units) from the tower top and waits for the outcome.
const drop = (page, dx) => page.evaluate(async (dx) => {
  const g = window.__sushi.game, S = g.state();
  const until = (fn) => new Promise((ok, bad) => {
    const t0 = performance.now();
    const f = () => (fn() ? ok() : performance.now() - t0 > 30000 ? bad(new Error('timeout')) : requestAnimationFrame(f));
    f();
  });
  const n0 = S.placed + S.livesLost;
  await until(() => S.cur && !S.cur.dropping && S.cur.pop >= 1);
  g.debugAlign(dx);
  await until(() => S.placed + S.livesLost > n0);
  return { placed: S.placed, lives: S.lives, mode: S.mode, combo: S.combo, score: S.score, coins: S.coins };
}, dx);
const state = (page) => page.evaluate(() => { const S = window.__sushi.game.state(); return { mode: S.mode, placed: S.placed, lives: S.lives, paused: S.paused, target: S.cfg && S.cfg.target, pool: S.cfg && S.cfg.pool.map((p) => p.id) }; });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sushi-stack-save-v1') || 'null'));
const modal = (page) => page.waitForSelector('#modal:not(.hidden)', { timeout: 240000 });
const visible = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden'); }, sel);

// ICONS_ONLY=1 skips the test and only regenerates the launcher icons and feature graphic.
const ICONS_ONLY = !!process.env.ICONS_ONLY;
if (!ICONS_ONLY) {
// ---------------- Phase A: functional run ----------------
const ctxA = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1, hasTouch: true });
const page = await ctxA.newPage();
watch(page);
await page.goto(`${base}/index.html`);
await page.waitForFunction(() => window.__sushi && document.fonts.status === 'loaded');
await page.evaluate(() => window.__sushi.game.setQuality(2));   // pin: software GL would trip the adaptive step-down

const boot = await page.evaluate(() => ({
  thumbs: Object.values(window.__sushi.thumbs).filter((t) => t.startsWith('data:image/png') && t.length > 2000).length,
  webgl: !!document.getElementById('c').getContext,
  mode: window.__sushi.game.state().mode,
  idle: window.__sushi.game.state().stack.length,
}));
check('boots to home with idle 3D tower', boot.mode === 'idle' && boot.idle >= 4 && await visible(page, '#home'), `idle pieces ${boot.idle}`);
check('renders a thumbnail for all 30 rolls', boot.thumbs === 30, boot.thumbs);
check('navigation bar with 4 destinations, home selected', (await page.$$eval('#nav .nav-item', (n) => n.map((x) => x.dataset.act + (x.classList.contains('on') ? '*' : '')).join())) === 'home*,map,collection,missions');
check('endless is locked for a new player', await page.$eval('#home [data-act=endless]', (b) => b.disabled));
check('back on home is not consumed (app exits)', (await page.evaluate(() => window.onAndroidBack())) === false);

await page.click('#nav [data-act=map]');
const nodes = await page.$$eval('#map .node', (n) => ({ total: n.length, locked: n.filter((x) => x.classList.contains('locked')).length }));
check('map shows 60 levels, 59 locked', nodes.total === 60 && nodes.locked === 59, JSON.stringify(nodes));

await page.click('#map .node[data-n="1"]', { force: true });
let st = await state(page);
check('level 1 starts with tutorial hint', st.mode === 'play' && st.target === 8 && await visible(page, '#hud') && await visible(page, '#tap-hint'), JSON.stringify(st));
check('level 1 pool is the two starter rolls', st.pool.join() === 'tekka,sake', st.pool.join());

// a real pointer tap on the canvas while the piece is over the board
await page.evaluate(() => new Promise((ok) => {
  const S = window.__sushi.game.state();
  const f = () => {
    if (S.cur && !S.cur.dropping && S.cur.pop >= 1 && Math.abs(S.cur.off) < 0.5) {
      document.getElementById('c').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      ok();
    } else requestAnimationFrame(f);
  };
  f();
}));
await page.waitForFunction(() => window.__sushi.game.state().placed === 1, null, { timeout: 30000 });
check('real tap drops and lands the piece; hint hides', !(await visible(page, '#tap-hint')));

let r;
for (let i = 0; i < 4; i++) r = await drop(page, 0.05);
check('perfect drops build a combo', r.placed === 5 && r.combo >= 4 && r.score > 100 && r.coins >= 4, JSON.stringify(r));
const axes = await page.evaluate(() => window.__sushi.game.state().stack.map((p) => p.axis).join(''));
check('rolls slide in from alternating sides (criss-cross stack)', axes === 'xzxzx', axes);
check('fever meter fills with the combo', (await page.$$eval('#hud-fever i.on', (n) => n.length)) >= 4);
r = await drop(page, 0.25);
check('off-centre drop holds but breaks the combo', r.placed === 6 && r.combo === 0, JSON.stringify(r));
r = await drop(page, 3.2);
check('a miss costs a life, not a piece', r.placed === 6 && r.lives === 2 && r.mode === 'play', JSON.stringify(r));

check('back pauses the game', (await page.evaluate(() => window.onAndroidBack())) === true && (await state(page)).paused && await visible(page, '#modal'));
await page.click('#modal [data-act=resume]');
check('resume continues', !(await state(page)).paused && !(await visible(page, '#modal')));

r = await drop(page, 0);
r = await drop(page, 0);
check('level target reached triggers win', r.placed === 8 && r.mode === 'win', JSON.stringify(r));
await modal(page);
let sv = await saved(page);
check('win saves 2 stars (one life lost), unlocks level 2, pays coins', sv.stars['1'] === 2 && sv.unlockedLevel === 2 && sv.coins >= 30 && sv.tutorialDone, JSON.stringify({ s: sv.stars, u: sv.unlockedLevel, c: sv.coins }));
check('win screen announces the new roll', (await page.$$eval('#modal .unlock', (u) => u.map((x) => x.textContent).join('|'))).includes('Kappa Maki'));

let unlockText;
for (const lvl of [2, 3]) {
  await page.click('#modal [data-act=next]');
  st = await state(page);
  for (let i = 0; i < st.target; i++) r = await drop(page, 0);
  await modal(page);
  sv = await saved(page);
  check(`level ${lvl} flawless run earns 3 stars`, sv.stars[String(lvl)] === 3 && sv.unlockedLevel === lvl + 1, JSON.stringify(sv.stars));
  unlockText = await page.$$eval('#modal .unlock', (u) => u.map((x) => x.textContent).join('|'));
  if (lvl === 2) check('5 stars unlock the Matcha theme; win streak pays a bonus', unlockText.includes('Matcha') && sv.streak === 2 && (await page.$('#modal .chip.streak')) !== null, `${unlockText} streak ${sv.streak}`);
}
check('level 3 unlocks Tuna Nigiri and Endless mode', unlockText.includes('Tuna Nigiri') && unlockText.includes('Endless'), unlockText);

await page.click('#modal [data-act=next]');
for (let i = 0; i < 3; i++) r = await drop(page, -3.2);
check('three misses end the run', r.lives === 0 && r.mode === 'over', JSON.stringify(r));
await modal(page);
const coinsBefore = (await saved(page)).coins;
check('lose screen offers a paid continue', await page.$eval('#modal [data-act=revive]', (b) => !b.disabled), `coins ${coinsBefore}`);
await page.click('#modal [data-act=revive]');
st = await state(page);
sv = await saved(page);
check('continue costs 30 coins and restores 2 lives', st.mode === 'play' && st.lives === 2 && sv.coins === coinsBefore - 30, JSON.stringify({ st, c: sv.coins }));
for (let i = 0; i < 2; i++) r = await drop(page, 3.2);
await modal(page);
check('continue is offered only once per run', (await page.$('#modal [data-act=revive]')) === null);
await page.click('#modal [data-act=map]');
const cur = await page.$$eval('#map .node', (n) => ({ current: n.filter((x) => x.classList.contains('current')).map((x) => x.dataset.n).join(), done: n.filter((x) => x.classList.contains('done')).length }));
check('map marks 3 levels done and level 4 current', cur.current === '4' && cur.done === 3, JSON.stringify(cur));

await page.click('#nav [data-act=home]');
check('endless unlocked on home', await page.$eval('#home [data-act=endless]', (b) => !b.disabled));
await page.click('#home [data-act=endless]');
for (let i = 0; i < 6; i++) r = await drop(page, i % 2 ? 0.22 : -0.2);
check('endless stacks without a target', r.placed === 6 && r.mode === 'play', JSON.stringify(r));
for (let i = 0; i < 3; i++) r = await drop(page, 3.4);
await modal(page);
sv = await saved(page);
check('endless records best height', sv.best === 6 && (await page.$eval('#modal h2', (h) => h.textContent)) === 'New best!', sv.best);
await page.click('#modal [data-act=home]');

await page.click('#nav [data-act=missions]');
const ms = await page.evaluate(() => {
  const m = window.__sushi.save.missions;
  return { rows: document.querySelectorAll('#missions .mission:not(.ach)').length, active: m.list.filter((x) => x.progress > 0).length, xp: window.__sushi.save.xp, rank: document.querySelector('#missions .rank-badge b').textContent, streak: window.__sushi.save.streak };
});
check('missions: 3 daily missions track play, XP raises the chef rank, a loss resets the streak', ms.rows === 3 && ms.active >= 2 && ms.xp > 100 && +ms.rank >= 2 && ms.streak === 0, JSON.stringify(ms));
const m0 = await page.evaluate(() => { const m = window.__sushi.save.missions.list[0]; m.progress = m.n; return m.reward; });
await page.click('#nav [data-act=missions]');
const badge = await page.$eval('#nav [data-act=missions]', (b) => !!b.querySelector('.badge.num'));
const c1 = await page.evaluate(() => window.__sushi.save.coins);
await page.click('#missions [data-act=mclaim][data-i="0"]');
sv = await saved(page);
check('a finished mission shows a badge and pays its reward once', badge && m0 === 30 && sv.coins === c1 + 30 && sv.missions.list[0].claimed && (await page.$('#missions [data-act=mclaim][data-i="0"]')) === null, JSON.stringify({ badge, m0, c1, c: sv.coins }));
await page.click('#nav [data-act=home]');

await page.click('#home [data-act=daily]');
const c0 = (await saved(page)).coins;
await page.click('#modal [data-act=claim]');
sv = await saved(page);
check('daily gift pays day-1 reward and starts a streak', sv.coins === c0 + 20 && sv.daily.streak === 1, JSON.stringify(sv.daily));
await page.click('#home [data-act=daily]');
check('daily gift cannot be claimed twice', await page.$eval('#modal [data-act=claim]', (b) => b.disabled));
await page.click('#modal [data-act=close]');

await page.click('#home [data-act=settings]');
await page.click('#modal [data-key=music]');
check('settings toggle persists', (await saved(page)).settings.music === false);
await page.click('#modal [data-key=music]');
await page.click('#modal [data-act=close]');

await page.evaluate(() => { window.__sushi.save.coins = 200; });
await page.click('#nav [data-act=collection]');
const cards = await page.$$eval('#collection .card', (c) => c.length);
await page.click('#collection [data-id=unagi]');
sv = await saved(page);
check('shop: 30 cards, buying Unagi spends 150 coins', cards === 30 && sv.owned.join() === 'unagi' && sv.coins === 50, JSON.stringify({ cards, owned: sv.owned, coins: sv.coins }));
await page.click('#collection [data-tab=themes]');
const th0 = await page.evaluate(() => ({ cards: document.querySelectorAll('#collection .tcard').length, sakura: !!document.querySelector('#collection [data-act=theme][data-id=sakura]') }));
await page.click('#collection [data-act=theme][data-id=matcha]');
const th1 = await page.evaluate(() => ({ theme: window.__sushi.save.theme, primary: getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(), on: document.querySelector('#collection .tcard.on b').textContent }));
check('themes: 5 themes, Matcha applies its colours, Sakura stays locked at 8 stars', th0.cards === 5 && !th0.sakura && th1.theme === 'matcha' && th1.primary === '#3c6a32' && th1.on === 'Matcha', JSON.stringify({ th0, th1 }));
check('back from collection returns home', (await page.evaluate(() => window.onAndroidBack())) === true && await visible(page, '#home'));

await page.click('#home [data-act=play]', { force: true });
const pl = await page.evaluate(() => { const S = window.__sushi.game.state(); return { mode: S.mode, n: S.cfg.n, nav: !document.getElementById('nav').classList.contains('hidden') }; });
check('Play starts the current level and hides the navigation bar', pl.mode === 'play' && pl.n === 4 && !pl.nav, JSON.stringify(pl));
await page.evaluate(() => window.onAndroidBack());
await page.click('#modal [data-act=quit]');
check('quit returns to the journey map', await visible(page, '#map') && await visible(page, '#nav'));

await page.reload();
await page.waitForFunction(() => window.__sushi);
await page.evaluate(() => window.__sushi.game.setQuality(2));   // pin: software GL would trip the adaptive step-down
const re = await page.evaluate(() => ({ u: window.__sushi.save.unlockedLevel, c: window.__sushi.save.coins, o: window.__sushi.save.owned.join(), t: window.__sushi.save.theme, p: getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(), modal: !document.getElementById('modal').classList.contains('hidden') }));
check('progress and theme survive a restart', re.u === 4 && re.c === 50 && re.o === 'unagi' && re.t === 'matcha' && re.p === '#3c6a32' && !re.modal, JSON.stringify(re));
const dyn = await page.evaluate(() => {
  const c = { dark: true };
  for (const k of ['primary', 'on-primary', 'primary-container', 'on-primary-container', 'secondary-container', 'on-secondary-container', 'tertiary', 'tertiary-container', 'on-tertiary-container', 'surface', 'surface-container', 'surface-container-high', 'surface-container-highest', 'on-surface', 'on-surface-variant', 'outline', 'outline-variant']) c[k] = '#123456';
  window.onAndroidTheme(c);
  document.querySelector('#nav [data-act=collection]').click();
  document.querySelector('#collection [data-tab=themes]').click();
  const offered = !!document.querySelector('#collection [data-act=theme][data-id=dynamic]');
  document.querySelector('#collection [data-act=theme][data-id=dynamic]').click();
  return { offered, theme: window.__sushi.save.theme, primary: getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(), dark: document.documentElement.classList.contains('dark') };
});
check('Material You palette from Android becomes a selectable theme', dyn.offered && dyn.theme === 'dynamic' && dyn.primary === '#123456' && dyn.dark, JSON.stringify(dyn));

// ---------------- 1.4: worlds, twists, boosters, challenge, wheel, achievements, styles ----------------
{
const px = await ctxA.newPage();
watch(px);
await px.goto(`${base}/__blank.html`);
await px.evaluate(() => {
  const n = new Date(), today = `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`;
  localStorage.setItem('sushi-stack-save-v1', JSON.stringify({
    coins: 1000, stars: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 3])), unlockedLevel: 13, tutorialDone: true,
    daily: { last: today, streak: 1 }, stats: { pieces: 120, perfects: 10, bestCombo: 3, spins: 0, challenges: 0 }, tickets: 1,
  }));
});
await px.goto(`${base}/index.html`);
await px.waitForFunction(() => window.__sushi && document.fonts.status === 'loaded');
await px.evaluate(() => window.__sushi.game.setQuality(2));
const sx = () => px.evaluate(() => JSON.parse(JSON.stringify(window.__sushi.save)));
const gx = () => px.evaluate(() => { const S = window.__sushi.game.state(); return { mode: S.mode, lives: S.lives, livesLost: S.livesLost, placed: S.placed, combo: S.combo, shield: S.shield, magnet: S.magnet, slow: S.slowT > 0, twist: S.cfg && S.cfg.twist, title: S.cfg && S.cfg.title, target: S.cfg && S.cfg.target, wind: S.cur ? S.cur.wind : null }; });

check('rank badge is a circle', await px.evaluate(() => !!document.querySelector('#home .rank-badge circle') && !document.querySelector('#home .rank-badge path')));
await px.click('#nav [data-act=map]');
const mp = await px.evaluate(() => ({ nodes: document.querySelectorAll('#map .node').length, worlds: [...document.querySelectorAll('#map .world-tag')].map((e) => e.textContent) }));
check('journey: 60 levels across 10 worlds, ending in Ember Volcano and Sky Palace', mp.nodes === 60 && mp.worlds.length === 10 && mp.worlds.includes('Ember Volcano') && mp.worlds.includes('Sky Palace'), JSON.stringify(mp.worlds));

await px.click('#map .node[data-n="9"]', { force: true });
const tw = await gx();
check('level 9 carries the No guide twist and shows it in the HUD', tw.twist === 'blind' && (await px.textContent('#hud-twist')).includes('No guide'), JSON.stringify(tw));
check('three boosters offered in the HUD', (await px.$$eval('#hud-boosts .boost', (n) => n.length)) === 3);
await px.click('.boost[data-id=shield]');
const b1 = await gx();
await px.evaluate(() => window.__sushi.game.debugAlign(3));
await px.waitForFunction(() => !window.__sushi.game.state().shield && window.__sushi.game.state().cur && !window.__sushi.game.state().cur.dropping, null, { timeout: 30000 });
const b2 = await gx();
check('shield booster forgives a miss', b1.shield && !b2.shield && b2.lives === 3 && b2.livesLost === 0 && (await sx()).boosts.shield === 0, JSON.stringify(b2));
await px.click('.boost[data-id=magnet]');
const m1 = await drop(px, 0.4);
const m2 = await gx();
check('magnet booster snaps an off-centre landing to PERFECT', m1.combo === 1 && m2.magnet === 2 && (await sx()).boosts.magnet === 0, JSON.stringify(m2));
await px.click('.boost[data-id=slow]');
const s1 = await gx();
check('slow-mo booster activates and tints the screen', s1.slow && await px.evaluate(() => document.body.classList.contains('slowmo')) && (await sx()).boosts.slow === 0);
check('used boosters are disabled', await px.evaluate(() => [...document.querySelectorAll('#hud-boosts .boost')].every((b) => b.disabled)));
await px.evaluate(() => window.onAndroidBack());
await px.click('#modal [data-act=quit]');

await px.evaluate(() => { window.__sushi.save.unlockedLevel = 28; window.__sushi.startLevel(27); });
const wd = await gx();
check('level 27 is windy: the sliding roll carries a gust', wd.twist === 'wind' && Math.abs(wd.wind) > 0.5, JSON.stringify(wd));
await px.evaluate(() => { window.onAndroidBack(); });
await px.click('#modal [data-act=quit]');
await px.evaluate(() => { window.__sushi.save.unlockedLevel = 13; });

await px.click('#nav [data-act=home]');
const c0 = await sx();
await px.click('#home [data-act=challenge]');
const ch = await gx();
check('daily challenge starts a 20-roll run with a twist', ch.title === 'Daily challenge' && ch.target === 20 && ['wind', 'turbo', 'blind', 'gold'].includes(ch.twist), JSON.stringify(ch));
let cr;
do { cr = await drop(px, 0); } while (cr.mode === 'play');
await modal(px);
const c1 = await sx();
check('challenge win pays 100 coins and a spin ticket, once a day', cr.mode === 'win' && c1.challenge.done && c1.coins >= c0.coins + 100 && c1.tickets === c0.tickets + 1 && c1.stats.challenges === 1 && (await px.textContent('#modal h2')) === 'Challenge complete!', JSON.stringify({ coins: [c0.coins, c1.coins], tickets: c1.tickets }));

await px.click('#modal [data-act=wheel]');
check('lucky wheel opens with a free spin', (await px.textContent('#modal [data-act=spin]')) === 'Free spin' && (await px.$$eval('#wheel > span', (n) => n.length)) === 8);
await px.click('#modal [data-act=spin]');
await px.waitForSelector('#modal .prize', { timeout: 60000 });
const w1 = await sx();
const gain = (a, b) => (b.coins - a.coins) + 1000 * ['slow', 'shield', 'magnet'].reduce((t, k) => t + b.boosts[k] - a.boosts[k], 0);
check('free spin banks a prize and keeps the tickets', w1.stats.spins === 1 && w1.tickets === c1.tickets && gain(c1, w1) > 0, JSON.stringify({ gain: gain(c1, w1) }));
await px.click('#modal [data-act=spin]');
await px.waitForFunction(() => window.__sushi.save.stats.spins === 2 && document.querySelector('#modal .prize') && !document.querySelector('#wheel.go'), null, { timeout: 60000 });
await px.click('#modal [data-act=spin]');
await px.waitForFunction(() => window.__sushi.save.stats.spins === 3 && document.querySelector('#modal [data-act=spin]').disabled && document.querySelector('#modal [data-act=spin]').textContent === 'No spins left', null, { timeout: 60000 });
const w3 = await sx();
check('ticket spins use up the tickets, then the wheel locks', w3.tickets === 0 && w3.stats.spins === 3, JSON.stringify({ tickets: w3.tickets }));
await px.click('#modal [data-act=close]');

await px.click('#nav [data-act=missions]');
const a0 = await sx();
await px.click('#missions [data-act=aclaim][data-id=stack1]');
const a1 = await sx();
check('achievement First tower pays out once', a1.ach.stack1 === 1 && a1.coins === a0.coins + 40 && (await px.$$eval('#missions [data-act=aclaim][data-id=stack1]', (n) => n.length)) === 0 && (await px.$$eval('#missions .ach', (n) => n.length)) === 19);

await px.click('#nav [data-act=collection]');
await px.click('#collection [data-tab=style]');
await px.click('#collection [data-act=style][data-kind=board][data-id=bamboo]');
await px.click('#collection [data-act=style][data-kind=trail][data-id=hearts]');
const st = await sx();
check('style shop: buying a board and a trail applies them', st.board === 'bamboo' && st.trail === 'hearts' && st.coins === a1.coins - 350 && st.styles.length === 2, JSON.stringify({ board: st.board, trail: st.trail }));
await px.click('#collection [data-act=style][data-kind=board][data-id=classic]');
check('owned styles switch for free', (await sx()).board === 'classic' && (await sx()).coins === st.coins);
await px.click('#collection [data-tab=boosts]');
await px.click('#collection [data-act=bbuy][data-id=shield]');
const bb = await sx();
check('booster shop: buying a Shield costs 80 coins', bb.boosts.shield === st.boosts.shield + 1 && bb.coins === st.coins - 80);
await px.reload();
await px.waitForFunction(() => window.__sushi);
const rr = await sx();
check('1.4 progress survives a restart', rr.board === 'classic' && rr.trail === 'hearts' && rr.ach.stack1 === 1 && rr.stats.spins === 3 && rr.challenge.done && rr.boosts.shield === bb.boosts.shield);
}
await ctxA.close();

// ---------------- Phase B: store screenshots at 1080x1920 ----------------
const ctxB = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true });
const pb = await ctxB.newPage();
watch(pb);
const seed = async (data) => {
  await pb.goto(`${base}/__blank.html`);
  await pb.evaluate((d) => {
    const n = new Date();
    const today = `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`;
    d.daily = { last: today, streak: 3 };
    d.missions = { day: today, chest: false, list: [
      { id: 'perfects', n: 10, reward: 30, progress: 10, claimed: false },
      { id: 'combo', n: 6, reward: 50, progress: 4, claimed: false },
      { id: 'pieces', n: 100, reward: 80, progress: 63, claimed: false },
    ] };
    localStorage.setItem('sushi-stack-save-v1', JSON.stringify(d));
  }, data);
  await pb.goto(`${base}/index.html`);
  await pb.waitForFunction(() => window.__sushi && document.fonts.status === 'loaded');
  await pb.evaluate(() => window.__sushi.game.setQuality(2));   // pin: software GL would trip the adaptive step-down
};
const stars = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, i % 4 === 2 ? 2 : 3]));
const snap = (name, dir = shots) => pb.screenshot({ path: join(dir, name) });
// Waits for the next piece to be sliding clear of the tower, then re-shows the in-game "PERFECT" popup for the still.
const actionShot = async (name, label, dir) => {
  await pb.evaluate((label) => new Promise((ok) => {
    const S = window.__sushi.game.state();
    const f = () => {
      if (S.cur && S.cur.pop >= 1 && !S.cur.dropping && Math.abs(S.cur.off) > 1.15) {
        window.__sushi.game.setPaused(true);
        const d = document.createElement('div');
        d.className = 'float perfect';
        d.id = 'shot-float';
        d.style.cssText = `left:${innerWidth / 2}px;top:${innerHeight * 0.4}px;animation:none`;
        d.textContent = label;
        document.getElementById('fx').appendChild(d);
        ok();
      } else requestAnimationFrame(f);
    };
    f();
  }), label);
  await snap(name, dir);
  await pb.evaluate(() => { document.getElementById('shot-float').remove(); window.__sushi.game.setPaused(false); });
};
// Plays a few drops of a level (ending on a perfect streak) and captures an action still.
const levelShot = async (n, offsets, name, dir) => {
  await pb.click(`#map .node[data-n="${n}"]`, { force: true });
  let last;
  for (const dx of offsets) last = await drop(pb, dx);
  await actionShot(name, `PERFECT ×${last.combo}`, dir);
};
const backToMap = async () => { await pb.evaluate(() => window.onAndroidBack()); await pb.click('#modal [data-act=quit]'); };

// day worlds, default Peach theme
await seed({ coins: 1240, stars: stars(19), unlockedLevel: 20, best: 47, owned: ['unagi', 'gold'], tutorialDone: true, xp: 5200, streak: 4 });
await pb.waitForTimeout(1500);
await snap('1-home.png');
await pb.click('#nav [data-act=missions]');
await pb.waitForTimeout(400);
await snap('8-missions.png');
await pb.click('#nav [data-act=collection]');
await pb.waitForTimeout(400);
await snap('6-collection.png');
await pb.click('#nav [data-act=map]');
await pb.waitForTimeout(400);
await snap('4-map.png');
await levelShot(9, [0.2, -0.2, 0, 0, 0, 0, 0], '2-gameplay.png');
let rb;
do { rb = await drop(pb, 0); } while (rb.mode === 'play');
await modal(pb);
await pb.waitForTimeout(1500);
await snap('5-level-clear.png');
check('screenshot run: level 9 cleared with 3 stars', (await pb.$$eval('#modal .stars-row svg.on', (n) => n.length)) === 3 && (await saved(pb)).streak === 5);
await pb.click('#modal [data-act=map]');
await levelShot(14, [0.2, 0, -0.2, 0, 0.2, 0, 0, 0], 'sakura-park.png', extra);
await backToMap();
await levelShot(20, [0, 0.2, -0.2, 0, 0, 0.2, 0, 0, 0, 0], '3-koi-pond.png');
await backToMap();

// night worlds, Midnight theme
await seed({ coins: 2380, stars: stars(45), unlockedLevel: 46, best: 61, owned: ['unagi', 'gold', 'uni', 'rainbow'], tutorialDone: true, xp: 21000, streak: 7, theme: 'midnight' });
await pb.waitForTimeout(1500);
await snap('home-midnight.png', extra);
await pb.click('#nav [data-act=collection]');
await pb.click('#collection [data-tab=themes]');
await pb.waitForTimeout(400);
await snap('themes.png', extra);
await pb.click('#nav [data-act=map]');
await levelShot(27, [0, 0.2, -0.2, 0, 0, 0.2, 0, 0, 0], 'snowy-fuji.png', extra);
await backToMap();
await levelShot(33, [0.1, -0.2, 0, 0.2, 0, 0, -0.2, 0, 0, 0.2, 0, 0, 0, 0, 0], '7-night-market.png');
await backToMap();
await levelShot(39, [0, 0.2, -0.2, 0, 0.2, 0, 0, 0], 'neo-tokyo.png', extra);
await backToMap();
await levelShot(45, [0.2, 0, -0.2, 0, 0, 0.2, 0, 0, 0, 0, 0], 'starlight.png', extra);
await backToMap();

await ctxB.close();
}

// ---------------- Icons + feature graphic ----------------

const ctxC = await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
const pc = await ctxC.newPage();
watch(pc);
await pc.goto(`${base}/index.html`);
await pc.waitForFunction(() => window.__sushi);
await pc.evaluate(() => window.__sushi.game.setQuality(2));   // pin: software GL would trip the adaptive step-down
const hero = await pc.evaluate(() => window.__sushi.game.renderHero(1024, ['futo', 'sake', 'california', 'tamago', 'tekka']));
check('hero render produced', hero.startsWith('data:image/png') && hero.length > 20000, hero.length);
await pc.goto(`${base}/__blank.html`);
const BG = 'linear-gradient(to top, #ff7a59, #ffd08a)';
const compose = async (file, w, h, html) => {
  await pc.setViewportSize({ width: w, height: h });
  await pc.evaluate(([html, hero]) => {
    document.body.style.cssText = 'margin:0;background:none;overflow:hidden';
    document.body.innerHTML = html.replaceAll('HERO', hero);
    return Promise.all([...document.images].map((i) => i.decode()));
  }, [html, hero]);
  await pc.evaluate(() => Promise.all([document.fonts.load('700 100px Fredoka'), document.fonts.load('600 20px Fredoka')]));
  mkdirSync(dirname(file), { recursive: true });
  await pc.screenshot({ path: file, omitBackground: true });
};
// The tower sits near the middle of the hero render; scale sets how much of the icon it fills.
const art = (scale, shadow) => `<img src="HERO" style="position:absolute;left:50%;top:50%;width:${scale}%;transform:translate(-50%,-51%);${shadow ? 'filter:drop-shadow(0 2vw 2vw rgba(90,30,10,.35))' : ''}">`;
// The icon is a round medallion: a gradient disc with the tower inside it.
const disc = (pct, scale) => `<div style="position:absolute;left:50%;top:50%;width:${pct}%;height:${pct}%;transform:translate(-50%,-50%);border-radius:50%;overflow:hidden;background:${BG};box-shadow:inset 0 0 0 ${pct * 0.035}vw rgba(255,255,255,.55)">${art(scale, true)}</div>`;
await compose(join(root, 'store/icon-512.png'), 512, 512, `<div style="position:fixed;inset:0;background:#fff4e6">${disc(90, 112)}</div>`);
// adaptive foreground: the disc stays inside the 66dp safe zone, so every launcher mask shows a full circle
await compose(join(res, 'mipmap-xxxhdpi/ic_launcher_foreground.png'), 432, 432, `<div style="position:fixed;inset:0">${disc(60, 112)}</div>`);
// Android 13+ themed icon: a flat silhouette the launcher tints with the wallpaper colours.
await compose(join(res, 'mipmap-xxxhdpi/ic_launcher_monochrome.png'), 432, 432, `<div style="position:fixed;inset:0;overflow:hidden"><img src="HERO" style="position:absolute;left:50%;top:50%;width:62%;transform:translate(-50%,-51%);filter:brightness(0)"></div>`);
for (const [d, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await compose(join(res, `mipmap-${d}/ic_launcher.png`), px, px, `<div style="position:fixed;inset:0">${disc(100, 112)}</div>`);
  await compose(join(res, `mipmap-${d}/ic_launcher_round.png`), px, px, `<div style="position:fixed;inset:0">${disc(100, 112)}</div>`);
}
await compose(join(root, 'store/feature-1024x500.png'), 1024, 500, `<div style="position:fixed;inset:0;background:${BG};display:flex;align-items:center;justify-content:center;gap:30px;font-family:Fredoka">
  <div class="logo" style="animation:none;margin:0"><span style="font-size:120px">SUSHI</span><span style="font-size:120px">STACK</span><em style="font-size:24px">STACK IT SKY HIGH</em></div>
  <img src="HERO" style="height:480px;filter:drop-shadow(0 14px 14px rgba(90,30,10,.35))"></div>`);

if (!ICONS_ONLY) {
// contact sheet for a quick visual review
const sheet = ['1-home', '2-gameplay', '3-koi-pond', '4-map', '5-level-clear', '6-collection', '7-night-market', '8-missions'].map((n) => join(shots, `${n}.png`))
  .concat(['sakura-park', 'snowy-fuji', 'neo-tokyo', 'starlight', 'themes', 'home-midnight'].map((n) => join(extra, `${n}.png`)));
await pc.setViewportSize({ width: 270 * 7, height: 960 });
await pc.evaluate((imgs) => {
  document.body.innerHTML = imgs.map((s) => `<img src="${s}" style="width:270px;height:480px;float:left">`).join('');
  return Promise.all([...document.images].map((i) => i.decode()));
}, sheet.map((f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`));
if (process.env.SHEET) await pc.screenshot({ path: process.env.SHEET });
}
await ctxC.close();
await browser.close();
server.close();

check('no console errors, page errors or failed requests', problems.length === 0, problems.slice(0, 5).join(' || '));
const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (!ICONS_ONLY) writeFileSync(join(root, 'store/test-report.txt'), results.map((x) => `${x.ok ? 'PASS' : 'FAIL'}  ${x.name}`).join('\n') + `\n\n${results.length - failed.length}/${results.length} checks passed\n`);
process.exit(failed.length ? 1 : 0);
