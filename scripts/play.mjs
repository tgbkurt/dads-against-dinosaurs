// Serves the finished build of the game and opens the browser. PLAY.bat runs this.
// Only Node's own modules, so it starts at once instead of reading thousands of small files.
// Versions live in `play/<time>/`; `play/current.txt` names the current one (scripts/publish.mjs).
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const play = fileURLToPath(new URL('../play/', import.meta.url));
const args = process.argv.slice(2);
const page = args.find((a) => a.startsWith('/')) ?? '/';
const version = existsSync(join(play, 'current.txt')) ? readFileSync(join(play, 'current.txt'), 'utf8').trim() : '';
const root = join(play, version);
if (!version || !existsSync(join(root, 'index.html'))) {
  console.log('No finished version of the game was found in the "play" folder. Run: npm run publish-game');
  process.exit(1);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

// The page reports its state to this window, so a problem can be read here.
const REPORT = `<script>(() => {
  const seen = new Set();
  const send = (m) => { if (!seen.has(m) && seen.size < 12) { seen.add(m); fetch('/__report', { method: 'POST', body: m }).catch(() => {}); } };
  send('Page opened: ' + navigator.userAgent.replace(/^.*(Firefox|Edg|Chrome)/, '$1'));
  addEventListener('error', (e) => send('ERROR ' + (e.message || 'could not load ' + (e.target.src || e.target.href))), true);
  addEventListener('unhandledrejection', (e) => send('ERROR ' + (e.reason?.message || e.reason)));
  const error = console.error; console.error = (...a) => { send('ERROR ' + a.map(String).join(' ').slice(0, 300)); error(...a); };
  const timer = setInterval(() => {
    if (document.querySelector('.dads canvas')) send('Choose-your-dad screen is ready.');
    if (document.querySelector('.stage canvas')) { send('Game is running.'); clearInterval(timer); }
  }, 300);
})()</script>`;

const server = createServer((req, res) => {
  if (req.url === '/__game') return res.end('D.A.D');
  if (req.url === '/__report' && req.method === 'POST') {
    let body = '';
    req.on('data', (d) => { if (body.length < 1000) body += d; });
    req.on('end', () => { console.log(`  ${body.replace(/[^\x20-\x7e]/g, ' ')}`); res.end(); });
    return undefined;
  }
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end(); }
  res.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-cache');
  if (extname(file) === '.html') return res.end(readFileSync(file, 'utf8').replace('<head>', `<head>${REPORT}`));
  res.setHeader('Content-Length', statSync(file).size);
  return createReadStream(file).on('error', () => res.destroy()).pipe(res);
});

const open = (url) => {
  console.log(`\n  ${url}\n\n  If the browser does not open by itself, copy the address above into it.\n`);
  if (!args.includes('--no-open')) spawn(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'rundll32.exe'), ['url.dll,FileProtocolHandler', url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};

// If the port is taken, try the next one.
let port = 5300;
server.on('error', (e) => {
  if ((e.code === 'EADDRINUSE' || e.code === 'EACCES') && port < 5320) server.listen(++port, '127.0.0.1');
  else { console.log(`Could not start: ${e.message}`); process.exit(1); }
});
server.on('listening', () => { console.log(`  Version: ${version}`); open(`http://127.0.0.1:${port}${page}`); });
server.listen(port, '127.0.0.1');
