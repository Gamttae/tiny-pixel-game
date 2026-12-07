// Headless sanity check for tiny-pixel-game (no browser needed).
// Stubs document/canvas/rAF, loads the JS extracted from index.html,
// starts the game, walks + jumps, and checks for runtime errors.
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync("index.html", "utf8");
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];

const listeners = {};
const ctxStub = new Proxy({}, {
  get(t, p) {
    if (p === "canvas") return {};
    return (...a) => {};
  },
  set() { return true; }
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

const TPG = sandbox.window.TPG;
const key = (type, k) => listeners[type] && listeners[type]({ key: k, preventDefault: () => {} });

let t = 0;
const frames = (n) => { for (let i = 0; i < n; i++) { t += 16.7; sandbox.__raf(t); } };

console.log("initial:", JSON.stringify(TPG.state()));
key("keydown", "Enter"); // start game
frames(120); // fall to ground
let s = TPG.state();
console.log("after fall:", JSON.stringify(s));
if (s.state !== "play") throw new Error("not in play state");
if (Math.abs(s.py - 130) > 3) throw new Error("player did not land on ground, py=" + s.py);

// blur must clear held keys (no stuck key after alt-tab)
TPG.keys.right = true;
if (!listeners.blur) throw new Error("no window blur listener");
listeners.blur();
if (TPG.keys.right) throw new Error("blur did not clear held keys");
console.log("blur clears keys: OK");

// visibilitychange must freeze the simulation: time stops while hidden,
// and resumes when the tab is visible again
const tBefore = TPG.state().time;
sandbox.document.hidden = true;
listeners["doc:visibilitychange"]();
if (!TPG.state().paused) throw new Error("hidden tab did not set paused");
frames(60);
if (TPG.state().time !== tBefore) throw new Error("time advanced while paused");
sandbox.document.hidden = false;
listeners["doc:visibilitychange"]();
if (TPG.state().paused) throw new Error("visible tab stayed paused");
frames(30);
if (TPG.state().time <= tBefore) throw new Error("time did not resume after unpause");
console.log("visibilitychange pause/resume: OK");

// walk right and jump over the first pit (cols 20-21)
TPG.keys.right = true;
frames(90);
key("keydown", " "); frames(25); key("keyup", " ");
frames(120);
s = TPG.state();
console.log("after walk+jump:", JSON.stringify(s));
if (s.px <= 30) throw new Error("player did not move right");
if (s.state === "over" && s.lives <= 0) throw new Error("died immediately");

// keep walking with periodic jumps for a full playthrough attempt
for (let i = 0; i < 40 && TPG.state().state === "play"; i++) {
  key("keydown", " "); frames(20); key("keyup", " ");
  frames(25);
}
s = TPG.state();
console.log("after playthrough attempt:", JSON.stringify(s));
console.log("HEADLESS PLAYTEST OK — no JS errors over", Math.round(t / 16.7), "frames");
