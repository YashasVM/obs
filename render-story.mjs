#!/usr/bin/env node
// Renders a 35-second 1080x1920 30fps Instagram Story MP4 ("going live around 9ish · debugging GTA VI Xbox port")
// with all 3 OBS transitions (GitHub Dot Tsunami, Fluted Glass Sweep, Diagonal Commit Surge) + upbeat music & SFX.
// Pass --stills to quickly export PNG stills of Scene 1, 2, 3 for layout verification.
import { createServer } from 'node:http';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT_MP4 = join(ROOT, 'story-live-9ish.mp4');
const TMP_WEBM = join(process.env.TEMP || ROOT, 'story-live-9ish-raw.webm');
const TMP_WAV = join(process.env.TEMP || ROOT, 'story-live-9ish-sfx.wav');
const STILLS_ONLY = process.argv.includes('--stills');

const ffBin = execFileSync('powershell', [
  '-NoProfile', '-Command',
  '(Get-ChildItem "$env:LOCALAPPDATA\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg*" -Recurse -Filter "ffmpeg.exe" | Select-Object -First 1).FullName'
], { encoding: 'utf8' }).trim();
if (!ffBin) throw new Error('ffmpeg.exe not found');

const pixelB64 = (await readFile(join(ROOT, 'starting-soon/assets/fonts/GeistPixel.woff2'))).toString('base64');
const sansB64  = (await readFile(join(ROOT, 'starting-soon/assets/fonts/Geist.woff2'))).toString('base64');
const monoB64  = (await readFile(join(ROOT, 'starting-soon/assets/fonts/GeistMono.woff2'))).toString('base64');

