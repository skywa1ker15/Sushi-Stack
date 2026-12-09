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
const res = join(root, 'android/app/src/main/res');
mkdirSync(shots, { recursive: true });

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
const modal = (page) => page.waitForSelector('#modal:not(.hidden)', { timeout: 30000 });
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

const boot = await page.evaluate(() => ({
  thumbs: Object.values(window.__sushi.thumbs).filter((t) => t.startsWith('data:image/png') && t.length > 2000).length,
  webgl: !!document.getElementById('c').getContext,
  mode: window.__sushi.game.state().mode,
  idle: window.__sushi.game.state().stack.length,
}));
check('boots to home with idle 3D tower', boot.mode === 'idle' && boot.idle >= 5 && await visible(page, '#home'), `idle pieces ${boot.idle}`);
check('renders a thumbnail for all 14 rolls', boot.thumbs === 14, boot.thumbs);
check('endless is locked for a new player', await page.$eval('#home [data-act=endless]', (b) => b.disabled));
check('back on home is not consumed (app exits)', (await page.evaluate(() => window.onAndroidBack())) === false);

await page.click('#home [data-act=map]');
const nodes = await page.$$eval('#map .node', (n) => ({ total: n.length, locked: n.filter((x) => x.classList.contains('locked')).length }));
check('map shows 30 levels, 29 locked', nodes.total === 30 && nodes.locked === 29, JSON.stringify(nodes));

await page.click('#map .node[data-n="1"]', { force: true });
let st = await state(page);
check('level 1 starts with tutorial hint', st.mode === 'play' && st.target === 8 && await visible(page, '#hud') && await visible(page, '#tap-hint'), JSON.stringify(st));
check('level 1 pool is the two starter rolls', st.pool.join() === 'tekka,sake', st.pool.join());

// a real pointer tap on the canvas while the piece is over the board
await page.evaluate(() => new Promise((ok) => {
  const S = window.__sushi.game.state();
  const f = () => {
    if (S.cur && !S.cur.dropping && S.cur.pop >= 1 && Math.abs(S.cur.x) < 0.5) {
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
r = await drop(page, 0.4);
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

for (const lvl of [2, 3]) {
  await page.click('#modal [data-act=next]');
  st = await state(page);
  for (let i = 0; i < st.target; i++) r = await drop(page, 0);
  await modal(page);
  sv = await saved(page);
  check(`level ${lvl} flawless run earns 3 stars`, sv.stars[String(lvl)] === 3 && sv.unlockedLevel === lvl + 1, JSON.stringify(sv.stars));
}
const unlockText = await page.$$eval('#modal .unlock', (u) => u.map((x) => x.textContent).join('|'));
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

await page.click('#map [data-act=home]');
check('endless unlocked on home', await page.$eval('#home [data-act=endless]', (b) => !b.disabled));
await page.click('#home [data-act=endless]');
for (let i = 0; i < 6; i++) r = await drop(page, i % 2 ? 0.3 : -0.25);
check('endless stacks without a target', r.placed === 6 && r.mode === 'play', JSON.stringify(r));
for (let i = 0; i < 3; i++) r = await drop(page, 3.4);
await modal(page);
sv = await saved(page);
check('endless records best height', sv.best === 6 && (await page.$eval('#modal h2', (h) => h.textContent)) === 'New best!', sv.best);
await page.click('#modal [data-act=home]');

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
await page.click('#home [data-act=collection]');
const cards = await page.$$eval('#collection .card', (c) => c.length);
await page.click('#collection [data-id=unagi]');
sv = await saved(page);
check('shop: 14 cards, buying Unagi spends 150 coins', cards === 14 && sv.owned.join() === 'unagi' && sv.coins === 50, JSON.stringify({ cards, owned: sv.owned, coins: sv.coins }));
check('back from collection returns home', (await page.evaluate(() => window.onAndroidBack())) === true && await visible(page, '#home'));

await page.reload();
await page.waitForFunction(() => window.__sushi);
const re = await page.evaluate(() => ({ u: window.__sushi.save.unlockedLevel, c: window.__sushi.save.coins, o: window.__sushi.save.owned.join(), modal: !document.getElementById('modal').classList.contains('hidden') }));
check('progress survives a restart', re.u === 4 && re.c === 50 && re.o === 'unagi' && !re.modal, JSON.stringify(re));
await ctxA.close();

// ---------------- Phase B: store screenshots at 1080x1920 ----------------
const ctxB = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true });
const pb = await ctxB.newPage();
watch(pb);
const seed = async (data) => {
  await pb.goto(`${base}/__blank.html`);
  await pb.evaluate((d) => {
    const n = new Date();
    d.daily = { last: `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`, streak: 3 };
    localStorage.setItem('sushi-stack-save-v1', JSON.stringify(d));
  }, data);
  await pb.goto(`${base}/index.html`);
  await pb.waitForFunction(() => window.__sushi && document.fonts.status === 'loaded');
};
const stars = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, i % 4 === 2 ? 2 : 3]));
const snap = (name) => pb.screenshot({ path: join(shots, name) });
// Waits for the next piece to be sliding clear of the tower, then re-shows the in-game "PERFECT" popup for the still.
const actionShot = async (name, label) => {
  await pb.evaluate((label) => new Promise((ok) => {
    const S = window.__sushi.game.state();
    const f = () => {
      const top = S.stack[S.stack.length - 1];
      if (S.cur && S.cur.pop >= 1 && Math.abs(S.cur.x - top.x) > 1.1) {
        window.__sushi.game.setPaused(true);
        const d = document.createElement('div');
        d.className = 'float perfect';
        d.id = 'shot-float';
        d.style.cssText = `left:${innerWidth / 2}px;top:${innerHeight / 2 + 34}px;animation:none`;
        d.textContent = label;
        document.getElementById('fx').appendChild(d);
        ok();
      } else requestAnimationFrame(f);
    };
    f();
  }), label);
  await snap(name);
  await pb.evaluate(() => { document.getElementById('shot-float').remove(); window.__sushi.game.setPaused(false); });
};

