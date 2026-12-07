// RLE round-trip test for tiny-pixel-game (no browser needed).
// Loads the built index.html, takes the game's own decodeLevel(),
// and asserts decode(encode(map)) === map for the real level:
//   - decoded grid is 11 rows x 96 cols, 1,056 tiles total
//   - the RLE string is 230 chars (1,056 -> 230 = 78.2% smaller)
//   - re-encoding the decoded grid reproduces the exact RLE string
// A shifted or corrupted RLE would break the level silently — the
// smoke test only proves the flag is reachable, this test proves the
// level itself is intact.
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync("index.html", "utf8");
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];
const RLE = html.match(/var RLE = "([^"]+)"/)[1];

const listeners = {};
const ctxStub = new Proxy({}, {
  get(t, p) {
    if (p === "canvas") return {};
    return (...a) => {};
  },
  set() { return true; },
});
const elStub = () => ({ addEventListener: () => {}, getContext: () => ctxStub, width: 320, height: 180 });
const sandbox = {
  console,
  window: null,
  document: {
    getElementById: elStub,
    createElement: elStub,
    addEventListener: (type, fn) => { listeners["doc:" + type] = fn; },
    hidden: false,
  },
  requestAnimationFrame: (cb) => { sandbox.__raf = cb; },
};
sandbox.window = sandbox;
sandbox.window.addEventListener = (type, fn) => { listeners[type] = fn; };
sandbox.window.AudioContext = undefined;
vm.createContext(sandbox);
vm.runInContext(js, sandbox);

// The game's own decoder, taken from the built file (not a copy).
const grid = sandbox.decodeLevel();
if (!Array.isArray(grid) || grid.length !== 11) throw new Error("decoded grid is not 11 rows");
for (const row of grid) {
  if (row.length !== 96) throw new Error("decoded row is not 96 cols, got " + row.length);
}
const totalTiles = grid.flat().length;
if (totalTiles !== 1056) throw new Error("expected 1,056 tiles, got " + totalTiles);
if (RLE.length !== 230) throw new Error("expected RLE length 230, got " + RLE.length);

// Independent re-encoder, mirroring scripts/level.py's rle_encode.
function encode(rows) {
  return rows.map((row) => {
    let out = "", i = 0;
    while (i < row.length) {
      let j = i;
      while (j < row.length && row[j] === row[i]) j++;
      out += String(j - i) + row[i];
      i = j;
    }
    return out;
  }).join("/");
}
const reEncoded = encode(grid.map((row) => row.join("")));
if (reEncoded !== RLE) {
  throw new Error("round-trip mismatch:\n  encoded: " + reEncoded + "\n  shipped: " + RLE);
}
// Spot checks the round-trip must preserve: spawn, flag, enemies, pits.
const flat = grid.flat().join("");
for (const [ch, name] of [["P", "player spawn"], ["F", "goal flag"], ["E", "enemy"], ["?", "? block"]]) {
  if (!flat.includes(ch)) throw new Error("round-trip lost the " + name);
}
console.log("RLE ROUND-TRIP OK — 1,056 tiles -> 230-char string (78.2% smaller), decode(encode(map)) === map");
