from . import ecs, spec

PARSERS = [ecs, spec]


class UnknownLayout(ValueError):
    pass


def parse(pages):
    for parser in PARSERS:
        if parser.detect(pages):
            return parser.parse(pages)
    raise UnknownLayout("guide layout not recognised")
