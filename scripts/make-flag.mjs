// Draws the D.A.D flag (a dinosaur skull in dad gear over crossed tongs and spatula) and writes public/assets/flag/dad-flag.webp.
// To use other art, replace the .webp: 3:2.3, the pole is on the left, transparent where the cloth is torn.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './chromium.mjs';

const W = 1200, H = 920;
const anton = readFileSync('public/assets/ui/fonts/Anton-Regular.woff2').toString('base64');
const INK = '#160b08', CREAM = '#f6e3bd', GOLD = '#ffc53d', FIRE = '#f0621b', RED = '#b3200f';
const cx = 560, cy = 390;
const rays = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2, b = a + Math.PI / 16;
  return `M${cx} ${cy}L${cx + Math.cos(a) * 1500} ${cy + Math.sin(a) * 1500}L${cx + Math.cos(b) * 1500} ${cy + Math.sin(b) * 1500}Z`;
}).join('');
// torn right edge: two long tails with bites out of them
const cloth = 'M0 0 L1090 0 L1200 34 L1150 96 L1192 150 L1128 214 L1168 268 L1096 330 L1040 452 L1104 560 L1160 622 L1118 690 L1196 748 L1140 812 L1180 880 L1086 920 L0 920 Z';
const teeth = (x0, x1, y, h, n, dir) => Array.from({ length: n }, (_, i) => {
  const w = (x1 - x0) / n, x = x0 + i * w, l = h * (i % 2 ? 0.72 : 1);
  return `M${x + 2} ${y} L${x + w / 2} ${y + dir * l} L${x + w - 2} ${y} Z`;
}).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="sun" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="700"><stop offset="0" stop-color="${GOLD}"/><stop offset=".42" stop-color="${FIRE}"/><stop offset="1" stop-color="${RED}"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".46" stop-color="${GOLD}"/><stop offset=".56" stop-color="#e0560f"/><stop offset="1" stop-color="#ffa234"/></linearGradient>
    <clipPath id="cloth"><path d="${cloth}"/></clipPath>
  </defs>
  <g clip-path="url(#cloth)">
    <rect width="${W}" height="${H}" fill="url(#sun)"/>
    <path d="${rays}" fill="${RED}" opacity=".5"/>
    <rect y="664" width="${W}" height="256" fill="${INK}"/>
    <rect y="650" width="${W}" height="14" fill="${GOLD}"/>
    <rect width="46" height="${H}" fill="${CREAM}"/><rect x="46" width="10" height="${H}" fill="${INK}"/>

    <g stroke="${INK}" stroke-width="16" stroke-linejoin="round" stroke-linecap="round">
      <!-- spatula, bottom left to top right -->
      <g transform="translate(${cx} ${cy + 10}) rotate(48)">
        <rect x="-15" y="-190" width="30" height="520" rx="12" fill="#c9ced6"/>
        <rect x="-26" y="170" width="52" height="190" rx="22" fill="#7a2c14"/>
        <path d="M-78 -400 H78 L64 -200 Q0 -160 -64 -200 Z" fill="#dfe3ea"/>
        <path d="M-36 -366 V-236 M0 -366 V-226 M36 -366 V-236" fill="none" stroke-width="18"/>
      </g>
      <!-- barbecue tongs, bottom right to top left -->
      <g transform="translate(${cx} ${cy + 10}) rotate(-48)">
        <path d="M-10 330 L-58 -210 Q-74 -330 -30 -396 L2 -360 Q-26 -310 -16 -220 L14 300 Z" fill="#dfe3ea"/>
        <path d="M10 330 L58 -210 Q74 -330 30 -396 L-2 -360 Q26 -310 16 -220 L-14 300 Z" fill="#c9ced6"/>
        <rect x="-32" y="150" width="64" height="200" rx="26" fill="#c22a16"/>
      </g>

      <!-- skull in profile, looking left -->
      <path d="M300 470 L318 548 Q420 610 560 600 Q690 596 756 520 L786 430 L700 440 Q600 500 470 494 Z" fill="${CREAM}"/>
      <path d="M262 402 Q250 330 330 296 L452 244 Q520 186 636 188 Q768 196 812 292 Q836 360 808 436 L770 498 Q742 520 716 486 L676 448 Q560 480 430 476 Q300 480 262 402 Z" fill="${CREAM}"/>
      <path d="${teeth(300, 660, 466, 62, 9, 1)}" fill="#fff" stroke-width="9"/>
      <path d="${teeth(334, 640, 560, 46, 8, -1)}" fill="#fff" stroke-width="9"/>
    </g>
    <path d="M548 262 Q620 236 652 292 Q654 352 596 358 Q540 348 548 262 Z" fill="${INK}"/>
    <circle cx="604" cy="308" r="17" fill="${GOLD}"/>
    <path d="M448 316 Q502 298 512 350 Q492 396 452 382 Q430 350 448 316 Z M700 300 Q758 300 756 372 Q738 418 704 398 Q684 346 700 300 Z M312 338 Q342 318 352 344 Q344 366 318 364 Z" fill="${INK}"/>
    <path d="M536 252 L660 270" stroke="${INK}" stroke-width="26" stroke-linecap="round"/>
    <!-- moustache -->
    <path d="M262 402 Q300 372 352 392 Q420 372 474 424 Q520 462 566 436 Q548 512 456 506 Q392 500 356 452 Q318 500 250 482 Q206 466 204 424 Q230 440 262 402 Z" fill="#3a1a0c" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M300 424 Q330 410 350 424 M386 420 Q430 430 468 468 M250 446 Q276 452 306 438" fill="none" stroke="#7a4320" stroke-width="9" stroke-linecap="round"/>
    <!-- cap -->
    <g stroke="${INK}" stroke-width="16" stroke-linejoin="round">
      <path d="M470 232 Q486 92 640 82 Q800 88 826 268 Q650 196 470 232 Z" fill="#24406e"/>
      <path d="M486 226 Q392 206 300 254 Q290 274 316 280 Q410 252 512 254 Z" fill="#1a2f54"/>
      <circle cx="652" cy="82" r="15" fill="#1a2f54"/>
    </g>
    <path d="M648 98 Q640 150 646 208" fill="none" stroke="#1a2f54" stroke-width="10"/>
    <text x="566" y="196" font-family="Anton" font-size="86" fill="${GOLD}" text-anchor="middle" transform="rotate(-6 566 196)">#1</text>

    <text x="575" y="884" font-family="Anton" font-size="236" letter-spacing="22" fill="url(#gold)" text-anchor="middle">D.A.D</text>
    <g fill="${INK}"><circle cx="24" cy="70" r="13"/><circle cx="24" cy="850" r="13"/></g>
    <!-- wear: scorch, scratches, two bullet holes -->
    <path d="M1090 0 L900 0 Q1010 120 990 300 Q1080 420 1000 620 Q1060 800 930 920 L1200 920 L1200 0 Z" fill="${INK}" opacity=".28"/>
  </g>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:Anton;src:url(data:font/woff2;base64,${anton})}body{margin:0;font-family:Anton}</style>D.A.D${svg}`);
await page.evaluate(() => document.fonts.load('80px Anton'));
const b64 = await page.evaluate(async ({ W, H, anton }) => {
  const el = document.querySelector('svg');
  el.insertAdjacentHTML('afterbegin', `<style>@font-face{font-family:Anton;src:url(data:font/woff2;base64,${anton})}</style>`);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(el))}`;
  await img.decode();
  await new Promise((ok) => setTimeout(ok, 300)); // the font inside the picture needs a moment
  const c = document.createElement('canvas'); c.width = W * 0.64; c.height = H * 0.64;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-out'; // bullet holes
  for (const [x, y, r] of [[250, 150, 13], [905, 560, 16], [958, 210, 11]]) { g.beginPath(); g.arc(x * 0.64, y * 0.64, r * 0.64, 0, 7); g.fill(); }
  return c.toDataURL('image/webp', 0.92).split(',')[1];
}, { W, H, anton });
await browser.close();
mkdirSync('public/assets/flag', { recursive: true });
const file = Buffer.from(b64, 'base64');
writeFileSync('public/assets/flag/dad-flag.webp', file);
console.log('dad-flag.webp', Math.round(file.length / 1024), 'KB');
