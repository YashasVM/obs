# OBS Streaming Assets

Collection of OBS Browser Source scenes, looping stream screens, and streaming utilities.

## Contents

- `starting-soon/` — 96s 1080p60 looping "Starting Soon" scene (`index.html`, `serve.py`, `render.mjs`, `thumbnail.png`)
- `be-right-back/` — 96s 1080p60 looping "Be Right Back" intermission scene with away timer, Now Playing, and YouTube live chat (`index.html`)
- `stream-ended/` — 96s 1080p60 looping "Stream Ended" sign-off scene with prominent follow links, Now Playing, and chat (`index.html`)
- `chat/` — 1080p "Just Chatting" scene with 16:9 camera frame (supports `?cutout=1`), live chat panel, Now Playing dock, and ticker (`index.html`)
- `webcam-overlay/` — Transparent 16:9 facecam frame overlay with animated Liquid Chrome & Ember perimeter bezel (`index.html`)
- `recording/` — Dedicated YouTube/video recording scenes: `intro/`, `talking-head/` (supports `?cutout=1`), `lower-third/`, and `outro/`
- `transitions/` — OBS Stinger Transition Studio with 3 transitions (GitHub Dot Tsunami, Fluted Glass Sweep, Diagonal Commit Surge), synthesized Web Audio SFX, and 1-click transparent `.webm` / `.wav` export (`index.html`)
- `portwatch-race/` — Live PortWatch VI `#race` leaderboard OBS Browser Source (`index.html`)
- `now-playing/` — Desktop "Now Playing" reader for Zen media (`now-playing.py`, used by `serve.py`)
- `go-live.bat` — One-click stream launcher (sets active YouTube stream, starts `serve.mjs`, launches OBS with the `yashas Stream HQ` collection)
- `record.bat` — One-click recording launcher (starts `serve.mjs`, launches OBS with the `yashas Record HQ` collection and `Screen + Cam` scene)

## Quick Start

Use the one-click launchers (`go-live.bat` for streaming, `record.bat` for recording), or run the unified scene server manually:

```bash
node serve.mjs
# or with Python + Zen Now Playing:
python serve.py
```

Then add OBS **Browser** sources pointing to:
- `http://127.0.0.1:8799/starting-soon/` (1920×1080)
- `http://127.0.0.1:8799/be-right-back/` (1920×1080)
- `http://127.0.0.1:8799/stream-ended/` (1920×1080)
- `http://127.0.0.1:8799/chat/?cutout=1` (1920×1080 — transparent cutout above webcam)
- `http://127.0.0.1:8799/webcam-overlay/` (1280×720 or 640×360 — transparent; add `?compact=1` for small corner cams)
- `http://127.0.0.1:8799/recording/intro/` (1920×1080 — video intro)
- `http://127.0.0.1:8799/recording/talking-head/?cutout=1` (1920×1080 — transparent cutout frame for talking head)
- `http://127.0.0.1:8799/recording/lower-third/` (1920×1080 — toggleable lower-third overlay)
- `http://127.0.0.1:8799/recording/outro/` (1920×1080 — video outro)
- Open `http://127.0.0.1:8799/transitions/` in Edge/Chrome to preview and export transparent `.webm` OBS Stingers with embedded SFX.
