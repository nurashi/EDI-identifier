from . import ecs, spec
from .model import pdf_pages

PARSERS = [ecs, spec]


class UnknownLayout(ValueError):
    pass


def parse(pages):
    for parser in PARSERS:
        if parser.detect(pages):
            return parser.parse(pages)
    raise UnknownLayout("guide layout not recognised")


def read(path, page_count=None):
    pages = pdf_pages(path)
    if page_count is not None and len(pages) != page_count:
        raise ValueError(f"PDF page count is {len(pages)}, the guide metadata says {page_count}")
    return pages, parse(pages)
