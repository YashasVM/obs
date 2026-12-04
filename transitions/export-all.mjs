#!/usr/bin/env node
// Renders all 3 transparent 1920x1080 60fps OBS Stinger .webm files (VP9 alpha CRF 12 + Opus 192k SFX)
// deterministically frame-by-frame via Edge CDP + ffmpeg (zero dropped frames, zero compression blur).
import { createServer } from 'node:http';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUT_DIR = join(HERE, 'renders');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const MIME = { '.html': 'text/html', '.woff2': 'font/woff2', '.js': 'text/javascript', '.css': 'text/css' };
const FPS = 60;

await mkdir(OUT_DIR, { recursive: true });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  let fp = resolve(HERE, '.' + decodeURIComponent(url.pathname));
  try {
    const st = await stat(fp);
    if (st.isDirectory()) fp = join(fp, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
    res.end(await readFile(fp));
  } catch {
    res.writeHead(404); res.end('Not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const cdpPort = 9239;
const userDir = join(process.env.TEMP || HERE, `edge-stinger-${Date.now()}`);
const edge = spawn(EDGE, [
  '--headless=new',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userDir}`,
  '--autoplay-policy=no-user-gesture-required',
  '--disable-gpu-sandbox',
  '--disable-dev-shm-usage',
  '--window-size=1920,1080',
  `http://127.0.0.1:${port}/index.html`,
], { stdio: 'ignore' });

let wsUrl = null;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const page = list.find((t) => t.type === 'page' && t.url.includes(`127.0.0.1:${port}`));
    if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await new Promise((r) => setTimeout(r, 250));
}
if (!wsUrl) {
  edge.kill(); server.close();
  throw new Error('Could not connect to Edge CDP');
}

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
ws.onclose = () => {
  for (const [, { rej }] of pending) rej(new Error('Edge CDP WebSocket closed unexpectedly'));
  pending.clear();
};
const cdp = (method, params = {}) => new Promise((res, rej) => {
  const id = seq++;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});

for (let i = 0; i < 40; i++) {
  const r = await cdp('Runtime.evaluate', { expression: 'Boolean(window.__ready)', returnByValue: true });
  if (r?.result?.value) break;
  await new Promise((r) => setTimeout(r, 200));
}

function runFfmpeg(args) {
  return new Promise((res, rej) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}:\n${err.slice(-800)}`))));
  });
}

const only = process.argv.slice(2);
const STINGERS = [
  { id: 'tsunami', file: 'yashas-tsunami-stinger.webm' },
  { id: 'fluted',  file: 'yashas-fluted-wipe-stinger.webm' },
  { id: 'surge',   file: 'yashas-ember-surge-stinger.webm' },
].filter((s) => only.length === 0 || only.includes(s.id));

for (const s of STINGERS) {
  const specRes = await cdp('Runtime.evaluate', {
    expression: `window.getStingerSpec(${JSON.stringify(s.id)})`,
    returnByValue: true,
  });
  const spec = specRes.result.value;
  const totalFrames = Math.ceil((spec.durationMs / 1000) * FPS) + 6; // +6 clean transparent tail frames
  const tmpDir = join(process.env.TEMP || OUT_DIR, `stinger-frames-${s.id}-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });

  console.log(`Rendering ${s.file} (1920x1080 @ ${FPS}fps, ${totalFrames} frames)...`);

  // Render lossless WAV SFX
  const wavRes = await cdp('Runtime.evaluate', {
    expression: `window.renderStingerWavBase64(${JSON.stringify(s.id)})`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (wavRes.exceptionDetails) throw new Error(JSON.stringify(wavRes.exceptionDetails));
  const wavPath = join(tmpDir, 'sfx.wav');
  await writeFile(wavPath, Buffer.from(wavRes.result.value, 'base64'));

  // Render deterministic 1920x1080 RGBA PNG frames
  const activeFrames = Math.ceil((spec.durationMs / 1000) * FPS);
  for (let f = 0; f < totalFrames; f++) {
    const p = f < activeFrames ? f / Math.max(1, activeFrames - 1) : 1.0;
    const frameRes = await cdp('Runtime.evaluate', {
      expression: f < activeFrames
        ? `window.renderStingerFrameBase64(${JSON.stringify(s.id)}, ${p.toFixed(6)})`
        : `(() => { _exportCtx.clearRect(0,0,W,H); return _exportCanvas.toDataURL('image/png').slice('data:image/png;base64,'.length); })()`,
      returnByValue: true,
    });
    if (frameRes.exceptionDetails) throw new Error(JSON.stringify(frameRes.exceptionDetails));
    const fname = join(tmpDir, `f_${String(f).padStart(4, '0')}.png`);
    await writeFile(fname, Buffer.from(frameRes.result.value, 'base64'));
  }

  // Encode visually lossless 1080p60 VP9 with alpha + Opus 192k audio
  const outPath = join(OUT_DIR, s.file);
  await runFfmpeg([
    '-y',
    '-framerate', String(FPS),
    '-i', join(tmpDir, 'f_%04d.png'),
    '-i', wavPath,
    '-c:v', 'libvpx-vp9',
    '-pix_fmt', 'yuva420p',
    '-crf', '18',
    '-b:v', '0',
    '-row-mt', '1',
    '-threads', '8',
    '-cpu-used', '4',
    '-auto-alt-ref', '0',
    '-c:a', 'libopus',
    '-b:a', '192k',
    '-shortest',
    outPath,
  ]);

  const st = await stat(outPath);
  console.log(`  -> ${outPath} (${(st.size / 1024).toFixed(0)} KB)`);
  await rm(tmpDir, { recursive: true, force: true });
}

ws.close();
edge.kill();
server.close();
await rm(userDir, { recursive: true, force: true }).catch(() => {});
console.log('All 1080p60 VP9-alpha stingers rendered!');
process.exit(0);
