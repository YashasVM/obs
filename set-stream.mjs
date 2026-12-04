#!/usr/bin/env node
// Interactive helper called by go-live.bat:
// 1. Prompts for a YouTube stream link or video ID (or reuses the saved one).
// 2. Saves it to .stream-config.json and notifies a running serve.mjs instance.
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const STREAM_CONFIG_PATH = join(ROOT, '.stream-config.json');

export function extractYouTubeVideoId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    const v = u.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const parts = u.pathname.split('/').filter(Boolean);
    if (host === 'youtu.be' && parts[0] && /^[A-Za-z0-9_-]{6,20}$/.test(parts[0])) {
      return parts[0];
    }
    if (host.endsWith('youtube.com')) {
      for (const prefix of ['live', 'embed', 'shorts', 'v', 'video']) {
        const idx = parts.indexOf(prefix);
        if (idx !== -1 && parts[idx + 1] && /^[A-Za-z0-9_-]{6,20}$/.test(parts[idx + 1])) {
          return parts[idx + 1];
        }
      }
    }
  } catch {}
  return '';
}

async function readSavedConfig() {
  try {
    return JSON.parse(await readFile(STREAM_CONFIG_PATH, 'utf8'));
  } catch {
    return { videoId: '', streamUrl: '', updatedAt: '' };
  }
}

async function notifyRunningServer(videoId, streamUrl) {
  try {
    const res = await fetch('http://127.0.0.1:8799/api/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId, streamUrl }),
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const prev = await readSavedConfig();
  let rawInput = process.argv.slice(2).join(' ').trim();

  if (!rawInput) {
    const rl = createInterface({ input, output });
    try {
      console.log('');
      if (prev.videoId) {
        console.log(`  Last stream: https://www.youtube.com/watch?v=${prev.videoId}`);
      }
      rawInput = (await rl.question('  Paste YouTube stream link or ID (Enter to keep last): ')).trim();
    } finally {
      rl.close();
    }
  }

  let videoId = '';
  let streamUrl = '';

  if (!rawInput) {
    if (!prev.videoId) {
      console.log('  No stream link provided — launching OBS without updating live chat.');
      return;
    }
    videoId = prev.videoId;
    streamUrl = prev.streamUrl || `https://www.youtube.com/watch?v=${videoId}`;
    console.log(`  Reusing stream ID: ${videoId}`);
  } else {
    videoId = extractYouTubeVideoId(rawInput);
    if (!videoId) {
      console.error(`  [!] Could not extract a YouTube video ID from: ${rawInput}`);
      console.error('      Supported: youtube.com/watch?v=..., youtube.com/live/..., youtu.be/..., studio.youtube.com/video/..., or 11-char ID.');
      process.exitCode = 1;
      return;
    }
    streamUrl = `https://www.youtube.com/watch?v=${videoId}`;
  }

  const config = { videoId, streamUrl, updatedAt: new Date().toISOString() };
  await writeFile(STREAM_CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf8');

  const serverNotified = await notifyRunningServer(videoId, streamUrl);

  console.log('');
  console.log(`  Stream ID  : ${videoId}`);
  console.log(`  Scenes chat: updated (Starting Soon, Just Chatting, BRB, Stream Ended)${serverNotified ? ' [live reloaded]' : ''}`);
  console.log('');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
