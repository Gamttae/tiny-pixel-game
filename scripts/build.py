#!/usr/bin/env python3
"""Build tiny-pixel-game/index.html from src/.

- RLE-encodes the authored level (scripts/level.py) and inlines it.
- Inlines src/style.css and src/main.js into src/template.html.
- Light minification: strips /* */ comments and blank lines only.
  (No regex surgery inside strings, so the output stays identical in
  behaviour to the source. Verify with: node --check on the extracted JS.)

Usage: python3 scripts/build.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from level import LEVEL_RLE, LEVEL_ROWS  # noqa: E402


def strip_comments(text):
    return re.sub(r"/\*.*?\*/", "", text, flags=re.S)


def compact(text):
    lines = [line.rstrip() for line in strip_comments(text).splitlines()]
    return "\n".join(line for line in lines if line.strip())


def main():
    js = (ROOT / "src" / "main.js").read_text()
    assert "__LEVEL_RLE__" in js
    js = js.replace("__LEVEL_RLE__", LEVEL_RLE)
    css = compact((ROOT / "src" / "style.css").read_text())
    js = compact(js)
    html = (ROOT / "src" / "template.html").read_text()
    html = html.replace("/*__STYLE__*/", css).replace("/*__SCRIPT__*/", js)
    out = ROOT / "index.html"
    out.write_text(html)
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
