#!/usr/bin/env node
// Zero-dependency local HTTP server for all OBS Browser Source scenes.
// Includes /api/chat?v=<youtubeVideoId> live chat proxy (no API key required).
// Run: node serve.mjs
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT || 8765);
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

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/now-playing') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end('null');
  }

  if (url.pathname === '/api/chat') {
    const v = (url.searchParams.get('v') || '').trim();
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
  for (const s of ['starting-soon', 'be-right-back', 'stream-ended', 'chat', 'webcam-overlay', 'transitions']) {
    console.log(`  • ${s.padEnd(15)} ${base}/${s}/`);
  }
});
