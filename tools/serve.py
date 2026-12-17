from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote


class Static(SimpleHTTPRequestHandler):
    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        if any(part.startswith('.') for part in path.split('/')):
            return self.send_error(404)
        return super().send_head()

    def list_directory(self):
        return self.send_error(404)


ThreadingHTTPServer(('127.0.0.1', 4196), Static).serve_forever()