await seed({ coins: 1240, stars: stars(25), unlockedLevel: 26, best: 47, owned: ['unagi', 'gold'], tutorialDone: true });
await pb.waitForTimeout(1500);
await snap('1-home.png');
await pb.click('#home [data-act=map]');
await pb.waitForTimeout(300);
await snap('4-map.png');
// Plays a few drops of a level (the last three perfect) and captures an action still.
const levelShot = async (n, offsets, name) => {
  await pb.click(`#map .node[data-n="${n}"]`, { force: true });
  for (const dx of offsets) await drop(pb, dx);
  await actionShot(name, 'PERFECT ×3');
};
const backToMap = async () => { await pb.evaluate(() => window.onAndroidBack()); await pb.click('#modal [data-act=quit]'); };
await levelShot(21, [0.1, -0.3, 0, 0.25, 0, 0, -0.2, 0, 0, 0.3, 0, 0, 0], '3-night-market.png');
await backToMap();
await levelShot(26, [0, 0.2, -0.25, 0, 0.3, 0, 0, 0], '7-neo-tokyo.png');
await backToMap();
await levelShot(14, [0.2, 0, -0.3, 0, 0.2, 0, 0, 0], '8-sakura-park.png');
await backToMap();
await pb.click('#map [data-act=home]');
await pb.click('#home [data-act=collection]');
await pb.waitForTimeout(300);
await snap('6-collection.png');

await seed({ coins: 310, stars: stars(8), unlockedLevel: 9, best: 18, owned: [], tutorialDone: true });
await pb.click('#home [data-act=map]');
await levelShot(9, [0, 0.3, -0.2, 0, 0, 0], '2-gameplay.png');
let rb;
do { rb = await drop(pb, 0); } while (rb.mode === 'play');
await modal(pb);
await pb.waitForTimeout(1300);
await snap('5-level-clear.png');
check('screenshot run: level 9 cleared with 3 stars', (await saved(pb)).stars['9'] === 3);

await ctxB.close();
}

// ---------------- Icons + feature graphic ----------------

const ctxC = await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
const pc = await ctxC.newPage();
watch(pc);
await pc.goto(`${base}/index.html`);
await pc.waitForFunction(() => window.__sushi);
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
const square = (radius, scale) => `<div style="position:fixed;inset:0;background:${BG};border-radius:${radius};overflow:hidden">${art(scale, true)}</div>`;
await compose(join(root, 'store/icon-512.png'), 512, 512, square('0', 118));
await compose(join(res, 'mipmap-xxxhdpi/ic_launcher_foreground.png'), 432, 432, `<div style="position:fixed;inset:0;overflow:hidden">${art(82, false)}</div>`);
for (const [d, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await compose(join(res, `mipmap-${d}/ic_launcher.png`), px, px, square('22%', 118));
}
await compose(join(root, 'store/feature-1024x500.png'), 1024, 500, `<div style="position:fixed;inset:0;background:${BG};display:flex;align-items:center;justify-content:center;gap:30px;font-family:Fredoka">
  <div class="logo" style="animation:none;margin:0"><span style="font-size:120px">SUSHI</span><span style="font-size:120px">STACK</span><em style="font-size:24px">STACK IT SKY HIGH</em></div>
  <img src="HERO" style="height:480px;filter:drop-shadow(0 14px 14px rgba(90,30,10,.35))"></div>`);

if (!ICONS_ONLY) {
// contact sheet for a quick visual review
const sheet = ['1-home', '2-gameplay', '8-sakura-park', '3-night-market', '7-neo-tokyo', '4-map', '5-level-clear', '6-collection'];
await pc.setViewportSize({ width: 270 * 8, height: 480 });
await pc.evaluate((imgs) => {
  document.body.innerHTML = imgs.map((s) => `<img src="${s}" style="width:270px;height:480px;float:left">`).join('');
  return Promise.all([...document.images].map((i) => i.decode()));
}, sheet.map((s) => `data:image/png;base64,${readFileSync(join(shots, `${s}.png`)).toString('base64')}`));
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
