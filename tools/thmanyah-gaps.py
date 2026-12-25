#!/usr/bin/env python3
"""Works out which characters each Thmanyah family is left out of.

    python3 tools/thmanyah-gaps.py

The fonts answer a few visible characters with a glyph that has no outline.
A browser takes that for an answer and draws a gap, where another font
would have drawn the character. fonts.js therefore gives each family a
unicode-range that leaves those characters out, and this prints that range
from the .otf files in fonts/thmanyah/ and says whether fonts.js agrees.

Run it when Thmanyah publishes a new version of the fonts, before updating
the hashes in tools/package.py. Needs fontTools (pip install fonttools).
"""

import re
import sys
import unicodedata
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FAMILIES = {"MMX_THMANYAH_SANS": "thmanyahsans-*.otf", "MMX_THMANYAH_SERIF": "thmanyahseriftext-*.otf"}


def empty_by_nature(code):
    """Spaces, controls, format characters and variation selectors draw nothing in any font."""
    return unicodedata.category(chr(code)) in ("Zs", "Zl", "Zp", "Cc", "Cf") or 0xFE00 <= code <= 0xFE0F


def gaps(path):
    font = TTFont(path)
    glyphs = font.getGlyphSet()
    found = set()
    for code, glyph in font.getBestCmap().items():
        pen = BoundsPen(glyphs)
        glyphs[glyph].draw(pen)
        if pen.bounds is None and not empty_by_nature(code):
            found.add(code)
    return found


def all_but(codes):
    parts, start = [], 0
    for code in sorted(codes) + [0x110000]:
        if code > start:
            parts.append(f"U+{start:X}" if code - 1 == start else f"U+{start:X}-{code - 1:X}")
        start = code + 1
    return ", ".join(parts)


def main():
    script = (ROOT / "fonts.js").read_text(encoding="utf-8")
    agreed = True
    for constant, pattern in FAMILIES.items():
        files = sorted((ROOT / "fonts" / "thmanyah").glob(pattern))
        if not files:
            sys.exit(f"No fonts/thmanyah/{pattern}: put the official .otf files there first.")
        found = set().union(*(gaps(path) for path in files))
        wanted = all_but(found)
        written = re.search(constant + r'\s*=\s*"([^"]*)"', script)
        same = bool(written) and written.group(1) == wanted
        agreed = agreed and same
        print(f"{constant}, from {len(files)} files: {'as in fonts.js' if same else 'NOT what fonts.js has'}")
        print("  left out: " + " ".join(f"U+{code:04X}" for code in sorted(found)))
        print(f'  "{wanted}"')
    sys.exit(0 if agreed else 1)


if __name__ == "__main__":
    main()
