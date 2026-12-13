import json
import subprocess
import tempfile
import traceback
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .layouts import UnknownLayout, read

MAX_PDF_BYTES = 32 << 20


def read_upload(pdf):
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(pdf)
        f.flush()
        pages, requirements = read(f.name)
    return {"pages": pages, "requirements": requirements}


class Handler(BaseHTTPRequestHandler):
    timeout = 30

    def do_GET(self):
        if self.path != "/healthz":
            return self.fail(HTTPStatus.NOT_FOUND, "not found")
        self.reply(HTTPStatus.OK, {"status": "ok"})

    def do_POST(self):
        if self.path != "/extract":
            return self.fail(HTTPStatus.NOT_FOUND, "not found")
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal():
            return self.fail(HTTPStatus.LENGTH_REQUIRED, "Content-Length is required")
        if int(length) > MAX_PDF_BYTES:
            return self.fail(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "PDF is too large")
        pdf = self.rfile.read(int(length))
        try:
            document = read_upload(pdf)
        except subprocess.TimeoutExpired:
            return self.fail(HTTPStatus.GATEWAY_TIMEOUT, "PDF took too long to read")
        except subprocess.SubprocessError:
            return self.fail(HTTPStatus.UNPROCESSABLE_ENTITY, "file is not a readable PDF")
        except UnknownLayout as error:
            return self.fail(HTTPStatus.UNPROCESSABLE_ENTITY, str(error))
        except Exception:
            self.log_error("extraction failed\n%s", traceback.format_exc())
            return self.fail(HTTPStatus.INTERNAL_SERVER_ERROR, "extraction failed")
        self.reply(HTTPStatus.OK, document)

    def fail(self, status, message):
        self.reply(status, {"error": message})

    def reply(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def serve(port):
    ThreadingHTTPServer(("", port), Handler).serve_forever()
