import hashlib
import io
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from .__main__ import extract, main


class SourceIdentityTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.pdf = Path(directory.name) / "guide.pdf"
        self.pdf.write_bytes(b"%PDF-test")
        self.meta = {"source": {"sha256": hashlib.sha256(self.pdf.read_bytes()).hexdigest(), "pages": 1}}
        self.parser = Mock()
        self.parser.detect.return_value = True
        self.parser.parse.return_value = [{"key": "AT7"}]
        parsers = patch("extractor.layouts.PARSERS", [self.parser])
        parsers.start()
        self.addCleanup(parsers.stop)

    def test_wrong_hash_stops_before_reading_pages(self):
        self.pdf.write_bytes(b"%PDF-other")
        with patch("extractor.layouts.pdf_pages") as pages:
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                extract(self.pdf, self.meta)
            pages.assert_not_called()
        self.parser.detect.assert_not_called()
        self.parser.parse.assert_not_called()

    def test_wrong_page_count_stops_before_parsing(self):
        with patch("extractor.layouts.pdf_pages", return_value=["one", "two"]):
            with self.assertRaisesRegex(ValueError, "page count"):
                extract(self.pdf, self.meta)
        self.parser.detect.assert_not_called()
        self.parser.parse.assert_not_called()

    def test_matching_document_is_parsed(self):
        with patch("extractor.layouts.pdf_pages", return_value=["one"]):
            self.assertEqual(extract(self.pdf, self.meta), {"guide": self.meta, "requirements": [{"key": "AT7"}]})
        self.parser.detect.assert_called_once_with(["one"])
        self.parser.parse.assert_called_once_with(["one"])


class ErrorMessageTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.pdf = Path(directory.name) / "guide.pdf"
        self.pdf.write_bytes(b"%PDF-test")
        self.meta = Path(directory.name) / "guide.json"
        source = {"sha256": hashlib.sha256(self.pdf.read_bytes()).hexdigest(), "pages": 1}
        self.meta.write_text(json.dumps({"guide": {"source": source}}))

    def run_extract(self):
        with patch("sys.argv", ["extractor", "extract", str(self.pdf), "--meta", str(self.meta)]), \
             patch("sys.stderr", new_callable=io.StringIO) as stderr, \
             self.assertRaises(SystemExit) as stop:
            main()
        return stop.exception.code, stderr.getvalue()

    def test_unknown_layout_names_the_pdf(self):
        with patch("extractor.layouts.pdf_pages", return_value=["one"]), patch("extractor.layouts.PARSERS", []):
            self.assertEqual(self.run_extract(), (1, f"extractor: {self.pdf}: guide layout not recognised\n"))

    def test_empty_requirements_name_the_pdf(self):
        parser = Mock()
        parser.detect.return_value = True
        parser.parse.return_value = []
        with patch("extractor.layouts.pdf_pages", return_value=["one"]), \
             patch("extractor.layouts.PARSERS", [parser]):
            self.assertEqual(self.run_extract(), (
                1, f"extractor: {self.pdf}: no requirement could be read from the tables of this guide\n"
            ))
        parser.detect.assert_called_once_with(["one"])
        parser.parse.assert_called_once_with(["one"])

    def test_pdftotext_failures_have_no_traceback(self):
        failures = {
            "pdftotext took too long": subprocess.TimeoutExpired("pdftotext", 60),
            "not a readable PDF": subprocess.CalledProcessError(1, "pdftotext"),
        }
        for message, failure in failures.items():
            with self.subTest(message), patch("extractor.layouts.pdf_pages", side_effect=failure):
                self.assertEqual(self.run_extract(), (1, f"extractor: {self.pdf}: {message}\n"))


if __name__ == "__main__":
    unittest.main()
