# OBS Streaming & Recording Suite

> **Live Demo:** [**yash0.in/obs**](https://yash0.in/obs)  
> **One `.bat` file. Everything ready.**  
> Double-click **`go-live.bat`** (or **`record.bat`**) — it automatically installs the OBS scene collections, updates your YouTube live chat link across every scene, starts the zero-dependency local scene server, and launches OBS Studio straight into the right collection and scene.

![Starting Soon Scene](previews/starting-soon.png)

---

## One-Click Launch (No Manual Setup)

| Double-Click | What Happens Automatically |
| :--- | :--- |
| **`go-live.bat`** | 1. Prompts for your YouTube stream link or video ID (or press Enter to reuse the last one).<br>2. Updates live chat across **Starting Soon**, **Just Chatting**, **Be Right Back**, and **Stream Ended**.<br>3. Installs `yashas Stream HQ` into OBS if missing.<br>4. Starts the local scene server (`serve.mjs` on `http://127.0.0.1:8799`).<br>5. Launches OBS Studio with **`yashas Stream HQ`** on **`Starting Soon`**. |
| **`record.bat`** | 1. Starts the local scene server (`serve.mjs`).<br>2. Opens the **Recording Control Deck** (`http://127.0.0.1:8799/recording/deck/`).<br>3. Launches OBS Studio with **`yashas Record HQ`** on **`Screen + Cam`**. |
| **`go-live-irl.bat`** | Launches the OpenStream IRL 1440p30 profile via `obs-launcher.mjs`. |

---

## Streaming Scenes (`yashas Stream HQ`)

| Starting Soon | Just Chatting |
| :---: | :---: |
| ![Starting Soon](previews/starting-soon.png) | ![Just Chatting](previews/just-chatting.png) |
| 96s 1080p60 looping countdown + live YouTube chat | 16:9 transparent camera cutout, live chat, Now Playing & ticker |

| Be Right Back | Stream Ended |
| :---: | :---: |
| ![Be Right Back](previews/be-right-back.png) | ![Stream Ended](previews/stream-ended.png) |
| Intermission scene with away timer, Now Playing & chat | Sign-off screen with follow links, Now Playing & chat |

---

## Stinger Transitions

Three pre-rendered transparent `.webm` stingers with embedded SFX, plus an interactive browser studio at `http://127.0.0.1:8799/transitions/` to preview and export new ones.

| GitHub Dot Tsunami | Fluted Glass Sweep | Diagonal Commit Surge |
| :---: | :---: | :---: |
| <video src="transitions/renders/yashas-tsunami-stinger.webm" controls muted loop width="280"></video><br>[`yashas-tsunami-stinger.webm`](transitions/renders/yashas-tsunami-stinger.webm) | <video src="transitions/renders/yashas-fluted-wipe-stinger.webm" controls muted loop width="280"></video><br>[`yashas-fluted-wipe-stinger.webm`](transitions/renders/yashas-fluted-wipe-stinger.webm) | <video src="transitions/renders/yashas-ember-surge-stinger.webm" controls muted loop width="280"></video><br>[`yashas-ember-surge-stinger.webm`](transitions/renders/yashas-ember-surge-stinger.webm) |

---

## Browser Source URLs

All scenes are served locally on **`http://127.0.0.1:8799`** (`node serve.mjs` or `python serve.py` for Zen Now Playing):

| Scene / Overlay | URL | Resolution |
| :--- | :--- | :---: |
| **Starting Soon** | `http://127.0.0.1:8799/starting-soon/` | `1920×1080` |
| **Just Chatting** | `http://127.0.0.1:8799/chat/?cutout=1` | `1920×1080` |
| **Be Right Back** | `http://127.0.0.1:8799/be-right-back/` | `1920×1080` |
| **Stream Ended** | `http://127.0.0.1:8799/stream-ended/` | `1920×1080` |
| **Webcam Overlay** | `http://127.0.0.1:8799/webcam-overlay/` | `1280×720` / `640×360` |
| **Recording — Intro** | `http://127.0.0.1:8799/recording/intro/` | `1920×1080` |
| **Recording — Talking Head** | `http://127.0.0.1:8799/recording/talking-head/?cutout=1` | `1920×1080` |
| **Recording — Lower Third** | `http://127.0.0.1:8799/recording/lower-third/` | `1920×1080` |
| **Recording — Outro** | `http://127.0.0.1:8799/recording/outro/` | `1920×1080` |
| **PortWatch Race** | `http://127.0.0.1:8799/portwatch-race/` | `1920×1080` |
| **Transition Studio** | `http://127.0.0.1:8799/transitions/` | Browser |

---

## Project Structure

```text
OBS/
├── go-live.bat              # One-click stream launcher (scenes + chat + server + OBS)
├── record.bat               # One-click recording launcher (deck + server + OBS)
├── go-live-irl.bat          # OpenStream IRL launcher
├── serve.mjs                # Zero-dependency Node.js scene server & YouTube Live Chat proxy
├── serve.py                 # Python scene server + Zen Now Playing reader
├── set-stream.mjs           # Interactive YouTube stream ID updater (.stream-config.json)
├── obs-scenes/              # Exported OBS scene collections (Stream HQ & Record HQ)
├── previews/                # Scene preview screenshots
├── starting-soon/           # Starting Soon scene
├── chat/                    # Just Chatting scene
├── be-right-back/           # Be Right Back scene
├── stream-ended/            # Stream Ended scene
├── webcam-overlay/          # Transparent facecam bezel overlay
├── recording/               # Recording Control Deck + intro/talking-head/lower-third/outro
├── transitions/             # Stinger Transition Studio + renders/*.webm
├── portwatch-race/          # Live PortWatch VI #race leaderboard overlay
├── now-playing/             # Desktop Now Playing reader
└── shared/                  # Shared styles and assets
```
