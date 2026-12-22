"""Loopback-only static host. Do not serve backups or Git metadata."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import mimetypes

ROOT = Path(__file__).resolve().parent
FILES = {"index.html", "style.css", "app.js", "control.js", "default.js",
         "device.js", "README.md", "firmware/keyball_keyball39_studio.hex", "firmware/keyball_keyball39_orbitlite.hex"}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = urlsplit(self.path).path[1:] or "index.html"
        if name not in FILES or self.headers.get("Host") not in (
            "127.0.0.1:3939", "localhost:3939"
        ):
            self.send_error(404)
            return
        data = (ROOT / name).read_bytes()
        self.send_response(200)
        mime = mimetypes.guess_type(name)[0] or "application/octet-stream"
        if name.endswith(".js"):
            mime = "text/javascript"
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Permissions-Policy", "hid=(self)")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    print("Orbit    http://127.0.0.1:3939/    Ctrl+C to stop", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 3939), Handler).serve_forever()
