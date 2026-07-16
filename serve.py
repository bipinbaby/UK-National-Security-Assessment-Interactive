#!/usr/bin/env python
"""Dev server for Voxel Earth.

Same as `python -m http.server 3000` but sends no-cache headers so
ES-module edits show up on reload instead of being served stale from
the browser cache.
"""
import http.server
import os

PORT = 3010

# Serve files from this script's directory regardless of where it's launched.
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


# ThreadingHTTPServer (like `python -m http.server`) so keep-alive
# connections don't block parallel subresource requests.
http.server.ThreadingHTTPServer.allow_reuse_address = True
with http.server.ThreadingHTTPServer(("", PORT), NoCacheHandler) as httpd:
    print(f"Voxel Earth dev server (no-cache) on http://localhost:{PORT}")
    httpd.serve_forever()
