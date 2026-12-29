// Frame rate and draw calls on the night maps: node scripts/maps-perf.mjs
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

const server = await createServer({ server: { port: 5196, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const [map, at] of [['trout-lake', '45.5,-46'], ['kitsilano', '-36,44'], ['downtown', '-12,34'], ['chinatown', '-3,33']]) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const t0 = Date.now();
  await page.goto(`http://localhost:5196/?dinos=0&map=${map}&at=${at}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__three && window.__dad && !document.querySelector('.loading'), null, { timeout: 180000 });
  const loadSeconds = +((Date.now() - t0) / 1000).toFixed(1);
  await page.waitForTimeout(6000);
  const r = await page.evaluate(async () => {
    const info = window.__three.gl.info;
    const frame = () => new Promise(requestAnimationFrame);
    info.autoReset = false;
    await frame();
    info.reset();
    await frame();
    const calls = info.render.calls, triangles = info.render.triangles;
    let frames = 0;
    const t = performance.now();
    while (performance.now() - t < 3000) { await frame(); frames++; }
    const gl = window.__three.gl.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { fps: Math.round(frames / ((performance.now() - t) / 1000)), calls, triangles, gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) };
  });
  console.log(map, JSON.stringify({ loadSeconds, ...r }));
  await page.close();
}
await browser.close();
await server.close();

