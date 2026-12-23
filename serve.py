#!/usr/bin/env python3
"""Serve the game locally.

    python serve.py          this computer only:  http://localhost:8000
    python serve.py --lan    also your phone on the same Wi-Fi
    python serve.py 9000     another port

The game uses JavaScript modules, so opening index.html straight from disk will not work.
"""
import functools
import http.server
import io
import os
import re
import socket
import sys
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    # set the types ourselves: some Windows machines serve .js as plain text, which browsers refuse
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.glb': 'model/gltf-binary',
        '.png': 'image/png',
        '.mp3': 'audio/mpeg',
        '.json': 'application/json',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')  # always load the latest edit
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_head(self):
        if any(part.startswith('.') for part in unquote(self.path.split('?')[0]).split('/')):
            self.send_error(404)  # keep .git and friends private
            return None
        file = self.translate_path(self.path)
        wanted = re.fullmatch(r'bytes=(\d+)-(\d*)', self.headers.get('Range', ''))
        if not wanted or not os.path.isfile(file):
            return super().send_head()
        # an iPhone asks for music in pieces, and plays nothing from a server that only sends whole files
        size = os.path.getsize(file)
        first, last = int(wanted[1]), min(int(wanted[2] or size), size - 1)
        if first > last:
            self.send_error(416)
            return None
        with open(file, 'rb') as f:
            f.seek(first)
            piece = f.read(last - first + 1)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(file))
        self.send_header('Content-Range', f'bytes {first}-{last}/{size}')
        self.send_header('Content-Length', str(len(piece)))
        self.end_headers()
        return io.BytesIO(piece)


def lan_ip():
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(('10.255.255.255', 1))  # no data is sent; this only picks the network card
        return probe.getsockname()[0]
    except OSError:
        return None
    finally:
        probe.close()


def main():
    args = sys.argv[1:]
    lan = '--lan' in args
    ports = [int(a) for a in args if a.isdigit()]
    port = ports[0] if ports else 8000
    handler = functools.partial(Handler, directory=ROOT)
    with http.server.ThreadingHTTPServer(('0.0.0.0' if lan else '127.0.0.1', port), handler) as server:
        print(f'On this computer:  http://localhost:{port}')
        ip = lan_ip() if lan else None
        if ip:
            print(f'On your phone:     http://{ip}:{port}   (same Wi-Fi)')
        print('Press Ctrl+C to stop.')
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
