# tiny-pixel-game

**The size-optimization companion to [pixel-game-starter](https://github.com/Gamttae/pixel-game-starter): that repo is the copy-and-extend template; this repo is the same kind of game squeezed into one 16,852-byte file, with the techniques written up so you can reuse them.**

A **complete, playable pixel platformer in a single HTML file** — smaller
than the original *Super Mario Bros.* on NES. No image files. No audio
files. No frameworks. No build-time assets. Open `index.html` and play.
It is a classic `<script>`, no ES modules and no imports, so it opens
straight from `file://` as well as from a server.

> **Gameplay GIF:** not yet recorded. No real gameplay footage exists for
> this repo, so there is deliberately no GIF here — one will be added
> from a real playthrough, not a mockup.

## Play

**[Open index.html](index.html)** — double-click it, or serve the folder:

```console
python3 -m http.server
# then open http://localhost:8000
```

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Move |
| Space / Up / W | Jump (hold for higher, tap for shorter) |
| R | Restart |
| M | Mute |

Touch buttons are on the page for mobile. Stomp enemies, grab coins, bump
`?` blocks from below for bonus coins, dodge spikes and pits, and reach the
green flag. You have 3 lives. The game pauses when the tab is hidden and
clears held keys when the window loses focus, so alt-tabbing back never
kills you with a stuck key.

## How big is it, really?

Measured with `python3 scripts/measure.py` on the committed `index.html`
(the whole game — code, art, level, sound, page). Three numbers, kept
separate on purpose:

| File | Size | vs Super Mario Bros. |
| --- | --- | --- |
| `index.html` (raw source) | **16,852 B** | 41.1% of the ROM — **58.9% smaller** |
| `index.html` (gzip -9) | 5,785 B | 14.1% |
| `index.html` (brotli -11) | 4,952 B | 12.1% |
| Super Mario Bros., NES 1985 | 40,960 B | 100% (32,768 B PRG + 8,192 B CHR) |

The raw game is 24,108 bytes smaller than SMB. The iNES file on disk is
40,976 B (the ROM plus its 16-byte header); the comparison above uses the
40,960 B of actual game data.

**Read the comparison honestly.** These are *game payloads only* — the
browser runtime (canvas, WebAudio, the JS engine) is excluded, and the
NES did in hardware what this game does in code: tile blitting and APU
sound mixing are silicon on the cartridge's side and ~1,200 bytes of
JavaScript on this side. "58.9% smaller" is arithmetic about what fits
in how many bytes, not a claim of equal work. The reproducible numbers
are the three rows above; re-run them with `sh scripts/bench.sh`.

## How it stays so small

### Per-subsystem size (approximate)

From `python3 scripts/measure.py`, sliced at the section comments in
`src/main.js` (comments included, so the built file is smaller than the
sum — the build strips 964 B of comments and blank lines):

| Subsystem | Approx. bytes | Share of `main.js` |
| --- | --- | --- |
| Rendering (tiles, sprites, HUD) | 5,103 | 31.8% |
| Physics (tile collision, enemies) | 3,528 | 22.0% |
| Input (keyboard + touch + blur/pause) | 2,078 | 12.9% |
| Synthesized audio (WebAudio SFX) | 1,205 | 7.5% |
| Procedural sprites (string bitmaps) | 1,066 | 6.6% |
| Game state (reset / spawn / lives) | 1,054 | 6.6% |
| Main loop (fixed timestep) | 879 | 5.5% |
| RLE tilemap (level string + decoder) | 706 | 4.4% |
| Preamble (constants, canvas setup) | 432 | 2.7% |
| `src/main.js` total | 16,053 | 100% |
| `src/style.css` | 858 | — |

Rendering is the biggest cost, not the level: drawing every tile from
code is verbose. The level itself is only 706 B of the source.

### Before / after, per technique

| Technique | Without it | With it | Verdict |
| --- | --- | --- | --- |
| **RLE tilemap** | 1,056 chars of level in the file | 230-char string (78.2% smaller) | Saves **826 B**, verified by `node scripts/rle_test.js` (`decode(encode(map)) === map`) |
| **Procedural sprites** | Two PNG files, measured at 145 B (hero 12×14) + 110 B (enemy 10×9) = 255 B, plus 2 HTTP requests | String bitmaps + `drawSprite()`: 1,066 B in source, 0 files, 0 requests | **Costs ~800 B** — it buys the single-file promise and zero decoders, not raw bytes. Tiles, coins, spikes and the flag are also drawn from code, so the technique scales; two PNGs alone would not. |
| **Synthesized audio** | ~16 KB for a single 1-second 8 kHz 16-bit WAV (arithmetic: 8,000 × 2 B + header); six SFX as files would be ~96 KB and six requests | `tone()` + six SFX definitions: 1,205 B, 0 files | Saves tens of KB. This is the biggest single win. |
| **Single-file build** | Comments + blank lines in `src/` | `scripts/build.py` strips them | Saves **964 B** of JS, measured |
| **No frameworks** | Any library or bundler runtime | Plain JS + `<canvas>` | 0 B of code the player never uses |

## Change the level in 10 lines

The level lives in `scripts/level.py`, function `build_rows()` — one
readable grid, 96 columns × 11 rows. Edit it, then rebuild:

```console
python3 scripts/build.py   # re-encodes the level, rebuilds index.html
sh scripts/bench.sh        # rebuild + measure + RLE test + playthrough
```

Legend: `.` empty, `#` ground, `=` platform, `?` bonus block,
`C` coin, `S` spike, `E` enemy, `P` player spawn, `F` goal flag.

```python
# 1. Move the goal flag two tiles left:
r[8][92] = "F"          # -> r[8][90] = "F" (and clear the old one)
# 2. Add a pit: delete ground under cols 60-61:
#    ground(58, 70)     -> ground(58, 60); ground(62, 70)
# 3. Add coins over the new pit:
coins(8, [60, 61])
# 4. Add an enemy: r[8][50] = "E"
# 5. Add a platform: plat(6, 20, 24)
# 6. Add a ? block: r[6][44] = "?"
```

That is six edits; the other four lines are the rebuild and the test
above. The RLE encoder runs at build time, so the level you author is
the level that ships — `scripts/rle_test.js` fails the build if the
encoding ever stops round-tripping.

## Project layout

```text
index.html          the whole game — open this to play
src/
  main.js           game source: physics, enemies, rendering, sound
  style.css         page styling
  template.html     page shell (placeholders filled by the build)
scripts/
  level.py          level authoring source + RLE encoder
  build.py          builds index.html from src/ + the encoded level
  measure.py        THE size script: raw / gzip / brotli vs SMB,
                    per-subsystem table, 17,000 B budget check
  rle_test.js       decode(encode(map)) === map for the real level
  smoke_test.js     headless playthrough (DOM/canvas stubs, no browser)
  bench.sh          build + measure + RLE test + smoke test, one command
.github/workflows/
  size.yml          CI: fails if the built index.html exceeds 17,000 B raw
```

## Rebuild & measure

```console
sh scripts/bench.sh        # everything: build, measure, RLE, playthrough
python3 scripts/build.py   # rebuild index.html from src/ only
python3 scripts/measure.py # sizes + subsystem table + budget check
python3 scripts/measure.py --json   # machine-readable sizes
```

## Test

```console
node scripts/smoke_test.js   # headless check (DOM/canvas stubs, no browser):
                             # loads the built file, starts the game, walks and
                             # jumps across the level, checks blur clears keys
                             # and visibilitychange pauses/resumes, and verifies
                             # it reaches the flag without JS errors
node scripts/rle_test.js     # RLE round-trip for the real level map
```

## License

MIT — see [LICENSE](LICENSE).