const HTML = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><style>
@font-face{font-family:"Geist Pixel";src:url("data:font/woff2;base64,${pixelB64}") format("woff2");font-weight:100 900}
@font-face{font-family:Geist;src:url("data:font/woff2;base64,${sansB64}") format("woff2");font-weight:100 900}
@font-face{font-family:"Geist Mono";src:url("data:font/woff2;base64,${monoB64}") format("woff2");font-weight:100 900}
body{margin:0;background:#0b0b0c;overflow:hidden}
canvas{display:block;width:1080px;height:1920px}
</style></head><body><canvas id="cv" width="1080" height="1920"></canvas>
<script>
const W = 1080, H = 1920, DUR = 12.0, TAU = Math.PI * 2;
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d', { alpha: false });

function rng(seed){return()=>{seed|=0;seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const wrap = (v,m)=>((v%m)+m)%m;
const smoothstep = (e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)};

function rrect(c,x,y,w,h,r){
  c.beginPath();
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}

// Pre-render vertical fluted glass ribs pattern (1160x1140)
const ribsCv = document.createElement('canvas');
ribsCv.width = W + 80; ribsCv.height = 1140;
{
  const rc = ribsCv.getContext('2d');
  for (let x = 0; x < ribsCv.width; x += 40) {
    const g = rc.createLinearGradient(x, 0, x + 40, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.36)');
    g.addColorStop(0.18, 'rgba(0,0,0,0.08)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.78, 'rgba(0,0,0,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    rc.fillStyle = g;
    rc.fillRect(x, 0, 40, 1140);
  }
}

// Brand-matched GTA VI emblem (warm sunset orange/cream gradient VI + stacked GRAND THEFT AUTO)
function drawGtaViLogo(c, x, y, w, h) {
  c.save();
  // Subtle warm sunset glow inside the emblem box
  const bg = c.createRadialGradient(x + w * 0.5, y + h * 0.5, 6, x + w * 0.5, y + h * 0.5, w * 0.65);
  bg.addColorStop(0, 'rgba(239,90,0,0.28)');
  bg.addColorStop(0.6, 'rgba(58,26,44,0.22)');
  bg.addColorStop(1, 'rgba(11,11,12,0)');
  c.fillStyle = bg;
  rrect(c, x, y, w, h, 14);
  c.fill();

  c.strokeStyle = 'rgba(242,241,236,0.16)';
  c.lineWidth = 1.5;
  rrect(c, x, y, w, h, 14);
  c.stroke();

  // Giant bold "VI" in yash0.in sunset gradient
  const cx = x + w * 0.5, cy = y + h * 0.53;
  const viGrad = c.createLinearGradient(0, y + 14, 0, y + h - 12);
  viGrad.addColorStop(0, '#fff2df');
  viGrad.addColorStop(0.32, '#ff9a4d');
  viGrad.addColorStop(0.68, '#ef5a00');
  viGrad.addColorStop(1, '#a82c2c');

  c.font = '900 92px Impact, "Arial Black", Geist, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = '#0b0b0c';
  c.lineWidth = 10;
  c.strokeText('VI', cx, cy);
  c.fillStyle = viGrad;
  c.shadowColor = 'rgba(239,90,0,0.55)';
  c.shadowBlur = 18;
  c.fillText('VI', cx, cy);
  c.shadowBlur = 0;

  // Stacked "GRAND THEFT AUTO" band across center of VI (authentic GTA VI silhouette!)
  c.font = '800 13.5px Geist, system-ui, sans-serif';
  c.lineWidth = 5;
  c.strokeStyle = '#0b0b0c';
  c.fillStyle = '#f2f1ec';
  const rows = ['GRAND', 'THEFT', 'AUTO'];
  rows.forEach((word, idx) => {
    const wy = cy - 15 + idx * 14.5;
    c.strokeText(word, cx, wy);
    c.fillText(word, cx, wy);
  });
  c.restore();
}

// Commit graph data (32x7)
const COLS = 32, ROWS = 7, CELLS = [];
{
  const r = rng(204);
  for (let c = 0; c < COLS; c++) for (let w = 0; w < ROWS; w++) {
    const v = r();
    CELLS.push({ c, w, base: v < 0.50 ? 0 : v < 0.78 ? 1 : v < 0.93 ? 2 : 3, k: 1 + Math.floor(r()*3), ph: r() });
  }
}
const LVL_COLORS = ['rgba(242,241,236,0.06)', 'rgba(239,90,0,0.30)', 'rgba(239,90,0,0.56)', 'rgba(239,90,0,0.84)', '#ff8a3d'];

// Transition dot grid (36x64)
const T_PITCH = 30, T_CELL = 23, T_DOTS = [];
{
  const r = rng(204);
  for (let c = 0; c < 36; c++) for (let row = 0; row < 64; row++) {
    const nx = c / 35, ny = row / 63;
    const waveCurve = Math.sin(ny * Math.PI) * 0.08 + Math.sin(ny * Math.PI * 2.5) * 0.02;
    const jitter = (r() - 0.5) * 0.045;
    T_DOTS.push({
      x: c * T_PITCH + 3.5, y: row * T_PITCH + 3.5, nx, ny,
      enterDelay: clamp(nx * 0.35 - waveCurve + 0.06 + jitter, 0, 0.38),
      exitDelay: clamp(nx * 0.31 - waveCurve * 0.6 + 0.52 + (r() - 0.5) * 0.04, 0.51, 0.80),
      diagDelay: clamp((nx * 0.65 + (1 - ny) * 0.35) * 0.32 + 0.02 + jitter * 0.5, 0, 0.34),
      spray: r() > 0.85 ? (0.03 + r() * 0.06) : 0,
      heat: r(),
      phase: r() * TAU,
    });
  }
}

const SCENES = [
  {
    status: 'TONIGHT · 9ISH',
    badge: 'LIVE STREAM',
    line1: 'going live',
    line2: 'around 9ish',
    sub1: 'Going live tonight around 9ish (or earlier).',
    sub2: 'Debugging the Xbox port of GTA VI live on stream.',
    mode: 'card',
    cardLabel: 'TONIGHT ON STREAM · XBOX PORT',
    cardTitle: 'GTA VI Xbox Debug',
    cardSub: 'live boot traces, crashes & fixes',
    graphTitle: 'Warming up.',
  },
  {
    status: 'LIVE DEBUG',
    badge: 'XBOX PORT · GTA VI',
    line1: 'debugging',
    line2: 'gta vi xbox',
    sub1: 'Digging into the Xbox port build live with chat.',
    sub2: 'Come hang out while we chase down bugs.',
    mode: 'typewriter',
    prefix: 'Tonight',
    doing: ['debugging the xbox port', 'tracing boot crashes', 'testing live fixes'],
    graphTitle: 'Session activity.',
  },
  {
    status: '9ISH OR EARLIER',
    badge: 'SEE YOU THERE',
    line1: 'pull up',
    line2: 'around 9ish',
    sub1: 'Or earlier — catch the GTA VI Xbox port debug live.',
    sub2: 'Grab a drink and jump into chat.',
    mode: 'card',
    cardLabel: 'LIVE TONIGHT · @YVM204',
    cardTitle: 'GTA VI · 9ish',
    cardSub: 'yash0.in · youtube live',
    graphTitle: 'See you in chat.',
  },
];

const GLITCHES = [4.6];
const GLYPHS = '9ish#%&/<>_=+*01';
const TICKER_TEXT = 'GOING LIVE AROUND 9ISH   ■   DEBUGGING GTA VI XBOX PORT   ■   PULL UP   ■   @YVM204   ■   YASH0.IN   ■   ';

function doingForScene(sc, localT) {
  const slot = 3.4;
  const i = Math.floor(Math.max(0, localT) / slot) % sc.doing.length;
  const u = Math.max(0, localT) - i * slot;
  const s = sc.doing[i], typeD = Math.min(1.1, s.length * 0.05), delD = 0.35, gap = 0.2;
  let c;
  if (u < gap) c = 0;
  else if (u < gap + typeD) c = Math.ceil(((u - gap) / typeD) * s.length);
  else if (u < slot - delD) c = s.length;
  else c = Math.floor(((slot - u) / delD) * s.length);
  const typing = u < gap + typeD || u > slot - delD;
  return { text: s.slice(0, clamp(c, 0, s.length)), caret: typing || Math.floor(u * 2.5) % 2 === 0 };
}

function drawScene(sc, t, localT) {
  const beat = Math.pow(Math.max(0, Math.sin(t * (114 / 60) * Math.PI)), 4);
  ctx.fillStyle = '#0b0b0c';
  ctx.fillRect(0, 0, W, H);

  // 1. Fluted glass top field (identical to starting-soon)
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, 1140); ctx.clip();
  const gx = Math.sin(TAU * t / 14) * 48;
  const gy = Math.cos(TAU * t / 14) * 24;

  const baseG = ctx.createLinearGradient(0, 0, 0, 1040);
  baseG.addColorStop(0, '#7a2c0c');
  baseG.addColorStop(0.46, '#3a1a2c');
  baseG.addColorStop(0.88, '#0b0b0c');
  ctx.globalAlpha = 0.82 + beat * 0.06;
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, W, 1140);

  const r1 = ctx.createRadialGradient(W * 0.5 + gx, 40 + gy, 30, W * 0.5 + gx, 90 + gy, 640);
  r1.addColorStop(0, '#ff8a3d'); r1.addColorStop(1, 'transparent');
  ctx.fillStyle = r1; ctx.fillRect(0, 0, W, 1140);

  const r2 = ctx.createRadialGradient(W * 0.14 - gx * 0.6, 150, 20, W * 0.14 - gx * 0.6, 150, 560);
  r2.addColorStop(0, '#ef5a00'); r2.addColorStop(1, 'transparent');
  ctx.fillStyle = r2; ctx.fillRect(0, 0, W, 1140);

  const r3 = ctx.createRadialGradient(W * 0.88 + gx * 0.5, 190, 20, W * 0.88 + gx * 0.5, 190, 540);
  r3.addColorStop(0, '#d2402e'); r3.addColorStop(1, 'transparent');
  ctx.fillStyle = r3; ctx.fillRect(0, 0, W, 1140);

  const sq = wrap(t / 10, 1);
  const sx = -420 + sq * (W + 840);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.6 * Math.sin(Math.PI * sq);
  const sw = ctx.createRadialGradient(sx, 240, 20, sx, 240, 440);
  sw.addColorStop(0, '#ffb37a'); sw.addColorStop(0.45, '#ff8a3d66'); sw.addColorStop(1, 'transparent');
  ctx.fillStyle = sw; ctx.fillRect(0, 0, W, 1140);

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(ribsCv, -wrap(t * 12, 40), 0);

  const fadeG = ctx.createLinearGradient(0, 0, 0, 1140);
  fadeG.addColorStop(0, 'rgba(11,11,12,0.06)');
  fadeG.addColorStop(0.34, 'rgba(11,11,12,0.28)');
  fadeG.addColorStop(0.62, 'rgba(11,11,12,0.85)');
  fadeG.addColorStop(0.86, '#0b0b0c');
  ctx.fillStyle = fadeG;
  ctx.fillRect(0, 0, W, 1140);
  ctx.restore();

  // 2. Top bar (y=260, clear of IG profile bar)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f1ec';
  ctx.font = '400 44px "Geist Pixel", monospace';
  ctx.fillText('yashas', 76, 284);

  ctx.font = '500 18px "Geist Mono", monospace';
  const stW = ctx.measureText(sc.status).width + 78;
  rrect(ctx, W - 76 - stW, 260, stW, 48, 24);
  ctx.fillStyle = 'rgba(11,11,12,0.62)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,241,236,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
  const pu = wrap(t * 0.8, 1);
  ctx.beginPath(); ctx.arc(W - 76 - stW + 28, 284, 6 + pu * 11, 0, TAU);
  ctx.strokeStyle = 'rgba(70,201,125,' + ((1 - pu) * 0.55).toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(W - 76 - stW + 28, 284, 6.5 + beat * 1.2, 0, TAU);
  ctx.fillStyle = '#46c97d'; ctx.fill();
  ctx.fillStyle = '#d6d3cc';
  ctx.fillText(sc.status, W - 76 - stW + 50, 285);

  // 3. Role badge (y=466)
  ctx.font = '500 19px "Geist Mono", monospace';
  const bW = ctx.measureText(sc.badge).width + 66;
  rrect(ctx, 76, 466, bW, 44, 10);
  ctx.fillStyle = 'rgba(242,241,236,0.09)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,241,236,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ef5a00';
  rrect(ctx, 96, 482, 12, 12, 3); ctx.fill();
  ctx.fillStyle = '#d6d3cc';
  ctx.fillText(sc.badge, 122, 489);

  // 4. Locked 2-line Hero Headline (y=598 & y=732 — generous spacing, zero overlap!)
  const fontSize = 114;
  ctx.font = \`400 \${fontSize}px "Geist Pixel", monospace\`;
  ctx.fillStyle = '#f2f1ec';
  ctx.fillText(sc.line1, 76, 598);

  let glAmt = 0;
  for (const g0 of GLITCHES) { const u = t - g0; if (u >= 0 && u < 0.42) glAmt = 1 - u / 0.42; }
  let line2Txt = sc.line2;
  if (glAmt > 0) {
    const r = rng(Math.floor(t * 32) + 51);
    line2Txt = [...line2Txt].map(ch => ch === ' ' || r() > glAmt * 0.65 ? ch : GLYPHS[Math.floor(r() * GLYPHS.length)]).join('');
  }
  const xOff = glAmt > 0 ? (rng(Math.floor(t * 45))() - 0.5) * 12 * glAmt : 0;
  ctx.save();
  if (glAmt > 0) {
    ctx.fillStyle = '#ef5a00'; ctx.fillText(line2Txt, 76 + glAmt * 7 + xOff, 732);
    ctx.fillStyle = 'rgba(63,208,255,0.65)'; ctx.fillText(line2Txt, 76 - glAmt * 7 + xOff, 732);
  }
  ctx.fillStyle = '#ff8a3d';
  ctx.shadowColor = 'rgba(239,90,0,0.55)'; ctx.shadowBlur = 32;
  ctx.fillText(line2Txt, 76 + xOff, 732);
  const l2W = ctx.measureText(line2Txt).width;
  if (wrap(t * 1.25, 1) < 0.58) {
    ctx.fillStyle = '#ef5a00';
    ctx.shadowColor = 'rgba(239,90,0,0.78)'; ctx.shadowBlur = 28;
    ctx.fillRect(76 + l2W + 14, 682, 46, 86);
  }
  ctx.restore();

  // 5. Crisp 2-line Subtitle (y=838 & y=884)
  ctx.fillStyle = '#f2f1ec';
  ctx.font = '400 32px Geist, sans-serif';
  ctx.fillText(sc.sub1, 76, 838);
  ctx.fillStyle = '#b3aea6';
  ctx.font = '400 28px Geist, sans-serif';
  ctx.fillText(sc.sub2, 76, 884);

  // 6. Middle Feature Area (y=940..1084 — strictly bounded above Commit Graph!)
  if (sc.mode === 'card') {
    rrect(ctx, 76, 940, W - 152, 144, 16);
    ctx.fillStyle = 'rgba(18,18,22,0.88)'; ctx.fill();
    ctx.strokeStyle = 'rgba(242,241,236,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();

    // Brand-matched GTA VI logo on the left of the card
    drawGtaViLogo(ctx, 94, 956, 134, 112);

    // Card copy on the right
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff8a3d';
    ctx.font = '500 16px "Geist Mono", monospace';
    ctx.fillText(sc.cardLabel, 254, 982);
    ctx.fillStyle = '#f2f1ec';
    ctx.font = '400 38px "Geist Pixel", monospace';
    ctx.fillText(sc.cardTitle, 254, 1020);
    ctx.fillStyle = '#b3aea6';
    ctx.font = '400 20px "Geist Mono", monospace';
    ctx.fillText(sc.cardSub, 254, 1058);
  } else {
    // Scene 2: Clean GTA VI mini emblem + Live Typewriter Pill side-by-side
    rrect(ctx, 76, 940, W - 152, 144, 16);
    ctx.fillStyle = 'rgba(18,18,22,0.88)'; ctx.fill();
    ctx.strokeStyle = 'rgba(242,241,236,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();

    drawGtaViLogo(ctx, 94, 956, 134, 112);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#857f77';
    ctx.font = '500 16px "Geist Mono", monospace';
    ctx.fillText('NOW DEBUGGING · XBOX BUILD', 254, 984);

    const d = doingForScene(sc, localT);
    ctx.font = '400 26px "Geist Mono", monospace';
    const cw = Math.max(40, ctx.measureText(d.text).width + 26);
    const pillW = Math.min(cw + 28, 630);
    rrect(ctx, 254, 1008, pillW, 50, 10);
    ctx.fillStyle = 'rgba(242,241,236,0.08)'; ctx.fill();
    ctx.strokeStyle = 'rgba(242,241,236,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#f2f1ec';
    ctx.fillText(d.text, 270, 1034);
    if (d.caret) {
      ctx.fillStyle = '#ff8a3d';
      ctx.fillRect(272 + ctx.measureText(d.text).width + 2, 1020, 13, 26);
    }
  }

  // 7. Commit Graph (y=1144..1390 — clean generous gap below card!)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f1ec';
  ctx.font = '500 28px Geist, sans-serif';
  ctx.fillText(sc.graphTitle, 76, 1146);
  ctx.fillStyle = '#857f77';
  ctx.font = '400 16px "Geist Mono", monospace';
  ctx.fillText('less', 782, 1148);
  for (let l = 0; l < 5; l++) { ctx.fillStyle = LVL_COLORS[l]; rrect(ctx, 830 + l * 23, 1139, 17, 17, 4); ctx.fill(); }
  ctx.fillStyle = '#857f77';
  ctx.fillText('more', 954, 1148);

  const gX = 76, gY = 1184, pitch = 29, sz = 23;
  const P = COLS + 14, pos = wrap(t / 9.5, 1) * P * 2;
  for (let i = 0; i < CELLS.length; i++) {
    const c = CELLS[i];
    const dist = wrap(c.c + c.w * 0.55 - pos + P / 2, P) - P / 2;
    const wave = Math.exp(-(dist * dist) / 14);
    const tw = Math.sin(TAU * (c.k * 0.3 * t + c.ph)) > 0.92 ? 2 : 0;
    const lvl = clamp(Math.round(c.base * 0.72 + wave * (3.8 + beat * 0.7) + tw), 0, 4);
    ctx.fillStyle = LVL_COLORS[lvl];
    if (lvl === 4) { ctx.shadowColor = 'rgba(255,138,61,0.55)'; ctx.shadowBlur = 14; }
    else ctx.shadowBlur = 0;
    rrect(ctx, gX + c.c * pitch, gY + c.w * pitch, sz, sz, 5);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // 8. Socials (y=1448)
  ctx.strokeStyle = 'rgba(242,241,236,0.1)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(76, 1424); ctx.lineTo(W - 76, 1424); ctx.stroke();

  const pills = [['@', 'yvm204'], ['ig', 'yashas.vm'], ['web', 'yash0.in']];
  let px = 76;
  ctx.font = '400 22px "Geist Mono", monospace';
  for (const [k, val] of pills) {
    const kw = ctx.measureText(k).width, vw = ctx.measureText(val).width;
    const pw = kw + vw + 50;
    rrect(ctx, px, 1456, pw, 54, 12);
    ctx.fillStyle = 'rgba(242,241,236,0.05)'; ctx.fill();
    ctx.strokeStyle = 'rgba(242,241,236,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ff8a3d'; ctx.fillText(k, px + 18, 1484);
    ctx.fillStyle = '#d6d3cc'; ctx.fillText(val, px + 18 + kw + 10, 1484);
    px += pw + 16;
  }

  // 9. Scrolling bottom ticker (y=1624, safe above IG reply bar)
  ctx.save();
  ctx.fillStyle = 'rgba(11,11,12,0.84)';
  ctx.fillRect(0, 1624, W, 66);
  ctx.strokeStyle = 'rgba(242,241,236,0.12)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, 1624); ctx.lineTo(W, 1624); ctx.moveTo(0, 1690); ctx.lineTo(W, 1690); ctx.stroke();
  ctx.font = '500 18px "Geist Mono", monospace';
  const segW = ctx.measureText(TICKER_TEXT).width;
  const tx = -wrap(t * 78, segW);
  ctx.fillStyle = '#d6d3cc'; ctx.textBaseline = 'middle';
  for (let x = tx; x < W + segW; x += segW) ctx.fillText(TICKER_TEXT, x, 1658);
  const lg = ctx.createLinearGradient(0, 0, 140, 0); lg.addColorStop(0, '#0b0b0c'); lg.addColorStop(1, 'transparent');
  ctx.fillStyle = lg; ctx.fillRect(0, 1624, 140, 66);
  const rg = ctx.createLinearGradient(W - 140, 0, W, 0); rg.addColorStop(0, 'transparent'); rg.addColorStop(1, '#0b0b0c');
  ctx.fillStyle = rg; ctx.fillRect(W - 140, 1624, 140, 66);
  ctx.restore();
}

// ── All 3 OBS Transitions ──
function drawTsunamiOverlay(p, showBrand) {
  const lightBandX = (-0.3 + p * 1.8) * W;
  for (let i = 0; i < T_DOTS.length; i++) {
    const d = T_DOTS[i];
    const enterP = smoothstep(d.enterDelay - d.spray, d.enterDelay + 0.11, p);
    const exitP  = smoothstep(d.exitDelay, d.exitDelay + 0.12, p);
    const a = enterP * (1 - exitP);
    if (a <= 0.01) continue;
    const dense = enterP > 0.72 && exitP < 0.28;
    if (dense) { ctx.globalAlpha = 1; ctx.fillStyle = '#0b0b0c'; ctx.fillRect(d.x - 4, d.y - 4, T_PITCH + 1, T_PITCH + 1); }
    const sz = T_CELL * (0.35 + 0.65 * Math.min(1, a * 1.35));
    const pushX = (1 - enterP) * -40 + exitP * 44;
    const distBand = Math.abs(d.x - lightBandX) / (W * 0.28);
    const bandGlow = Math.exp(-(distBand * distBand) * 1.4);
    ctx.globalAlpha = clamp(a * 1.15, 0, 1);
    if (!dense) ctx.fillStyle = d.heat > 0.75 ? '#fff3e0' : d.heat > 0.35 ? '#ff9c54' : '#ef5a00';
    else {
      const e = d.heat * 0.65 + bandGlow * 0.45;
      ctx.fillStyle = e > 1.0 ? '#ffbb80' : e > 0.8 ? '#ff8a3d' : e > 0.58 ? '#ef5a00' : e > 0.38 ? '#7a2c0c' : '#141317';
    }
    rrect(ctx, d.x + pushX + (T_CELL - sz) / 2, d.y + (T_CELL - sz) / 2, sz, sz, 5);
    ctx.fill();
  }
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  if (env > 0.01) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(clamp(lightBandX, 0, W), H * 0.5, 30, clamp(lightBandX, 0, W), H * 0.5, 520);
    g.addColorStop(0, \`rgba(255,220,180,\${(0.28 * env).toFixed(3)})\`);
    g.addColorStop(0.4, \`rgba(255,138,61,\${(0.2 * env).toFixed(3)})\`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (showBrand) {
    const bIn = smoothstep(0.38, 0.48, p) * (1 - smoothstep(0.56, 0.66, p));
    if (bIn > 0.01) {
      ctx.save(); ctx.globalAlpha = bIn;
      ctx.fillStyle = '#f2f1ec'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 32;
      ctx.font = '400 118px "Geist Pixel", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('yashas', W / 2 - 22, H / 2);
      const tw = ctx.measureText('yashas').width;
      ctx.fillStyle = '#ef5a00'; ctx.fillRect(W / 2 - 22 + tw / 2 + 12, H / 2 - 48, 42, 78);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFlutedOverlay(p) {
  const ribW = 40, cols = Math.ceil(W / ribW), beamX = (-0.2 + p * 1.4) * W;
  for (let i = 0; i < cols; i++) {
    const nx = i / (cols - 1);
    const enterP = smoothstep(nx * 0.36, nx * 0.36 + 0.12, p);
    const exitP  = smoothstep(nx * 0.31 + 0.51, nx * 0.31 + 0.61, p);
    const cover  = enterP * (1 - exitP);
    if (cover <= 0.005) continue;
    const x = i * ribW, spec = Math.exp(-Math.pow((x - beamX) / (W * 0.24), 2) * 1.8);
    ctx.save(); ctx.globalAlpha = clamp(cover * 1.25, 0, 1);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8f340e'); g.addColorStop(0.28, '#ef5a00'); g.addColorStop(0.55, '#4c1a2c'); g.addColorStop(0.85, '#0b0b0c'); g.addColorStop(1, '#0b0b0c');
    ctx.fillStyle = g; ctx.fillRect(x, 0, ribW + 1, H);
    const rg = ctx.createLinearGradient(x, 0, x + ribW, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0.52)');
    rg.addColorStop(0.45, \`rgba(255,215,175,\${(0.10 + spec * 0.28).toFixed(3)})\`);
    rg.addColorStop(0.6, \`rgba(255,235,210,\${(0.16 + spec * 0.36).toFixed(3)})\`);
    rg.addColorStop(1, 'rgba(0,0,0,0.56)');
    ctx.fillStyle = rg; ctx.fillRect(x, 0, ribW, H);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawSurgeOverlay(p) {
  for (let i = 0; i < T_DOTS.length; i++) {
    const d = T_DOTS[i];
    const enterP = smoothstep(d.diagDelay, d.diagDelay + 0.10, p);
    const exitP  = smoothstep(d.diagDelay + 0.50, d.diagDelay + 0.60, p);
    const a = enterP * (1 - exitP);
    if (a <= 0.01) continue;
    const dense = enterP > 0.72 && exitP < 0.28;
    if (dense) { ctx.globalAlpha = 1; ctx.fillStyle = '#0b0b0c'; ctx.fillRect(d.x - 4, d.y - 4, T_PITCH + 1, T_PITCH + 1); }
    const sz = T_CELL * (0.4 + 0.6 * a);
    ctx.globalAlpha = clamp(a * 1.12, 0, 1);
    ctx.fillStyle = !dense ? (d.heat > 0.72 ? '#fff3e0' : '#ff9c54') : (d.heat > 0.78 ? '#ff8a3d' : d.heat > 0.52 ? '#ef5a00' : '#151418');
    rrect(ctx, d.x + (T_CELL - sz) / 2, d.y + (T_CELL - sz) / 2, sz, sz, 5);
    ctx.fill();
  }
  const env = Math.sin(clamp(p, 0, 1) * Math.PI);
  if (env > 0.01) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gx = p * W * 1.1 - W * 0.05, gy = (1 - p) * H * 1.1 - H * 0.05;
    const g = ctx.createRadialGradient(gx, gy, 30, gx, gy, 560);
    g.addColorStop(0, \`rgba(255,215,175,\${(0.30 * env).toFixed(3)})\`);
    g.addColorStop(0.4, \`rgba(255,138,61,\${(0.18 * env).toFixed(3)})\`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Outro tsunami: dots swarm in -> cover to dark ink -> dots disappear while "yashas" stays -> "yashas" fades off!
function drawOutroTsunami(t) {
  // t goes from 8.2s -> 12.0s
  const local = t - 8.2; // 0 .. 3.8s
  const waveP = clamp(local / 2.6, 0, 1); // dots swarm in (0..1.3s) and disappear (1.3..2.6s)
  const lightBandX = (-0.25 + waveP * 1.65) * W;

  // Solid dark ink veil sweeps in behind the dots and STAYS dark after the dots disappear
  for (let i = 0; i < T_DOTS.length; i++) {
    const d = T_DOTS[i];
    const enterP = smoothstep(d.enterDelay - d.spray, d.enterDelay + 0.11, waveP);
    if (enterP > 0.65) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b0b0c';
      ctx.fillRect(d.x - 4, d.y - 4, T_PITCH + 1, T_PITCH + 1);
    }
  }
  if (local >= 1.25) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b0b0c';
    ctx.fillRect(0, 0, W, H);
  }

  // Draw the swarming GitHub dots that enter and then completely disappear by local=2.5s
  if (waveP < 0.99) {
    for (let i = 0; i < T_DOTS.length; i++) {
      const d = T_DOTS[i];
      const enterP = smoothstep(d.enterDelay - d.spray, d.enterDelay + 0.11, waveP);
      const exitP  = smoothstep(d.exitDelay, d.exitDelay + 0.12, waveP);
      const a = enterP * (1 - exitP);
      if (a <= 0.01) continue;
      const dense = enterP > 0.72 && exitP < 0.28;
      const sz = T_CELL * (0.35 + 0.65 * Math.min(1, a * 1.35));
      const pushX = (1 - enterP) * -40 + exitP * 46;
      const distBand = Math.abs(d.x - lightBandX) / (W * 0.28);
      const bandGlow = Math.exp(-(distBand * distBand) * 1.4);
      ctx.globalAlpha = clamp(a * 1.15, 0, 1);
      if (!dense) ctx.fillStyle = d.heat > 0.75 ? '#fff3e0' : d.heat > 0.35 ? '#ff9c54' : '#ef5a00';
      else {
        const e = d.heat * 0.65 + bandGlow * 0.45;
        ctx.fillStyle = e > 1.0 ? '#ffbb80' : e > 0.8 ? '#ff8a3d' : e > 0.58 ? '#ef5a00' : e > 0.38 ? '#7a2c0c' : '#1a1618';
      }
      rrect(ctx, d.x + pushX + (T_CELL - sz) / 2, d.y + (T_CELL - sz) / 2, sz, sz, 5);
      ctx.fill();
    }
    const env = Math.sin(clamp(waveP, 0, 1) * Math.PI);
    if (env > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(clamp(lightBandX, 0, W), H * 0.5, 30, clamp(lightBandX, 0, W), H * 0.5, 520);
      g.addColorStop(0, 'rgba(255,220,180,' + (0.26 * env).toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(255,138,61,' + (0.18 * env).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  // "yashas█" materializes during the wave, STAYS cleanly alone after dots disappear (2.3..2.9s), then fades off (2.9..3.75s)
  const brandAlpha = smoothstep(0.95, 1.35, local) * (1 - smoothstep(2.90, 3.72, local));
  if (brandAlpha > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 340);
    halo.addColorStop(0, 'rgba(255,138,61,' + (0.24 * brandAlpha).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(239,90,0,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = brandAlpha;
    ctx.fillStyle = '#f2f1ec';
    ctx.shadowColor = 'rgba(255,138,61,0.75)';
    ctx.shadowBlur = 32;
    ctx.font = '400 124px "Geist Pixel", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('yashas', W / 2 - 24, H / 2);
    const tw = ctx.measureText('yashas').width;
    ctx.fillStyle = '#ef5a00';
    ctx.shadowColor = '#ff8a3d';
    ctx.shadowBlur = 26;
    ctx.fillRect(W / 2 - 24 + tw / 2 + 14, H / 2 - 48, 44, 82);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function renderFrame(t) {
  drawScene(SCENES[0], t, t);

  // Opening GitHub Dot Tsunami reveal (0.0 -> 1.7s)
  if (t < 1.75) drawTsunamiOverlay(0.42 + (t / 1.75) * 0.58, false);
  // Outro Tsunami -> dots disappear while "yashas" stays -> "yashas" fades off (8.2 -> 12.0s)
  if (t >= 8.2) drawOutroTsunami(t);

  const vg = ctx.createRadialGradient(W/2, H*0.45, 380, W/2, H*0.45, 1180);
  vg.addColorStop(0, 'transparent'); vg.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

window.stillBase64 = (t) => { renderFrame(t); return cv.toDataURL('image/png').split(',')[1]; };

// ── Warm, punchy 114 BPM synth-groove + all 3 OBS transition SFX ──
window.renderAudioWavBase64 = async () => {
  const sr = 48000, bpm = 114, beat = 60 / bpm, step = beat / 2;
  const ac = new OfflineAudioContext(2, Math.ceil(sr * DUR), sr);
  const master = ac.createGain();
  master.gain.setValueAtTime(0.95, 0);
  master.gain.setValueAtTime(0.95, DUR - 1.0);
  master.gain.exponentialRampToValueAtTime(0.001, DUR - 0.03);
  master.connect(ac.destination);

  function addTransitionSFX(tStart, dur, kind) {
    const cut = dur * 0.5;
    const nLen = Math.ceil(sr * dur);
    const nBuf = ac.createBuffer(2, nLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = nBuf.getChannelData(ch); let b0=0,b1=0,b2=0;
      for (let i = 0; i < nLen; i++) {
        const w = Math.random()*2-1; b0=0.997*b0+w*0.029; b1=0.985*b1+w*0.032; b2=0.95*b2+w*0.048;
        d[i] = (b0+b1+b2+w*0.12)*0.95;
      }
    }
    const ns = ac.createBufferSource(); ns.buffer = nBuf;
    const flt = ac.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = kind === 'fluted' ? 2.2 : 1.3;
    flt.frequency.setValueAtTime(240, tStart);
    flt.frequency.exponentialRampToValueAtTime(kind === 'surge' ? 3000 : 2400, tStart + cut);
    flt.frequency.exponentialRampToValueAtTime(280, tStart + dur);
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.001, tStart);
    ng.gain.linearRampToValueAtTime(0.46, tStart + cut * 0.85);
    ng.gain.exponentialRampToValueAtTime(0.001, tStart + dur);
    const pan = ac.createStereoPanner();
    pan.pan.setValueAtTime(-0.75, tStart); pan.pan.linearRampToValueAtTime(0.75, tStart + dur);
    ns.connect(flt); flt.connect(ng); ng.connect(pan); pan.connect(master);
    ns.start(tStart); ns.stop(tStart + dur);
  }

  addTransitionSFX(0.0, 1.7, 'tsunami');
  addTransitionSFX(8.2, 2.5, 'tsunami');

  // Lush Vice-City / sunset synthwave progression (Dm9 -> Bbmaj7 -> Fmaj7 -> C6)
  const bassNotes = [73.42, 58.27, 87.31, 65.41];
  const chords = [
    [293.66, 349.23, 440.00, 523.25], // Dm7
    [233.08, 293.66, 349.23, 440.00], // Bbmaj7
    [261.63, 349.23, 440.00, 523.25], // Fmaj7
    [261.63, 329.63, 392.00, 440.00], // C6
  ];
  const hBuf = ac.createBuffer(1, Math.ceil(sr * 0.14), sr);
  { const d = hBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // Warm sustained Rhodes-like pad layer so the mix feels full & lush
  const barDur = step * 8;
  for (let b = 0; b < 16; b++) {
    const t0 = 0.5 + b * barDur;
    if (t0 > DUR - 1.2) break;
    const ch = chords[b % 4];
    for (const freq of ch) {
      const o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(freq * 0.5, t0);
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t0); fl.frequency.linearRampToValueAtTime(520, t0 + barDur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.048, t0 + 0.18);
      g.gain.setValueAtTime(0.042, t0 + barDur - 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t0 + barDur + 0.08);
      o.connect(fl); fl.connect(g); g.connect(master); o.start(t0); o.stop(t0 + barDur + 0.1);
    }
  }

  const totalSteps = Math.floor((DUR - 1.2) / step);
  for (let s = 2; s < totalSteps; s++) {
    const t0 = 0.5 + s * step;
    if (t0 > DUR - 1.2) break;
    const bar = Math.floor(s / 8) % 4;
    const inBar = s % 8;

    // Punchy warm kick
    if (inBar === 0 || inBar === 4 || (inBar === 6 && bar % 2 === 1)) {
      const k = ac.createOscillator(), kg = ac.createGain();
      k.type = 'sine';
      k.frequency.setValueAtTime(140, t0); k.frequency.exponentialRampToValueAtTime(44, t0 + 0.12);
      kg.gain.setValueAtTime(0.0001, t0); kg.gain.linearRampToValueAtTime(0.32, t0 + 0.006); kg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.21);
      k.connect(kg); kg.connect(master); k.start(t0); k.stop(t0 + 0.22);
    }
    // Crisp snare/clap on 2 & 6
    if (inBar === 2 || inBar === 6) {
      const sn = ac.createBufferSource(); sn.buffer = hBuf;
      const sf = ac.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1750; sf.Q.value = 1.0;
      const sg = ac.createGain();
      sg.gain.setValueAtTime(0.001, t0); sg.gain.linearRampToValueAtTime(0.16, t0 + 0.005); sg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      sn.connect(sf); sf.connect(sg); sg.connect(master); sn.start(t0); sn.stop(t0 + 0.13);
    }
    // Hi-hat groove
    {
      const hh = ac.createBufferSource(); hh.buffer = hBuf;
      const hf = ac.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 7200;
      const hg = ac.createGain();
      hg.gain.setValueAtTime(0.001, t0); hg.gain.linearRampToValueAtTime(inBar % 2 === 1 ? 0.05 : 0.025, t0 + 0.002); hg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.04);
      hh.connect(hf); hf.connect(hg); hg.connect(master); hh.start(t0); hh.stop(t0 + 0.045);
    }
    // Rolling 8th-note synthwave bass
    {
      const b = ac.createOscillator(), bf = ac.createBiquadFilter(), bg = ac.createGain();
      b.type = 'sawtooth';
      const oct = (inBar % 2 === 1) ? 2 : 1;
      b.frequency.setValueAtTime(bassNotes[bar] * oct, t0);
      bf.type = 'lowpass'; bf.frequency.setValueAtTime(680, t0); bf.frequency.exponentialRampToValueAtTime(220, t0 + 0.20);
      bg.gain.setValueAtTime(0.001, t0); bg.gain.linearRampToValueAtTime(0.16, t0 + 0.008); bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      b.connect(bf); bf.connect(bg); bg.connect(master); b.start(t0); b.stop(t0 + 0.23);
    }
  }

  const rendered = await ac.startRendering();
  const ch0 = rendered.getChannelData(0), ch1 = rendered.getChannelData(1), len = rendered.length;
  const buf = new ArrayBuffer(44 + len * 4), v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0,'RIFF'); v.setUint32(4, 36 + len * 4, true); ws(8,'WAVE');
  ws(12,'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
  ws(36,'data'); v.setUint32(40, len * 4, true);
  let off = 44;
  for (let i = 0; i < len; i++) {
    v.setInt16(off, clamp(ch0[i], -1, 1) * 32767, true); off += 2;
    v.setInt16(off, clamp(ch1[i], -1, 1) * 32767, true); off += 2;
  }
  const u8 = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(bin);
};

window.recordVideoBase64 = async () => {
  const stream = cv.captureStream(30);
  const mime = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; });

  renderFrame(0);
  await new Promise(r => setTimeout(r, 80));
  rec.start(250);

  const t0 = performance.now();
  await new Promise(resolve => {
    const loop = (now) => {
      const elapsed = (now - t0) / 1000;
      renderFrame(Math.min(elapsed, DUR));
      if (elapsed < DUR) requestAnimationFrame(loop);
      else setTimeout(resolve, 120);
    };
    requestAnimationFrame(loop);
  });

  rec.stop();
  await done;
  const u8 = new Uint8Array(await new Blob(chunks).arrayBuffer());
  let bin = '';
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(bin);
};

Promise.all(['400 114px "Geist Pixel"', '400 32px Geist', '500 22px "Geist Mono"'].map(f => document.fonts.load(f)))
  .then(() => document.fonts.ready)
  .then(() => { renderFrame(3.0); window.__ready = true; });
</script></body></html>`;

const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const cdpPort = 9248;
const userDir = join(process.env.TEMP || ROOT, `edge-storygta-${Date.now()}`);
const edge = spawn(EDGE, [
  '--headless=new',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userDir}`,
  '--autoplay-policy=no-user-gesture-required',
  '--window-size=1080,1920',
  `http://127.0.0.1:${port}/`,
], { stdio: 'ignore' });

let wsUrl = null;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const page = list.find(t => t.type === 'page' && t.url.includes(`127.0.0.1:${port}`));
    if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await new Promise(r => setTimeout(r, 250));
}
if (!wsUrl) { edge.kill(); server.close(); throw new Error('Edge CDP failed'); }

const ws = new WebSocket(wsUrl);
await new Promise((r, rej) => { ws.onopen = r; ws.onerror = rej; });
let seq = 1;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) rej(new Error(m.error.message));
    else res(m.result);
  }
};
const cdp = (method, params = {}) => new Promise((res, rej) => {
  const id = seq++; pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});

