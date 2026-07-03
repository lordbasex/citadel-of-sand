#!/usr/bin/env python3
"""Dev server for Citadel of Sand: static files with caching disabled,
so edits are always picked up on reload. Usage: python3 serve.py [port]"""
import base64
import http.server
import json
import os
import re
import sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    # the game POSTs uncaught browser errors here (see js/main.js);
    # they are appended to error.log for live debugging
    def do_POST(self):
        if self.path == '/log':
            n = int(self.headers.get('Content-Length', 0) or 0)
            data = self.rfile.read(n).decode('utf-8', 'replace')
            with open('error.log', 'a') as f:
                f.write(data.rstrip('\n') + '\n')
            self.send_response(204)
            self.end_headers()
        elif self.path == '/shot':
            # dev tooling: the page POSTs rendered level screenshots here
            n = int(self.headers.get('Content-Length', 0) or 0)
            payload = json.loads(self.rfile.read(n).decode('utf-8'))
            name = re.sub(r'[^a-zA-Z0-9_.-]', '', payload['name'])
            data = payload['data'].split(',', 1)[1]
            os.makedirs('screenshots', exist_ok=True)
            with open(os.path.join('screenshots', name), 'wb') as f:
                f.write(base64.b64decode(data))
            self.send_response(204)
            self.end_headers()
        else:
            self.send_response(404)
            self.end_headers()


print(f'Citadel of Sand → http://localhost:{PORT}')
http.server.ThreadingHTTPServer(('', PORT), NoCacheHandler).serve_forever()
