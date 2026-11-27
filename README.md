# OBS Streaming Assets

Collection of OBS Browser Source scenes, looping stream screens, and streaming utilities.

## Contents

- `starting-soon/` — 96s 1080p60 looping "Starting Soon" scene (`index.html`, `serve.py`, `render.mjs`, `thumbnail.png`)
- `be-right-back/` — 96s 1080p60 looping "Be Right Back" intermission scene with away timer, Now Playing, and YouTube live chat (`index.html`)
- `stream-ended/` — 96s 1080p60 looping "Stream Ended" sign-off scene with prominent follow links, Now Playing, and chat (`index.html`)
- `chat/` — 1080p "Just Chatting" scene with 16:9 camera frame (supports `?cutout=1`), live chat panel, Now Playing dock, and ticker (`index.html`)
- `webcam-overlay/` — Transparent 16:9 facecam frame overlay with animated Liquid Chrome & Ember perimeter bezel (`index.html`)
- `transitions/` — OBS Stinger Transition Studio with 3 transitions (GitHub Dot Tsunami, Fluted Glass Sweep, Diagonal Commit Surge), synthesized Web Audio SFX, and 1-click transparent `.webm` / `.wav` export (`index.html`)
- `portwatch-race/` — Live PortWatch VI `#race` leaderboard OBS Browser Source (`index.html`)
- `now-playing/` — Desktop "Now Playing" reader for Zen media (`now-playing.py`, used by `serve.py`)

## Quick Start

Run the unified scene server:

```bash
node serve.mjs
# or with Python + Zen Now Playing:
python serve.py
```

Then add OBS **Browser** sources pointing to:
- `http://127.0.0.1:8765/starting-soon/` (1920×1080)
- `http://127.0.0.1:8765/be-right-back/` (1920×1080)
- `http://127.0.0.1:8765/stream-ended/` (1920×1080)
- `http://127.0.0.1:8765/chat/?cutout=1` (1920×1080 — transparent cutout above webcam)
- `http://127.0.0.1:8765/webcam-overlay/` (1280×720 or 640×360 — transparent; add `?compact=1` for small corner cams)
- Open `http://127.0.0.1:8765/transitions/` in Edge/Chrome to preview and export transparent `.webm` OBS Stingers with embedded SFX.
