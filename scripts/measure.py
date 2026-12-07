#!/usr/bin/env python3
"""Measure tiny-pixel-game/index.html against the size budgets.

This is THE canonical size script for this repo (there is no size.mjs —
one script, so the numbers in the README have exactly one source).
It reports:

- raw / gzip / brotli sizes of the built index.html
- the same sizes vs the Super Mario Bros. NES ROM: 40,960 B
  (32,768 B PRG + 8,192 B CHR; 40,976 B with the 16-byte iNES header)
- an approximate per-subsystem byte table for src/main.js, sliced at its
  section comments (approximate: comments are included, the build strips
  them, so the built file is smaller than the sum here)
- the byte budget: the built file must stay under 17,000 B raw
  (the CI workflow .github/workflows/size.yml runs this and fails the
  build if it goes over)

Caveat, stated in the README too: these numbers compare game payloads
only. The browser runtime (canvas, WebAudio, JS engine) is excluded, and
the NES did in hardware (tile blitting, APU mixing) what this game does
in code — the comparison is about what fits in how many bytes, not about
equal work.

Usage: python3 scripts/measure.py [--json]
"""
import gzip
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SMB_BYTES = 40 * 1024          # 32 KB PRG + 8 KB CHR
SMB_WITH_HEADER = SMB_BYTES + 16  # + 16-byte iNES header
BUDGET_BYTES = 17_000           # byte budget for the built index.html

# (label, section-comment marker in src/main.js) — order matters.
SECTIONS = [
    ("preamble (constants, canvas setup)", None),
    ("RLE tilemap (level string + decoder)", "RLE tilemap"),
    ("procedural sprites (string bitmaps)", "Procedural sprites"),
    ("synthesized audio (WebAudio SFX)", "Synthesized sound"),
    ("input (keyboard + touch buttons)", "Input:"),
    ("game state (reset / spawn / lives)", "Game state"),
    ("physics (tile collision, enemies)", "Physics:"),
    ("rendering (tiles, sprites, HUD)", "Rendering:"),
    ("main loop (fixed timestep)", "Main loop:"),
]


def brotli_size(data):
    if shutil.which("brotli"):
        import subprocess
        p = subprocess.run(["brotli", "-c", "-q", "11"], input=data,
                           capture_output=True)
        return len(p.stdout) if p.returncode == 0 else None
    try:
        import brotli
        return len(brotli.compress(data, quality=11))
    except ImportError:
        return None


def subsystem_table():
    """Approximate bytes per subsystem in src/main.js (comments included)."""
    js = (ROOT / "src" / "main.js").read_text()
    positions = []
    for _label, marker in SECTIONS:
        positions.append(js.find(marker) if marker else 0)
    rows = []
    for i, (label, _marker) in enumerate(SECTIONS):
        start = positions[i]
        end = positions[i + 1] if i + 1 < len(SECTIONS) else len(js)
        rows.append((label, end - start))
    return rows


def main():
    target = ROOT / "index.html"
    if not target.exists():
        print("index.html not found — run: python3 scripts/build.py")
        sys.exit(1)
    data = target.read_bytes()
    raw = len(data)
    gz = len(gzip.compress(data, compresslevel=9, mtime=0))
    br = brotli_size(data)

    js_src = (ROOT / "src" / "main.js").read_bytes()
    css_src = (ROOT / "src" / "style.css").read_bytes()
    inlined_js = len(data.split(b"<script>")[1].split(b"</script>")[0])
    inlined_css = len(data.split(b"<style>")[1].split(b"</style>")[0])
    subs = subsystem_table()

    if "--json" in sys.argv:
        print(json.dumps({
            "raw": raw, "gzip": gz, "brotli": br,
            "smb_bytes": SMB_BYTES, "smb_with_ines_header": SMB_WITH_HEADER,
            "budget_bytes": BUDGET_BYTES, "under_budget": raw <= BUDGET_BYTES,
            "src_js_bytes": len(js_src), "src_css_bytes": len(css_src),
            "inlined_js_bytes": inlined_js, "inlined_css_bytes": inlined_css,
            "subsystems_approx": [{"name": n, "bytes": b} for n, b in subs],
        }, indent=2))
    else:
        def row(label, n):
            pct = 100 * n / SMB_BYTES
            print(f"  {label:<12} {n:>7,} B  ({pct:5.1f}% of SMB)")

        print("tiny-pixel-game size (index.html — the whole game, payload only)")
        row("raw", raw)
        row("gzip -9", gz)
        if br is not None:
            row("brotli -11", br)
        else:
            print("  brotli     not available (install brotli or pip install brotli)")
        print(f"  SMB 1985   {SMB_BYTES:>7,} B  (32 KB PRG + 8 KB CHR; "
              f"{SMB_WITH_HEADER:,} B with iNES header)")
        print(f"  saved vs SMB: {SMB_BYTES - raw:,} B raw "
              f"({100 * (SMB_BYTES - raw) / SMB_BYTES:.1f}% smaller)")
        print()
        print("  per-subsystem, approximate (src/main.js, comments included):")
        for name, size in subs:
            print(f"    {name:<46} {size:>6,} B  ({100 * size / len(js_src):4.1f}% of main.js)")
        print(f"    {'src/main.js total':<46} {len(js_src):>6,} B")
        print(f"    {'src/style.css':<46} {len(css_src):>6,} B")
        print(f"    {'build strips comments/blank lines: JS':<46} "
              f"{len(js_src) - inlined_js:>6,} B saved")
    if raw > BUDGET_BYTES:
        print(f"  budget: FAIL — raw {raw:,} B exceeds the "
              f"{BUDGET_BYTES:,} B byte budget", file=sys.stderr)
        sys.exit(1)
    print(f"  budget: OK — raw game is under {BUDGET_BYTES:,} B "
          f"and under 40 KB (SMB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
