#!/usr/bin/env python3
"""Serve all OBS scenes and Zen's current media on localhost."""
import importlib.util
import json
import mimetypes
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('now_playing', HERE / 'now-playing/now-playing.py')
now_playing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(now_playing)


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/art':
            return self.art()
        if path == '/now-playing':
            return self.now_playing()
        return super().do_GET()

    def now_playing(self):
        try:
            track = now_playing.current_track()
            data = dict(zip(('status', 'title', 'artist', 'art'), track)) if track else None
        except (subprocess.SubprocessError, OSError, ValueError, KeyError):
            data = None
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def art(self):
        try:
            track = now_playing.current_track()
            url = urlsplit(track[3] if track else '')
            path = Path(unquote(url.path)).resolve()
            cache = (Path.home() / '.zen/firefox-mpris').resolve()
            if url.scheme != 'file' or url.netloc or not path.is_relative_to(cache):
                raise ValueError('Invalid artwork path')
            body = path.read_bytes()
        except (subprocess.SubprocessError, OSError, ValueError, KeyError):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(path.name)[0] or 'application/octet-stream')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    base = 'http://127.0.0.1:8765'
    print(f'OBS Scenes Server: {base}/', flush=True)
    for scene in ('starting-soon', 'be-right-back', 'stream-ended', 'chat', 'webcam-overlay', 'transitions'):
        print(f'  • {scene:15s} {base}/{scene}/', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8765), partial(Handler, directory=str(HERE))).serve_forever()
