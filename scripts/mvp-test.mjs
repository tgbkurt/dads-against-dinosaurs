// Test of the MVP core: locked camera, WASD and arrow keys, sliding past obstacles, touch.
// Usage: npm run test:mvp   (starts and stops its own development server)
import { chromium } from './chromium.mjs';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`);
};
const W = 480, H = 300;

async function open(at, touch = false, more = '') {
  const context = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(`${base}?fx=low&at=${at}${more}`);
  await page.waitForFunction(() => window.__three && window.__dad?.game.time > 0.2 && !document.querySelector('.loading'), null, { timeout: 180000 });
  return page;
}
const read = (page) => page.evaluate(() => {
  const c = window.__three.camera;
  const e = c.matrixWorld.elements;
  const { position: p, heading } = window.__dad.game.player;
  return {
    t: window.__dad.game.time, x: p.x, y: p.y, z: p.z, heading,
    cam: [c.position.x, c.position.y, c.position.z],
    pitch: Math.asin(e[9]) * 180 / Math.PI, yaw: Math.atan2(e[8], e[10]) * 180 / Math.PI,
    fov: c.fov, zoom: c.zoom, perspective: c.isPerspectiveCamera === true, cut: window.__dad.shared.uCut.value,
  };
});
// Waits on game time, not wall time, so that a slow machine gives the same result.
const wait = async (page, seconds) => {
  const t = await page.evaluate(() => window.__dad.game.time);
  await page.waitForFunction((end) => window.__dad.game.time > end, t + seconds, { timeout: 60000 });
};
const lockedLike = (a, b) => ['pitch', 'yaw', 'fov', 'zoom'].every((k) => Math.abs(a[k] - b[k]) < 0.01) && Math.abs(a.cam[1] - b.cam[1]) < 1e-3;

const tests = {
  async camera() {
    const page = await open('0,0');
    const s = await read(page);
    check('camera is perspective', s.perspective);
    check('pitch 50, yaw 45', Math.abs(s.pitch - 50) < 0.01 && Math.abs(s.yaw - 45) < 0.01, `${s.pitch.toFixed(2)} / ${s.yaw.toFixed(2)}`);
    check('FOV between 35 and 40', s.fov >= 35 && s.fov <= 40, String(s.fov));
    await page.mouse.move(W / 2 + 80, H / 2);
    await page.mouse.wheel(0, 900);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(W / 2 - 120, H / 2 + 60, { steps: 4 });
    await page.mouse.up({ button: 'right' });
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(W / 2 + 60, H / 2 - 60, { steps: 4 });
    await page.mouse.up({ button: 'middle' });
    await wait(page, 0.4);
    const r = await read(page);
    check('wheel, right and middle button do not move the camera', lockedLike(s, r) && Math.hypot(r.cam[0] - s.cam[0], r.cam[2] - s.cam[2]) < 0.01);
    check('no console errors', page.errors.length === 0, page.errors[0] || '');
  },

  async keys() {
    const page = await open('0,0');
    const s = await read(page);
    await page.mouse.move(W - 40, H / 2);
    await page.mouse.down();
    await wait(page, 0.4);
    const idle = await read(page);
    await page.mouse.up();
    check('the mouse does not move him', Math.hypot(idle.x - s.x, idle.z - s.z) < 0.02);
    // on screen: right = (+x, -z), up = (-x, -z)
    const onScreen = (a, b) => ({ right: (b.x - a.x - (b.z - a.z)) * Math.SQRT1_2, up: (-(b.x - a.x) - (b.z - a.z)) * Math.SQRT1_2 });
    for (const [name, keys, right, up] of [['W', ['w'], 0, 1], ['S', ['s'], 0, -1], ['D', ['d'], 1, 0], ['A', ['a'], -1, 0],
      ['arrow up', ['ArrowUp'], 0, 1], ['arrow left', ['ArrowLeft'], -1, 0], ['W+D', ['w', 'd'], 0.7, 0.7], ['A then D pressed', ['a', 'd'], 1, 0]]) {
      const a = await read(page);
      for (const k of keys) await page.keyboard.down(k);
      await wait(page, 0.35);
      const b = await read(page), m = onScreen(a, b), len = Math.hypot(m.right, m.up);
      for (const k of keys) await page.keyboard.up(k);
      await wait(page, 0.25);
      check(`${name} moves ${right}, ${up} on screen`, len > 1.4 && Math.abs(m.right / len - right) < 0.12 && Math.abs(m.up / len - up) < 0.12, `${(m.right / len).toFixed(2)}, ${(m.up / len).toFixed(2)}`);
    }
    await page.keyboard.down('w');
    await wait(page, 0.4);
    const t0 = await read(page);
    await wait(page, 0.5);
    const t1 = await read(page);
    const speed = Math.hypot(t1.x - t0.x, t1.z - t0.z) / (t1.t - t0.t);
    check('full speed', Math.abs(speed - 6.6) < 0.3, `${speed.toFixed(2)} m/s`);
    check('camera angle and height stay fixed while walking', lockedLike(s, t1));
    await page.keyboard.up('w');
    await wait(page, 0.2);
    const stop = await read(page);
    await wait(page, 1.6);
    const still = await read(page);
    check('stops on release', Math.hypot(still.x - stop.x, still.z - stop.z) < 0.03);
    const off = [still.cam[0] - still.x - (s.cam[0] - s.x), still.cam[2] - still.z - (s.cam[2] - s.z)];
    check('camera catches up with the character', Math.hypot(...off) < 0.1, `off by ${Math.hypot(...off).toFixed(3)} m`);
    await page.keyboard.down('w');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await wait(page, 0.3);
    const b0 = await read(page);
    await wait(page, 0.4);
    const b1 = await read(page);
    await page.keyboard.up('w');
    check('losing the window releases the keys', Math.hypot(b1.x - b0.x, b1.z - b0.z) < 0.02);
  },

  // Walks head-on into posts, crates and car corners on a real map: he must get past every one of them.
  async around() {
    const page = await open('0,0', false, '&map=downtown&dinos=0');
    const spots = await page.evaluate(() => {
      const list = window.__dad.colliders.slice(1), up = [-Math.SQRT1_2, -Math.SQRT1_2];
      const solid = (x, z, skip) => list.some((c) => c !== skip && (c.r !== undefined ? Math.hypot(x - c.x, z - c.z) < c.r + 0.6 : Math.abs(x - c.x) < c.hx + 0.6 && Math.abs(z - c.z) < c.hz + 0.6));
      return list.filter((c) => (c.r ?? Math.min(c.hx, c.hz)) < 0.9 && (c.r ?? Math.max(c.hx, c.hz)) < 1.3 && c.y + c.hy > 0.5)
        .map((c) => ({ x: c.x, z: c.z, clear: ![-4, -3.5, -3, -2.5, -2, -1.5, -1, 0, 1, 1.5, 2, 2.5, 3, 3.5].some((d) => [-1.8, -0.9, 0, 0.9, 1.8].some((o) => solid(c.x + up[0] * d - up[1] * o, c.z + up[1] * d + up[0] * o, c))) }))
        .filter((c) => c.clear).slice(0, 6);
    });
    check('found obstacles to walk into', spots.length >= 3, `${spots.length}`);
    await page.close();
    for (const c of spots.slice(0, 5)) {
      const p = await open(`${c.x + 2.6},${c.z + 2.6}`, false, '&map=downtown&dinos=0'); // 3.7 m below it on screen, straight in line
      await p.keyboard.down('w');
      await wait(p, 1.5);
      const e = await read(p), past = (c.x - e.x + (c.z - e.z)) * Math.SQRT1_2;
      check('gets around an obstacle hit head-on', past > 1.5, `${past.toFixed(1)} m past`);
      await p.close();
    }
  },

  async wall() {
    const page = await open('-14,-6.5'); // in front of the northern building; up-right leads into the wall
    await page.keyboard.down('w');
    let inside = 0;
    for (let i = 0; i < 4; i++) {
      await wait(page, 0.5);
      const p = await read(page);
      inside += await page.evaluate(([x, z]) => window.__dad.colliders.filter((c) => c.hy > 2 && c.hx > 3
        && Math.abs(x - c.x) < c.hx + 0.3 && Math.abs(z - c.z) < c.hz + 0.3 && c.hx < 50 && c.hz < 50).length, [p.x, p.z]);
    }
    const e = await read(page);
    check('cannot enter the building', inside === 0 && e.z > -20, `x ${e.x.toFixed(2)} z ${e.z.toFixed(2)}`);
    check('slides along the wall', e.x < -15.5, `x ${e.x.toFixed(2)}`);
  },

  async cutaway() {
    const page = await open('-14,-39'); // back street with a building on the low camera side
    await wait(page, 0.8);
    const s = await read(page);
    check('cutaway opens when a building hides him', s.cut > 0.9, s.cut.toFixed(2));
  },

  async curb() {
    const page = await open('3.5,20');
    await page.keyboard.down('d');
    await page.keyboard.down('s');
    await wait(page, 0.8);
    const s = await read(page);
    check('steps onto the kerb', s.x > 5.5 && s.y > 0.1 && s.y < 0.2, `x ${s.x.toFixed(2)} y ${s.y.toFixed(3)}`);
  },

  async touch() {
    const page = await open('0,0', true);
    const s = await read(page);
    const cdp = await page.context().newCDPSession(page);
    const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await send('touchStart', 60, 240);
    await send('touchMove', 60, 200);
    await wait(page, 0.8);
    const e = await read(page);
    check('touch joystick: dragging up walks up', e.x < s.x - 1 && e.z < s.z - 1);
    check('joystick is visible', await page.locator('.stick').isVisible());
    await send('touchEnd');
  },
};

const only = process.argv.slice(2);
const names = Object.keys(tests).filter((n) => !only.length || only.includes(n));
try {
  for (let i = 0; i < names.length; i += 3) { // three at a time: parallel without choking the machine
    await Promise.all(names.slice(i, i + 3).map((n) => tests[n]().catch((e) => check(n, false, e.message))));
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(`${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
