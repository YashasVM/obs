#!/usr/bin/env node
// Zero-dependency local HTTP server for all OBS Browser Source scenes.
// Includes /api/chat?v=<youtubeVideoId> live chat proxy (no API key required).
// Run: node serve.mjs
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT || 8799);
const STREAM_CONFIG_PATH = join(ROOT, '.stream-config.json');
const RECORDING_CONFIG_PATH = join(ROOT, '.recording-config.json');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

/* ═══════════════════════════════════════════════════════
   YouTube Live Chat Poller (Innertube, zero dependencies)
   ═══════════════════════════════════════════════════════ */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const chatSessions = new Map();
let activeStream = { videoId: '', streamUrl: '', updatedAt: '' };

function extractYouTubeVideoId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    const v = u.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const parts = u.pathname.split('/').filter(Boolean);
    if (host === 'youtu.be' && parts[0] && /^[A-Za-z0-9_-]{6,20}$/.test(parts[0])) return parts[0];
    if (host.endsWith('youtube.com')) {
      for (const prefix of ['live', 'embed', 'shorts', 'v', 'video']) {
        const idx = parts.indexOf(prefix);
        if (idx !== -1 && parts[idx + 1] && /^[A-Za-z0-9_-]{6,20}$/.test(parts[idx + 1])) return parts[idx + 1];
      }
    }
  } catch {}
  return '';
}

async function loadStreamConfig() {
  try {
    const parsed = JSON.parse(await readFile(STREAM_CONFIG_PATH, 'utf8'));
    const videoId = extractYouTubeVideoId(parsed?.videoId || parsed?.streamUrl || '');
    if (videoId) {
      activeStream = {
        videoId,
        streamUrl: parsed?.streamUrl || `https://www.youtube.com/watch?v=${videoId}`,
        updatedAt: parsed?.updatedAt || '',
      };
    }
  } catch {}
}

loadStreamConfig();

/* ═══════════════════════════════════════════════════════
   Recording State API (Control Deck <-> Overlays)
   ═══════════════════════════════════════════════════════ */
const RECORDING_META_KEYS = [
  'title',
  'subtitle',
  'tag',
  'episode',
  'outroTitle',
  'outroSub',
  'topic',
  'accent',
];

let recordingState = {
  title: 'building in public',
  subtitle: "a closer look at what we're shipping next",
  tag: 'DEVLOG',
  episode: '01',
  outroTitle: 'thanks for watching',
  outroSub: 'subscribe & catch the next build',
  topic: '@yvm204',
  accent: 'ember',
  triggerSeq: 0,
  trigger: null,
};

async function loadRecordingConfig() {
  try {
    const parsed = JSON.parse(await readFile(RECORDING_CONFIG_PATH, 'utf8'));
    if (parsed && typeof parsed === 'object') {
      for (const k of RECORDING_META_KEYS) {
        if (typeof parsed[k] === 'string') {
          recordingState[k] = parsed[k];
        }
      }
    }
  } catch {}
}

