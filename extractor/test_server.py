import json
import socket
import subprocess
import threading
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest.mock import Mock, patch

from .layouts import UnknownLayout
from .server import Handler


class QuietHandler(Handler):
    def log_message(self, *args):
        pass


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, body=None):
        connection = HTTPConnection(*self.server.server_address, timeout=5)
        self.addCleanup(connection.close)
        connection.request(method, path, body)
        response = connection.getresponse()
        return response.status, json.loads(response.read())

    def test_health(self):
        self.assertEqual(self.request("GET", "/healthz"), (200, {"status": "ok"}))

    def test_returns_pages_and_requirements(self):
        with patch("extractor.layouts.pdf_pages", return_value=["page one"]), \
             patch("extractor.layouts.parse", return_value=[{"key": "AT7"}]):
            status, body = self.request("POST", "/extract", b"%PDF")
        self.assertEqual(status, 200)
        self.assertEqual(body, {"pages": ["page one"], "requirements": [{"key": "AT7"}]})

    def test_unknown_layout_is_rejected(self):
        with patch("extractor.layouts.pdf_pages", return_value=["page"]), \
             patch("extractor.layouts.parse", side_effect=UnknownLayout("guide layout not recognised")):
            status, body = self.request("POST", "/extract", b"%PDF")
        self.assertEqual((status, body), (422, {"error": "guide layout not recognised"}))

    def test_empty_requirements_are_rejected(self):
        parser = Mock()
        parser.detect.return_value = True
        parser.parse.return_value = []
        with patch("extractor.layouts.pdf_pages", return_value=["page"]), \
             patch("extractor.layouts.PARSERS", [parser]):
            status, body = self.request("POST", "/extract", b"%PDF")
        self.assertEqual((status, body), (
            422, {"error": "no requirement could be read from the tables of this guide"}
        ))
        parser.detect.assert_called_once_with(["page"])
        parser.parse.assert_called_once_with(["page"])

    def test_unreadable_pdf_is_rejected(self):
        with patch("extractor.layouts.pdf_pages", side_effect=subprocess.CalledProcessError(1, "pdftotext")):
            status, body = self.request("POST", "/extract", b"not a pdf")
        self.assertEqual((status, body), (422, {"error": "file is not a readable PDF"}))

    def test_slow_pdf_is_not_called_unreadable(self):
        with patch("extractor.layouts.pdf_pages", side_effect=subprocess.TimeoutExpired("pdftotext", 60)):
            status, body = self.request("POST", "/extract", b"%PDF")
        self.assertEqual((status, body), (504, {"error": "PDF took too long to read"}))

    def test_unexpected_error_is_answered(self):
        with patch("extractor.layouts.pdf_pages", side_effect=UnicodeDecodeError("utf-8", b"\xff", 0, 1, "invalid start byte")):
            status, body = self.request("POST", "/extract", b"%PDF")
        self.assertEqual((status, body), (500, {"error": "extraction failed"}))

    def test_stalled_body_is_dropped(self):
        with patch.object(QuietHandler, "timeout", 0.2):
            with socket.create_connection(self.server.server_address, timeout=5) as client:
                client.sendall(b"POST /extract HTTP/1.1\r\nContent-Length: 100\r\n\r\n%PDF")
                self.assertEqual(client.recv(1024), b"")

    def test_large_pdf_is_rejected(self):
        with patch("extractor.server.MAX_PDF_BYTES", 3):
            status, _ = self.request("POST", "/extract", b"%PDF")
        self.assertEqual(status, 413)


if __name__ == "__main__":
    unittest.main()
