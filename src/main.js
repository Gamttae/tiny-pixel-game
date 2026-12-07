/* tiny-pixel-game: a complete platformer in one file.
   No images, no audio files, no frameworks, no build-time assets.
   Sprites are tiny string bitmaps, the tilemap is RLE-decoded at load,
   and every sound is a synthesized WebAudio oscillator. */
"use strict";
var VW = 320, VH = 180, T = 16, ROWS = 11, COLS = 96;
var cv = document.getElementById("c"), ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;

/* ---- RLE tilemap (built from scripts/level.py) ---- */
var RLE = "__LEVEL_RLE__";
function decodeLevel() {
  var g = [], rs = RLE.split("/");
  for (var y = 0; y < ROWS; y++) {
    var row = [], s = rs[y], i = 0;
    while (i < s.length) {
      var j = i;
      while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
      var n = +s.slice(i, j) || 1, ch = s[j];
      for (var k = 0; k < n; k++) row.push(ch);
      i = j + 1;
    }
    g.push(row);
  }
  return g;
}
function solid(ch) { return ch === "#" || ch === "=" || ch === "?" || ch === "B"; }
function tileAt(g, tx, ty) {
  if (tx < 0 || tx >= COLS) return "#";
  if (ty < 0) return ".";
  if (ty >= ROWS) return ".";
  return g[ty][tx];
}

/* ---- Procedural sprites: string bitmaps, no image files ---- */
var PAL = { R: "#e23b3b", S: "#ffcf9e", B: "#2f6fd0", K: "#26221f",
            W: "#ffffff", Y: "#ffd23e", O: "#c8861a", G: "#a05a2c" };
var HERO_TOP = [
  "....RRRR....",
  "...RRRRRR...",
  "...SSSSSS...",
  "...SKSSKS...",
  "...SSSSSS...",
  "....SSSS....",
  "...BBBBBB...",
  "..BBBBBBBB..",
  "..SBBBBBBS..",
  "..S.B..B.S.."
];
var HERO_LEGS_A = ["....B..B....", "....B..B....", "...BB..BB...", "...KK..KK..."];
var HERO_LEGS_B = ["...B....B...", "..B......B..", "..BB....BB..", "..KK....KK.."];
var ENEMY = [
  "..GGGGGG..",
  ".GGGGGGGG.",
  "GGGGGGGGGG",
  "GKGGGGGGKG",
  "GGGGGGGGGG",
  ".GGGGGGGG.",
  "..GGGGGG..",
  "..GG..GG..",
  "..KK..KK.."
];
function drawSprite(rows, x, y, flip) {
  for (var r = 0; r < rows.length; r++) {
    var s = rows[r];
    for (var c = 0; c < s.length; c++) {
      var ch = flip ? s[s.length - 1 - c] : s[c];
      if (ch === ".") continue;
      ctx.fillStyle = PAL[ch];
      ctx.fillRect(Math.round(x) + c, Math.round(y) + r, 1, 1);
    }
  }
}

/* ---- Synthesized sound: WebAudio oscillators, no audio files ---- */
var AC = null, muted = false;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === "suspended") AC.resume();
}
function tone(f, d, type, slide, delay) {
  if (muted || !AC) return;
  var t0 = AC.currentTime + (delay || 0);
  var o = AC.createOscillator(), g = AC.createGain();
  o.type = type || "square";
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
  g.gain.setValueAtTime(0.07, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
  o.connect(g); g.connect(AC.destination);
  o.start(t0); o.stop(t0 + d);
}
var sfx = {
  jump: function () { tone(280, 0.14, "square", 620); },
  coin: function () { tone(988, 0.07, "sine"); tone(1319, 0.14, "sine", 0, 0.07); },
  stomp: function () { tone(220, 0.12, "square", 55); },
  hurt: function () { tone(420, 0.28, "sawtooth", 70); },
  bump: function () { tone(180, 0.08, "square", 320); },
  win: function () { var n = [523, 659, 784, 1047]; for (var i = 0; i < 4; i++) tone(n[i], 0.16, "square", 0, i * 0.12); }
};

/* ---- Input: keyboard + on-screen touch buttons ---- */
var keys = {};
function bindBtn(id, name) {
  var el = document.getElementById(id);
  if (!el) return;
  var on = function (e) { e.preventDefault(); audio(); keys[name] = true; };
  var off = function (e) { e.preventDefault(); keys[name] = false; };
  el.addEventListener("touchstart", on, { passive: false });
  el.addEventListener("touchend", off, { passive: false });
  el.addEventListener("mousedown", on);
  el.addEventListener("mouseup", off);
  el.addEventListener("mouseleave", off);
}
bindBtn("btnL", "left"); bindBtn("btnR", "right"); bindBtn("btnA", "jump");
window.addEventListener("keydown", function (e) {
  audio();
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  if (e.key === "ArrowUp" || e.key === " " || e.key === "w" || e.key === "W") keys.jump = true;
  if (e.key === "m" || e.key === "M") muted = !muted;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].indexOf(e.key) >= 0) e.preventDefault();
  if (e.key === "r" || e.key === "R") reset();
  if (e.key === "Enter" || e.key === " ") startGame();
});
window.addEventListener("keyup", function (e) {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  if (e.key === "ArrowUp" || e.key === " " || e.key === "w" || e.key === "W") keys.jump = false;
});
/* Losing focus must not leave a key stuck down (alt-tab death). */
window.addEventListener("blur", function () { keys.left = false; keys.right = false; keys.jump = false; });
/* Hidden tab: freeze the simulation (rAF already stops, this also stops
   the fixed-step accumulator from eating a backlog on return). */
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", function () {
    paused = document.hidden;
    if (paused) { keys.left = false; keys.right = false; keys.jump = false; }
  });
}

