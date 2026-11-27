#!/usr/bin/env node
// Renders all 3 transparent 1920x1080 60fps OBS Stinger .webm files (with baked SFX)
// using Edge + CDP + MediaRecorder (zero npm dependencies).
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUT_DIR = join(HERE, 'renders');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const MIME = { '.html': 'text/html', '.woff2': 'font/woff2', '.js': 'text/javascript', '.css': 'text/css' };

await mkdir(OUT_DIR, { recursive: true });

// 1. Ephemeral local HTTP server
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

// 2. Launch headless Edge with CDP + autoplay allowed
const cdpPort = 9237;
const userDir = join(process.env.TEMP || HERE, `edge-stinger-${Date.now()}`);
const edge = spawn(EDGE, [
  '--headless=new',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userDir}`,
  '--autoplay-policy=no-user-gesture-required',
  '--disable-gpu-sandbox',
  '--window-size=1920,1080',
  `http://127.0.0.1:${port}/index.html`,
], { stdio: 'ignore' });

// Wait for CDP endpoint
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
const cdp = (method, params = {}) => new Promise((res, rej) => {
  const id = seq++;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});

// Wait for fonts & window.__ready
for (let i = 0; i < 40; i++) {
  const r = await cdp('Runtime.evaluate', { expression: 'Boolean(window.__ready)', returnByValue: true });
  if (r?.result?.value) break;
  await new Promise((r) => setTimeout(r, 200));
}

const only = process.argv[2];
const STINGERS = [
  { id: 'tsunami', file: 'yashas-tsunami-stinger.webm' },
  { id: 'fluted',  file: 'yashas-fluted-wipe-stinger.webm' },
  { id: 'surge',   file: 'yashas-ember-surge-stinger.webm' },
].filter((s) => !only || s.id === only);

// Warm up Chromium's offscreen canvas / MediaRecorder pipeline once
await cdp('Runtime.evaluate', {
  expression: 'new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))',
  awaitPromise: true,
});
await cdp('Runtime.evaluate', {
  expression: `window.recordStingerBase64('surge')`,
  awaitPromise: true,
});

// Warm up Chromium's offscreen MediaRecorder pipeline once so the first real export never drops headers
await cdp('Runtime.evaluate', {
  expression: `window.recordStingerBase64('surge')`,
  awaitPromise: true,
});

for (const s of STINGERS) {
  console.log(`Rendering ${s.file}...`);
  const r = await cdp('Runtime.evaluate', {
    expression: `window.recordStingerBase64(${JSON.stringify(s.id)})`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  const buf = Buffer.from(r.result.value, 'base64');
  const hdr = buf.subarray(0, 8192).toString('latin1');
  const ok = (hdr.includes('V_VP8') || hdr.includes('V_VP9')) && hdr.includes('A_OPUS');
  const outPath = join(OUT_DIR, s.file);
  await writeFile(outPath, buf);
  console.log(`  -> ${outPath} (${(buf.length / 1024).toFixed(0)} KB, valid=${ok})`);
}

ws.close();
edge.kill();
server.close();
console.log('All stingers rendered!');
process.exit(0);
