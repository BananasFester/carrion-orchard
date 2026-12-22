#!/usr/bin/env python3
"""Serve the game locally.

    python serve.py          this computer only:  http://localhost:8000
    python serve.py --lan    also your phone on the same Wi-Fi
    python serve.py 9000     another port

The game uses JavaScript modules, so opening index.html straight from disk will not work.
"""
import functools
import http.server
import os
import socket
import sys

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
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')  # always load the latest edit
        super().end_headers()

    def send_head(self):
        if any(part.startswith('.') for part in self.path.split('?')[0].split('/') if part):
            self.send_error(404)  # keep .git and friends private
            return None
        return super().send_head()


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