/* ---- Game state ---- */
var grid, player, enemies, coins, score, lives, time, state, camX, anim, invuln, coyote, buffer, deadT, paused = false;
function findTile(ch) {
  for (var y = 0; y < ROWS; y++)
    for (var x = 0; x < COLS; x++)
      if (grid[y][x] === ch) return { x: x, y: y };
  return { x: 2, y: 8 };
}
function reset() {
  grid = decodeLevel();
  var sp = findTile("P");
  grid[sp.y][sp.x] = ".";
  player = { x: sp.x * T + 2, y: sp.y * T + 2, w: 11, h: 14, vx: 0, vy: 0, dir: 1, ground: false };
  enemies = [];
  coins = 0;
  for (var y = 0; y < ROWS; y++)
    for (var x = 0; x < COLS; x++) {
      if (grid[y][x] === "E") { grid[y][x] = "."; enemies.push({ x: x * T + 3, y: y * T + 7, w: 10, h: 9, vx: -0.6, vy: 0, dir: -1, ground: false, dead: false }); }
    }
  score = 0; lives = 3; time = 0; camX = 0; anim = 0; invuln = 0; coyote = 0; buffer = 0; deadT = 0;
  state = "title";
}
function startGame() { if (state === "title" || state === "over" || state === "win") { if (state !== "title") reset(); state = "play"; } }
reset();

/* ---- Physics: AABB vs tile grid, shared by player and enemies ---- */
function moveEnt(e) {
  e.x += e.vx;
  var y0 = Math.floor(e.y / T), y1 = Math.floor((e.y + e.h - 1) / T);
  if (e.vx > 0) {
    var tx = Math.floor((e.x + e.w) / T);
    for (var y = y0; y <= y1; y++)
      if (solid(tileAt(grid, tx, y))) { e.x = tx * T - e.w - 0.01; e.vx = 0; if (e !== player) e.dir *= -1; break; }
  } else if (e.vx < 0) {
    var tx2 = Math.floor(e.x / T);
    for (var y = y0; y <= y1; y++)
      if (solid(tileAt(grid, tx2, y))) { e.x = (tx2 + 1) * T + 0.01; e.vx = 0; if (e !== player) e.dir *= -1; break; }
  }
  e.vy = Math.min(e.vy + 0.35, 9);
  e.y += e.vy;
  e.ground = false;
  var x0 = Math.floor((e.x + 1) / T), x1 = Math.floor((e.x + e.w - 2) / T);
  if (e.vy >= 0) {
    var ty = Math.floor((e.y + e.h) / T);
    for (var x = x0; x <= x1; x++)
      if (solid(tileAt(grid, x, ty))) { e.y = ty * T - e.h; e.vy = 0; e.ground = true; break; }
  } else {
    var ty2 = Math.floor(e.y / T);
    for (var x = x0; x <= x1; x++) {
      var ch = tileAt(grid, x, ty2);
      if (solid(ch)) {
        e.y = (ty2 + 1) * T + 0.01; e.vy = 0;
        if (e === player && ch === "?") { grid[ty2][x] = "B"; score += 100; coins++; sfx.bump(); sfx.coin(); }
        break;
      }
    }
  }
  if (e.y > ROWS * T + 40) { if (e === player) hurt(true); else e.dead = true; }
}
function hurt(fell) {
  if (state !== "play" || invuln > 0) return;
  lives--;
  sfx.hurt();
  if (lives <= 0) { state = "over"; return; }
  if (fell) { respawn(); return; }
  invuln = 90;
  player.vy = -6;
}
function respawn() {
  var sp = { x: 2 * T + 2, y: 8 * T + 2 };
  player.x = sp.x; player.y = sp.y; player.vx = 0; player.vy = 0;
  invuln = 90; camX = 0;
}
function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function step() {
  if (state !== "play") return;
  time += 1 / 60;
  anim++;
  if (invuln > 0) invuln--;
  var p = player;
  if (keys.jump) buffer = 6; else if (buffer > 0) buffer--;
  if (p.ground) coyote = 6; else if (coyote > 0) coyote--;
  if (keys.left) { p.vx = -2.1; p.dir = -1; }
  else if (keys.right) { p.vx = 2.1; p.dir = 1; }
  else p.vx = 0;
  if (buffer > 0 && coyote > 0) { p.vy = -7.6; coyote = 0; buffer = 0; sfx.jump(); }
  if (!keys.jump && p.vy < -3) p.vy = -3; /* variable jump height */
  moveEnt(p);
  for (var i = 0; i < enemies.length; i++) {
    var en = enemies[i];
    if (en.dead) continue;
    en.vx = en.dir * 0.6;
    var belowY = Math.floor((en.y + en.h + 2) / T);
    /* Turn around at ledges: no solid ground ahead-below. */
    if (en.ground && tileAt(grid, Math.floor((en.x + en.w / 2 + en.dir * 8) / T), belowY) === ".") en.dir *= -1;
    moveEnt(en);
    if (overlap(p, en)) {
      if (p.vy > 0 && p.y + p.h - en.y < 9) { en.dead = true; p.vy = -5.5; score += 200; sfx.stomp(); }
      else hurt(false);
    }
  }
  var cx0 = Math.floor(p.x / T), cx1 = Math.floor((p.x + p.w) / T);
  var cy0 = Math.floor(p.y / T), cy1 = Math.floor((p.y + p.h) / T);
  for (var ty = cy0; ty <= cy1; ty++)
    for (var tx = cx0; tx <= cx1; tx++) {
      var ch = tileAt(grid, tx, ty);
      if (ch === "C") { grid[ty][tx] = "."; coins++; score += 100; sfx.coin(); }
      else if (ch === "S") { var sbox = { x: tx * T + 3, y: ty * T + 8, w: 10, h: 8 }; if (overlap(p, sbox)) hurt(false); }
      else if (ch === "F") { state = "win"; sfx.win(); }
    }
  var target = Math.max(0, Math.min(COLS * T - VW, p.x + p.w / 2 - 130));
  camX += (target - camX) * 0.12;
}