for (let i = 0; i < 40; i++) {
  const r = await cdp('Runtime.evaluate', { expression: 'Boolean(window.__ready)', returnByValue: true });
  if (r?.result?.value) break;
  await new Promise(r => setTimeout(r, 200));
}

if (STILLS_ONLY) {
  for (const [name, ts] of [['still-s1.png', 4.0], ['still-s2.png', 17.0], ['still-s3.png', 28.0]]) {
    const r = await cdp('Runtime.evaluate', { expression: `window.stillBase64(${ts})`, returnByValue: true });
    await writeFile(join(process.env.TEMP || ROOT, name), Buffer.from(r.result.value, 'base64'));
    console.log(join(process.env.TEMP || ROOT, name));
  }
  ws.close(); edge.kill(); server.close();
  process.exit(0);
}

console.log('1/3 Synthesizing 35s sunset-synthwave groove + all 3 OBS transition SFX...');
const wavRes = await cdp('Runtime.evaluate', { expression: 'window.renderAudioWavBase64()', awaitPromise: true, returnByValue: true });
if (wavRes.exceptionDetails) throw new Error(JSON.stringify(wavRes.exceptionDetails));
await writeFile(TMP_WAV, Buffer.from(wavRes.result.value, 'base64'));

console.log('2/3 Recording 35s 1080x1920 30fps multi-scene GTA VI story...');
const vidRes = await cdp('Runtime.evaluate', { expression: 'window.recordVideoBase64()', awaitPromise: true, returnByValue: true });
if (vidRes.exceptionDetails) throw new Error(JSON.stringify(vidRes.exceptionDetails));
await writeFile(TMP_WEBM, Buffer.from(vidRes.result.value, 'base64'));

ws.close(); edge.kill(); server.close();

console.log('3/3 Encoding Instagram-ready H.264 MP4 + AAC...');
execFileSync(ffBin, [
  '-y', '-loglevel', 'error',
  '-i', TMP_WEBM, '-i', TMP_WAV,
  '-map', '0:v:0', '-map', '1:a:0',
  '-r', '30', '-t', '12',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
  '-movflags', '+faststart',
  OUT_MP4
]);

await unlink(TMP_WEBM).catch(() => {});
await unlink(TMP_WAV).catch(() => {});
console.log(`Done -> ${OUT_MP4}`);
process.exit(0);