async function saveRecordingConfig() {
  const meta = {};
  for (const k of RECORDING_META_KEYS) {
    meta[k] = recordingState[k];
  }
  await writeFile(RECORDING_CONFIG_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf8');
}

loadRecordingConfig();

function extractTextRuns(runs) {
  if (!Array.isArray(runs)) return [];
  const out = [];
  for (const r of runs) {
    if (typeof r?.text === 'string') {
      out.push({ type: 'text', text: r.text });
    } else if (r?.emoji) {
      const thumb = r.emoji.image?.thumbnails?.at(-1)?.url || '';
      const label = r.emoji.shortcuts?.[0] || r.emoji.emojiId || '';
      if (thumb) out.push({ type: 'emoji', url: thumb, alt: label });
      else if (label) out.push({ type: 'text', text: label });
    }
  }
  return out;
}

function formatTime(usecStr) {
  const ms = usecStr ? Math.floor(Number(usecStr) / 1000) : Date.now();
  const d = new Date(Number.isFinite(ms) && ms > 0 ? ms : Date.now());
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function parseChatAction(action) {
  const item = action?.addChatItemAction?.item;
  if (!item) return null;

  const textR = item.liveChatTextMessageRenderer;
  const paidR = item.liveChatPaidMessageRenderer;
  const memR = item.liveChatMembershipItemRenderer;
  const r = textR || paidR || memR;
  if (!r || !r.id) return null;

  const badges = (r.authorBadges || []).map((b) => b?.liveChatAuthorBadgeRenderer?.tooltip || '').join(' ').toLowerCase();
  const iconTypes = (r.authorBadges || []).map((b) => b?.liveChatAuthorBadgeRenderer?.icon?.iconType || '');
  const isOwner = iconTypes.includes('OWNER') || badges.includes('owner');
  const isMod = iconTypes.includes('MODERATOR') || badges.includes('moderator');
  const isMember = badges.includes('member') || Boolean((r.authorBadges || []).some((b) => b?.liveChatAuthorBadgeRenderer?.customThumbnail));

  let runs = extractTextRuns(r.message?.runs);
  if (memR && runs.length === 0) {
    runs = extractTextRuns(memR.headerSubtext?.runs || memR.headerPrimaryText?.runs || [{ text: 'joined as a member!' }]);
  }
  const amount = paidR?.purchaseAmountText?.simpleText || '';
  if (runs.length === 0 && !amount) return null;

  return {
    id: r.id,
    author: r.authorName?.simpleText || 'viewer',
    avatar: r.authorPhoto?.thumbnails?.[0]?.url || '',
    runs,
    time: formatTime(r.timestampUsec),
    isOwner,
    isMod,
    isMember,
    amount,
    kind: paidR ? 'superchat' : (memR ? 'member' : 'text'),
  };
}

function findContinuation(obj) {
  const conts = obj?.continuationContents?.liveChatContinuation?.continuations;
  if (!Array.isArray(conts)) return { token: null, timeoutMs: 3000 };
  for (const c of conts) {
    const data = c.invalidationContinuationData || c.timedContinuationData || c.reloadContinuationData;
    if (data?.continuation) {
      return {
        token: data.continuation,
        timeoutMs: Math.max(1200, Math.min(5000, Number(data.timeoutMs) || 2000)),
      };
    }
  }
  return { token: null, timeoutMs: 4000 };
}

function getOrCreateChatSession(videoId) {
  let s = chatSessions.get(videoId);
  if (s) {
    s.lastAccess = Date.now();
    return s;
  }
  s = {
    videoId,
    status: 'connecting',
    apiKey: null,
    clientVersion: '2.20250101.00.00',
    continuation: null,
    messages: [],
    seen: new Set(),
    lastAccess: Date.now(),
    timer: null,
    stopped: false,
  };
  chatSessions.set(videoId, s);

  const pushMessage = (msg) => {
    if (!msg || s.seen.has(msg.id)) return;
    s.seen.add(msg.id);
    s.messages.push(msg);
    if (s.messages.length > 60) {
      const removed = s.messages.shift();
      if (removed) s.seen.delete(removed.id);
    }
  };

  const bootstrap = async () => {
    try {
      const res = await fetch(`https://www.youtube.com/live_chat?is_popout=1&v=${encodeURIComponent(videoId)}`, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const keyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
      const verMatch = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/);
      const contMatch = html.match(/"continuation":"([^"]+)"/);
      if (keyMatch) s.apiKey = keyMatch[1];
      if (verMatch) s.clientVersion = verMatch[1];
      if (contMatch) {
        s.continuation = contMatch[1];
        s.status = 'live';
      } else {
        s.status = 'waiting';
      }

      // Also parse any initial messages embedded in ytInitialData
      const initMatch = html.match(/window\["ytInitialData"\]\s*=\s*(\{.+?\});\s*<\/script>/s)
        || html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
      if (initMatch) {
        try {
          const data = JSON.parse(initMatch[1]);
          const actions = data?.continuationContents?.liveChatContinuation?.actions || [];
          for (const a of actions) pushMessage(parseChatAction(a));
          const c = findContinuation(data);
          if (c.token) { s.continuation = c.token; s.status = 'live'; }
        } catch {}
      }
    } catch {
      s.status = 'waiting';
    }
  };

  const poll = async () => {
    if (s.stopped) return;
    // Stop polling if no OBS scene has asked for this videoId in 2 minutes
    if (Date.now() - s.lastAccess > 120_000) {
      s.stopped = true;
      chatSessions.delete(videoId);
      return;
    }

    let nextDelay = 2500;
    if (!s.apiKey || !s.continuation) {
      await bootstrap();
      nextDelay = s.continuation ? 1500 : 8000;
    } else {
      try {
        const res = await fetch(`https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${encodeURIComponent(s.apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
          body: JSON.stringify({
            context: { client: { clientName: 'WEB', clientVersion: s.clientVersion } },
            continuation: s.continuation,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const actions = data?.continuationContents?.liveChatContinuation?.actions || [];
        for (const a of actions) pushMessage(parseChatAction(a));
        const c = findContinuation(data);
        if (c.token) {
          s.continuation = c.token;
          s.status = 'live';
          nextDelay = c.timeoutMs;
        } else {
          s.continuation = null;
          s.status = 'waiting';
          nextDelay = 6000;
        }
      } catch {
        s.continuation = null;
        s.status = 'waiting';
        nextDelay = 5000;
      }
    }
    if (!s.stopped) s.timer = setTimeout(poll, nextDelay);
  };

  poll();
  return s;
}

/* ═══════════════════════════════════════════════════════
   Windows Now Playing Watcher (GSMTC via PowerShell WinRT)
   ═══════════════════════════════════════════════════════ */
let currentTrack = null;
let currentArt = null;
let currentArtType = 'image/png';
let artVersion = '';
let mediaProc = null;

function sniffImageMime(buf) {
  if (!buf || buf.length < 4) return 'image/png';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return 'image/png';
}

function startWindowsMediaWatcher() {
  if (process.platform !== 'win32') return;
  const scriptPath = join(ROOT, 'now-playing', 'win-media.ps1');
  mediaProc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

  let buf = '';
  mediaProc.stdout.setEncoding('utf8');
  mediaProc.stdout.on('data', (chunk) => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      try {
        const data = JSON.parse(line);
        if (!data || !data.title) {
          currentTrack = null;
          currentArt = null;
          continue;
        }
        if (data.artChanged) {
          if (data.artBase64) {
            currentArt = Buffer.from(data.artBase64, 'base64');
            currentArtType = sniffImageMime(currentArt);
            artVersion = String(Date.now());
          } else {
            currentArt = null;
            artVersion = '';
          }
        }
        currentTrack = {
          status: data.status || 'Stopped',
          title: data.title,
          artist: data.artist || '',
          art: currentArt ? `/art?v=${artVersion}` : '',
        };
      } catch {}
    }
  });

  mediaProc.on('exit', () => {
    mediaProc = null;
    setTimeout(startWindowsMediaWatcher, 5000);
  });
}

startWindowsMediaWatcher();
process.on('exit', () => { try { mediaProc?.kill(); } catch {} });
process.on('SIGINT', () => { try { mediaProc?.kill(); } catch {} process.exit(0); });
process.on('SIGTERM', () => { try { mediaProc?.kill(); } catch {} process.exit(0); });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, app: 'yashas-obs-scenes', port: PORT }));
  }

  if (url.pathname === '/now-playing') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(currentTrack));
  }

  if (url.pathname === '/art') {
    if (!currentArt) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': currentArtType,
      'Content-Length': String(currentArt.length),
      'Cache-Control': 'no-store',
    });
    return res.end(currentArt);
  }

  if (url.pathname === '/api/recording') {
    if (req.method === 'POST') {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 32768) break;
      }
      try {
        const payload = JSON.parse(body || '{}');
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
        for (const k of RECORDING_META_KEYS) {
          if (payload[k] !== undefined && payload[k] !== null) {
            recordingState[k] = String(payload[k]);
          }
        }
        if (payload.trigger && typeof payload.trigger === 'object' && !Array.isArray(payload.trigger)) {
          recordingState.triggerSeq += 1;
          recordingState.trigger = {
            ...payload.trigger,
            firedAt: Date.now(),
          };
        }
        await saveRecordingConfig();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify(recordingState));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(recordingState));
  }

  if (url.pathname === '/api/stream') {
    if (req.method === 'POST') {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384) break;
      }
      try {
        const parsed = JSON.parse(body || '{}');
        const videoId = extractYouTubeVideoId(parsed.videoId || parsed.url || parsed.streamUrl || '');
        if (!videoId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ ok: false, error: 'Invalid YouTube link or video ID' }));
        }
        activeStream = {
          videoId,
          streamUrl: parsed.streamUrl || `https://www.youtube.com/watch?v=${videoId}`,
          updatedAt: new Date().toISOString(),
        };
        await writeFile(STREAM_CONFIG_PATH, JSON.stringify(activeStream, null, 2) + '\n', 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify({ ok: true, ...activeStream }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
      }
    }
    await loadStreamConfig();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(activeStream));
  }

  if (url.pathname === '/api/chat') {
    const explicit = (url.searchParams.get('v') || '').trim();
    const fallback = (url.searchParams.get('fallback') || '').trim();
    if (!explicit && !activeStream.videoId) await loadStreamConfig();
    const v = explicit || activeStream.videoId || fallback;
    if (!v || !/^[A-Za-z0-9_-]{6,20}$/.test(v)) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ status: 'offline', videoId: '', messages: [] }));
    }
    const session = getOrCreateChatSession(v);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    return res.end(JSON.stringify({
      status: session.status,
      videoId: session.videoId,
      messages: session.messages,
    }));
  }

  let filePath = resolve(ROOT, '.' + decodeURIComponent(url.pathname));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, 'index.html');
    const body = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const base = `http://127.0.0.1:${PORT}`;
  console.log(`OBS Scenes Server running at ${base}/`);
  for (const s of [
    'starting-soon',
    'be-right-back',
    'stream-ended',
    'chat',
    'webcam-overlay',
    'transitions',
    'recording/intro',
    'recording/talking-head',
    'recording/lower-third',
    'recording/split',
    'recording/outro',
    'recording/deck',
  ]) {
    console.log(`  • ${s.padEnd(23)} ${base}/${s}/`);
  }
});