/* ---- Rendering: everything drawn from code, no image files ---- */
function hash(x, y) { var h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }
function draw() {
  ctx.fillStyle = "#79c4f2"; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = "#ffffff";
  for (var i = 0; i < 5; i++) {
    var cx = ((i * 97 - camX * 0.3) % (VW + 60) + VW + 60) % (VW + 60) - 30;
    ctx.fillRect(cx, 18 + (i % 3) * 22, 22, 6);
    ctx.fillRect(cx + 5, 14 + (i % 3) * 22, 12, 6);
  }
  ctx.fillStyle = "#6abe6a";
  ctx.beginPath(); ctx.moveTo(0, VH); ctx.lineTo(0, 150);
  for (var hx = 0; hx <= VW; hx += 16) ctx.lineTo(hx, 150 - 14 * Math.abs(Math.sin((hx + camX * 0.5) * 0.02)));
  ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();
  var x0 = Math.max(0, Math.floor(camX / T)), x1 = Math.min(COLS - 1, Math.ceil((camX + VW) / T));
  for (var ty = 0; ty < ROWS; ty++)
    for (var tx = x0; tx <= x1; tx++) {
      var ch = grid[ty][tx], sx = tx * T - camX, sy = ty * T;
      if (ch === "#") {
        ctx.fillStyle = "#9c6b33"; ctx.fillRect(sx, sy, T, T);
        if (tileAt(grid, tx, ty - 1) === ".") { ctx.fillStyle = "#4caf50"; ctx.fillRect(sx, sy, T, 5); }
        ctx.fillStyle = "#7d5222";
        if (hash(tx, ty) > 0.6) ctx.fillRect(sx + 4, sy + 8, 3, 3);
        if (hash(tx + 9, ty) > 0.7) ctx.fillRect(sx + 10, sy + 11, 2, 2);
      } else if (ch === "=") {
        ctx.fillStyle = "#c08a45"; ctx.fillRect(sx, sy, T, 8);
        ctx.fillStyle = "#8a5a24"; ctx.fillRect(sx, sy + 6, T, 2);
      } else if (ch === "?") {
        ctx.fillStyle = "#f8b800"; ctx.fillRect(sx + 1, sy + 1, T - 2, T - 2);
        ctx.fillStyle = "#8a5a00"; ctx.font = "bold 10px monospace"; ctx.fillText("?", sx + 5, sy + 12);
      } else if (ch === "B") {
        ctx.fillStyle = "#a8763e"; ctx.fillRect(sx + 1, sy + 1, T - 2, T - 2);
      } else if (ch === "C") {
        var bob = Math.sin((anim + tx * 7) * 0.12) * 1.5;
        ctx.fillStyle = "#ffd23e"; ctx.beginPath(); ctx.arc(sx + 8, sy + 8 + bob, 5, 0, 7); ctx.fill();
        ctx.fillStyle = "#c8861a"; ctx.fillRect(sx + 7, sy + 5 + bob, 2, 6);
      } else if (ch === "S") {
        ctx.fillStyle = "#c0c8d0";
        for (var s = 0; s < 3; s++) {
          ctx.beginPath(); ctx.moveTo(sx + s * 5, sy + T); ctx.lineTo(sx + s * 5 + 2.5, sy + 6); ctx.lineTo(sx + s * 5 + 5, sy + T); ctx.closePath(); ctx.fill();
        }
      } else if (ch === "F") {
        ctx.fillStyle = "#5a4632"; ctx.fillRect(sx + 7, sy - 32, 2, 48);
        ctx.fillStyle = "#2ecc40";
        ctx.beginPath(); ctx.moveTo(sx + 9, sy - 32); ctx.lineTo(sx + 22, sy - 27); ctx.lineTo(sx + 9, sy - 22); ctx.closePath(); ctx.fill();
      }
    }
  for (var e = 0; e < enemies.length; e++) {
    var en = enemies[e];
    if (!en.dead) drawSprite(ENEMY, en.x - camX, en.y, en.dir > 0);
  }
  var p = player;
  if (!(invuln > 0 && Math.floor(anim / 4) % 2 === 0)) {
    var legs = (p.ground && p.vx !== 0 && Math.floor(anim / 8) % 2 === 0) ? HERO_LEGS_B : HERO_LEGS_A;
    var frame = p.ground ? HERO_TOP.concat(legs) : HERO_TOP.concat(["....B..B....", "...B....B...", "...BB..BB...", "...KK..KK..."]);
    drawSprite(frame, p.x - camX, p.y, p.dir < 0);
  }
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, VW, 16);
  ctx.fillStyle = "#fff"; ctx.font = "8px monospace";
  ctx.fillText("SCORE " + String(score).padStart(6, "0"), 4, 11);
  ctx.fillText("COINS " + coins, 110, 11);
  ctx.fillText("TIME " + Math.floor(time), 175, 11);
  ctx.fillText("LIVES " + "♥".repeat(Math.max(lives, 0)), 240, 11);
  if (paused && state === "play") { ctx.fillStyle = "#ffe14d"; ctx.fillText("PAUSED", 140, 11); }
  if (state === "title") {
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = "#fff"; ctx.font = "bold 20px monospace"; ctx.textAlign = "center";
    ctx.fillText("TINY PIXEL GAME", VW / 2, 62);
    ctx.font = "9px monospace";
    ctx.fillText("A complete platformer in one tiny file.", VW / 2, 84);
    ctx.fillText("Arrows / WASD move - Space jump - R restart", VW / 2, 102);
    ctx.fillText("Stomp enemies - grab coins - reach the flag!", VW / 2, 116);
    ctx.fillText("Press ENTER or tap START to play", VW / 2, 140);
    ctx.textAlign = "left";
  } else if (state === "over") {
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = "#fff"; ctx.font = "bold 16px monospace"; ctx.textAlign = "center";
    ctx.fillText("GAME OVER", VW / 2, 80);
    ctx.font = "9px monospace"; ctx.fillText("Press R to try again", VW / 2, 104);
    ctx.textAlign = "left";
  } else if (state === "win") {
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = "#ffe14d"; ctx.font = "bold 16px monospace"; ctx.textAlign = "center";
    ctx.fillText("YOU WIN!", VW / 2, 72);
    ctx.fillStyle = "#fff"; ctx.font = "9px monospace";
    ctx.fillText("Score " + score + " - Coins " + coins + " - Time " + Math.floor(time) + "s", VW / 2, 94);
    ctx.fillText("Press R to play again", VW / 2, 112);
    ctx.textAlign = "left";
  }
}

/* ---- Main loop: fixed timestep, 60 updates per second ---- */
var last = 0, acc = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!last) last = t;
  if (paused) { last = t; acc = 0; draw(); return; } /* frozen frame, no backlog */
  acc += Math.min(t - last, 100); last = t; /* dt clamp: 100 ms max */
  while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
  draw();
}
requestAnimationFrame(frame);
var startBtn = document.getElementById("start");
if (startBtn) startBtn.addEventListener("click", function () { audio(); startGame(); });
/* Test hook: lets a headless check step the game without a browser. */
window.TPG = { step: step, draw: draw, state: function () { return { state: state, score: score, coins: coins, lives: lives, time: Math.round(time * 10) / 10, paused: paused, px: Math.round(player.x), py: Math.round(player.y) }; }, keys: keys, reset: reset };
