"use strict";

// New Year's party on the holiday scene (31 December and 1 January, newYear in common.js). holiday.js runs it through
// newYearParty(scene) and calls its hooks; see docs/board-scenes.md. All of it LGT's own:
// - the fireworks (sky): rockets rise from the town and burst into dancing party parrots, the new year's number, rings.
// - the party (ground): small people on one or two free stretches of snow (stages) who dance, drink and sing, and who
//   take turns lighting rockets. Something nearly always goes wrong (SKITS). Nobody gets hurt for long.
// - the cards (cards, hat, crewAct): bunting, streamers, balloons and party hats; the crew celebrates too.
// Colours change slowly and nothing lights up the whole scene, so nothing flashes.

const PARTY_COLORS = ["#ff6b6b", "#ffb347", "#ffe066", "#7dff6a", "#5cf2e3", "#6bb8ff", "#b08cff", "#ff7de9"];
// The parrot the rockets burst into: b body, h its lighter face, g beak, k eyes and lines (dark).
const PARTY_PARROT = [
  "......bbbbbb.....", "....bbbbbbbbbb...", "...bbbbbbbbbbbb..", "..bbbbbhhhhhhhb..", "..bbbbhhkkhhhkk..", "..bbbbhhkkgghkk..", "..bbbbhhhggggkh..",
  "..bbbbbhhgggggk..", "..bbbbbbhkggggk..", "..bbbbbbbbkgggk..", ".bbbbbbbbbbkgk...", ".bbbkbbbbbbbkb...", ".bbkbbbbbbbbbbb..", "bbbkbbbbbkbbbbb..",
  "bbkbbbbbbbkbbbbb.", "bbkbbbbbbbkbbbbbb"];
const PARTY_DIGITS = {
  0: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], 1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"], 3: ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."], 5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."], 7: ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."], 9: [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."]
};

// scene: what holiday.js shares: R, P (draw on the background), shift (move what's drawn next), free, ground,
// farY, rnd and the live W, H, PX, t, house, covers, pal. year: the number to write in the sky.
function newYearParty(scene, year) {
  const { R, P, rnd } = scene, FPS = 12;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let shells = [], sparks = [], rockets = [], stages = [], confetti = [], cardList = [], nextShell = 6, shellNo = 0, houseParty = 0;

  /* ---------- fireworks ---------- */

  // What a shell draws: points around its middle, with a colour index (negative: beak, dark lines, face).
  const digits = String(year).split("");
  const SHAPES = {
    parrot: PARTY_PARROT.flatMap((row, r) => row.split("").flatMap((k, c) => k === "." ? [] : [{ x: c - 8, y: r - 7.5, c: k === "g" ? -1 : k === "k" ? -2 : k === "h" ? -3 : r / 5 }])),
    year: digits.flatMap((d, i) => PARTY_DIGITS[d].flatMap((row, r) => row.split("").flatMap((k, c) => k === "#" ? [{ x: i * 6 + c - (digits.length * 6 - 2) / 2, y: r - 3, c: i * 2 }] : []))),
    ring: Array.from({ length: 44 }, (_, i) => { const a = i * 2.4, d = i < 26 ? 6.5 : 3.5; return { x: Math.cos(a) * d, y: Math.sin(a) * d, c: i < 26 ? 0 : 3 }; })
  };
  const SIZE = { parrot: [10, 9], year: [digits.length * 3, 4], ring: [7, 7] }; // half width and height

  // A free spot in the sky for a shell, as big as fits (up to max); null if the cards cover the sky.
  function skySpot(kind, max) {
    const { W, H, house } = scene, [hw, hh] = SIZE[kind];
    for (let s = max; s >= 1; s--) for (let i = 0; i < 40; i++) {
      const x = rnd(hw * s + 2, W - hw * s - 2), y = rnd(hh * s, Math.min(H * 0.7, house.y - 8) - hh * s);
      const l = x - hw * s, r = x + hw * s, t = y - hh * s, b = y + hh * s;
      if (l < 0 || !scene.free(l, r, t, b) || (r > house.x - 10 && l < house.x + 64 && b > house.y - 60)) continue;
      if (shells.some(o => Math.abs(o.x - x) < o.hw + hw * s && Math.abs(o.y - y) < o.hh + hh * s)) continue;
      return { x: Math.round(x), y: Math.round(y), s };
    }
    return null;
  }
  const nextKind = () => ["parrot", "year", "parrot", "ring"][shellNo++ % 4];
  function burst(kind, x, y, s) { shells.push({ kind, x, y, s, hw: SIZE[kind][0] * s, hh: SIZE[kind][1] * s, age: 0, c: Math.floor(rnd(0, 8)), dir: Math.random() < 0.5 ? -1 : 1 }); }
  // Sends a rocket up from (x, y) that bursts in a free piece of sky.
  function shoot(x, y, front, kind = nextKind()) {
    const at = skySpot(kind, scene.W < 260 ? (kind === "year" ? 3 : 2) : 3);
    if (!at) return false;
    // its place is taken as soon as it takes off
    const sh = { kind, x: at.x, y: at.y, s: at.s, hw: SIZE[kind][0] * at.s, hh: SIZE[kind][1] * at.s, age: -16, c: Math.floor(rnd(0, 8)), dir: Math.random() < 0.5 ? -1 : 1 };
    shells.push(sh);
    rockets.push({ x, y, x0: x, y0: y, tx: at.x, ty: at.y, k: 0, front });
    return true;
  }
  const BURST = 5, HOLD = 34, FADE = 20;
  function drawShell(o) {
    if (o.age < 0) return;
    const grow = Math.min(1, (o.age + 1) / BURST), f = Math.max(0, o.age - BURST - HOLD) / FADE, e = 1 - (1 - grow) ** 2;
    const solid = o.kind === "parrot", dot = solid ? o.s : Math.max(1, o.s - 1), beat = o.age / 3;
    SHAPES[o.kind].forEach((p, i) => {
      const n = labHash(i * 31 + o.c * 7 + 1);
      if (f > n * 0.9 + 0.1 || (f && (i + scene.t) % 3 === 0)) return;
      if (solid && !f && p.c > -1 && labHash(i * 17 + (scene.t >> 1)) < 0.07) return; // it glitters
      // the parrot dances: the higher up, the more it circles
      const up = o.kind === "parrot" ? Math.max(0, 7 - p.y) / 14 : 0;
      const x = o.x + (p.x * o.dir * (o.kind === "year" ? o.dir : 1) + Math.cos(beat) * 2.2 * up) * o.s * e;
      const y = o.y + (p.y + Math.sin(beat) * 1.4 * up) * o.s * e + f * f * 14 + f * n * 4;
      const col = grow < 0.5 ? "#ffffff" : p.c === -1 ? "#d8d0b8" : p.c === -2 ? "#15101c" : null;
      const own = PARTY_COLORS[Math.floor(Math.max(0, p.c) + o.c + o.age / 7) % 8];
      R(x, y, dot, dot, col || own);
      if (p.c === -3 && !col) R(x, y, dot, dot, "rgba(255,255,255,0.3)");
      if (grow < 1) P(x - p.x * 0.5, y - p.y * 0.5, labHex("#ffe066", 0.5));
    });
  }
  function rocketAt(x, y, dx, dy) { // a rocket pointing along (dx, dy)
    const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    for (let i = -4; i <= 3; i++) P(x + ux * i, y + uy * i, i < 0 ? "#8a5a34" : i < 3 ? (i % 2 ? "#ffffff" : "#e0262b") : "#ffe066");
    for (let i = 0; i < 3; i++) P(x + ux * i - uy, y + uy * i + ux, "#e0262b");
  }
  const spark = (x, y, vx, vy, life, c, g = 0.12) => { if (sparks.length < 400) sparks.push({ x, y, vx, vy, life, max: life, c, g }); };
  const puff = (x, y, n, cols, v = 1, g = -0.03) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28); spark(x, y, Math.cos(a) * rnd(0.2, v), Math.sin(a) * rnd(0.2, v) - 0.2, Math.round(rnd(8, 18)), pick(cols), g); } };
  const SMOKE = ["#8a8a96", "#6a6a76", "#b0b0bc"], FIRE = ["#ffe066", "#ff9a2e", "#ff5a2e"], WATER = ["#8fd4ff", "#ffffff", "#5aa8e8"], SNOW = ["#ffffff", "#dfe8f5", "#b8c8e0"];

  /* ---------- the guests ---------- */

  // A guest: about 5×11 pixels, feet at (x, y - lift). pose: stand, walk, run, dance, cheer, drink, sing, light, lie, dive (head
  // first in the snow). state: fire, soot, frost (covered in snow), ice (frozen), bald (no hat), snowhead.
  const SKIN = ["#ffcfa0", "#e0a070", "#a86a40", "#8fd16a", "#f0d8c8"];
  function newGuest(st, x) {
    return { st, x, lift: 0, dir: Math.random() < 0.5 ? -1 : 1, pose: "stand", skin: pick(SKIN), coat: pick(PARTY_COLORS), hat: pick(PARTY_COLORS), legs: pick(["#2a2a4a", "#4a2a2a", "#2a4a3a"]),
      p: Math.floor(rnd(0, 40)), idle: 0, act: null, busy: false };
  }
  function drawGuest(g) {
    const { t } = scene, k = t + g.p, y0 = g.st.y - Math.round(g.lift), x0 = Math.round(g.x);
    const put = (u, v, c) => {
      if (g.pose === "lie") P(x0 + (v - 4) * g.dir, y0 - 1 - (u + 1), c);
      else if (g.pose === "dive") { if (v < 5) P(x0 + u, y0 - 6 + v - 1, c); } // legs up, the rest is in the snow
      else P(x0 + u * g.dir, y0 - v - 1, c);
    };
    const soot = c => g.soot ? "#2a2830" : c, step = Math.floor(k / (g.pose === "run" ? 1 : 2)) % 2;
    const hop = (g.pose === "dance" && step) || (g.pose === "cheer" && k % 4 < 2) ? 1 : 0;
    // legs
    const moving = ["walk", "run", "dance", "dive"].includes(g.pose);
    put(moving && step ? 0 : -1, 0, soot(g.legs)); put(moving && step ? 0 : 1, 0, soot(g.legs)); put(-1, 1, soot(g.legs)); put(1, 1, soot(g.legs));
    const v = 2 + hop, crouch = g.pose === "light" ? 1 : 0, b = v - crouch;
    for (let i = 0; i < 3; i++) for (let u = -1; u <= 1; u++) put(u, b + i, soot(g.coat));
    // head
    for (let i = 3; i < 6; i++) for (let u = -1; u <= 1; u++) put(u, b + i, g.snowhead ? "#ffffff" : soot(g.skin));
    const blink = g.soot && k % 10 < 2;
    if (!blink) { put(1, b + 4, g.soot ? "#ffffff" : "#15101c"); if (g.soot) put(-1, b + 4, "#ffffff"); }
    if (g.pose === "sing" && k % 6 < 3) put(1, b + 3, "#7a0e14");
    if (g.snowhead) { put(2, b + 4, "#ff8a1f"); for (let u = -2; u <= 2; u += 4) for (let i = 3; i < 6; i++) put(u, b + i, "#dfe8f5"); for (let u = -1; u <= 1; u++) { put(u, b + 6, "#15101c"); put(u, b + 7, "#15101c"); } }
    else if (!g.bald) { for (let u = -1; u <= 1; u++) put(u, b + 6, g.hat); put(0, b + 7, "#ffffff"); put(0, b + 8, g.hat); }
    else if (g.soot) { put(-1, b + 6, "#2a2830"); put(1, b + 7, "#2a2830"); } // hair standing on end
    // arms
    const arm = soot(g.coat), hand = soot(g.skin);
    if (g.pose === "cheer" || g.pose === "run" || (g.pose === "dance" && k % 8 < 4)) { const w = k % 2; put(-2, b + 3, arm); put(2, b + 3, arm); put(-2 - w, b + 4, hand); put(2 + w, b + 4, hand); }
    else if (g.pose === "light") { put(2, b + 1, arm); put(3, b, hand); put(4, b, k % 2 ? "#ffe066" : "#ff9a2e"); }
    else if (g.pose === "dance") { put(-3, b + 2, hand); put(3, b + 2, hand); put(-2, b + 2, arm); put(2, b + 2, arm); }
    else if (g.pose === "drink") { const up = k % 24 < 12; put(2, b + (up ? 2 : 1), arm); put(3, b + (up ? 3 : 1), "#ffe066"); put(3, b + (up ? 4 : 2), "#ffffff"); put(-2, b + 1, arm); }
    else { put(-2, b + 1, arm); put(2, b + 1, arm); }
    if (g.frost) { for (let u = -1; u <= 1; u++) { put(u, b + 6, "#ffffff"); put(u, b + 2, "#ffffff"); } put(-2, b + 5, "#ffffff"); put(0, b + 7, "#ffffff"); }
    if (g.ice) { R(x0 - 4, y0 - 12, 9, 12, "rgba(143,212,255,0.55)"); R(x0 - 4, y0 - 12, 9, 1, "#ffffff"); R(x0 - 3, y0 - 10, 1, 5, "#ffffff"); }
    if (g.fire) for (let i = 0; i < 9 * g.fire; i++) { const u = Math.round(rnd(-2.5, 2.5)), h = Math.round(rnd(3, 11 + g.fire * 2)); P(x0 + u, y0 - h, FIRE[h > 9 ? 0 : i % 3]); }
    if (g.umbrella) { const uy = y0 - 17; for (let i = 0; i < 4; i++) R(x0 - 2 - i, uy + i, 5 + i * 2, 1, PARTY_COLORS[(i * 2) % 8]); R(x0, uy + 4, 1, 6, "#8a5a34"); }
    if (g.say) glyphAt(g.say, x0 + 3, y0 - 17 - (k % 8 < 4 ? 1 : 0), g.say === "!" ? "#ff5555" : "#ffe066");
  }
  function glyphAt(g, x, y, c) { GLYPHS[g].forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] === "1") P(x + i, y + r, c); }); }

  /* ---------- moves: generators, one step per yield ---------- */

  function* wait(n) { while (n-- > 0) yield; }
  function* go(g, x, v = 0.8) {
    x = Math.max(g.st.l + 3, Math.min(g.st.r - 3, x));
    g.pose = v > 1 ? "run" : "walk";
    while (Math.abs(g.x - x) > v) { g.dir = x > g.x ? 1 : -1; g.x += v * g.dir; yield; }
    g.x = x; g.pose = "stand";
  }
  // A jump from here to x, h pixels high.
  function* jump(g, x, h = 9, n = 9) { const x0 = g.x; g.dir = x > x0 ? 1 : -1; for (let i = 1; i <= n; i++) { g.x = x0 + (x - x0) * i / n; g.lift = Math.sin(i / n * Math.PI) * h; yield; } g.lift = 0; }
  function* fall(g, n = 20) { g.pose = "lie"; g.say = "star"; yield* wait(n); g.say = null; g.pose = "stand"; }
  function burn(g, k = 1) { g.fire = k; g.say = "!"; }
  // Head first into the snowdrift: hiss, kicking legs, and out again as a snowman.
  function* diveSnow(g) {
    const d = g.st.drift;
    yield* go(g, d + (g.x > d ? 11 : -11), 2);
    g.pose = "run"; yield* jump(g, d, 10);
    g.pose = "dive"; g.fire = 0; g.say = null; g.bald = true;
    puff(d, g.st.y - 6, 14, SNOW, 1.6, 0.1); puff(d, g.st.y - 8, 10, SMOKE);
    yield* wait(32);
    g.pose = "stand"; g.frost = true; puff(d, g.st.y - 6, 10, SNOW, 1.4, 0.1);
    yield* jump(g, d + (d < (g.st.l + g.st.r) / 2 ? 13 : -13), 7, 7);
    yield* wait(16);
    for (let i = 0; i < 6; i++) { g.dir = -g.dir; yield; yield; } // shakes it off
    puff(g.x, g.st.y - 7, 12, SNOW, 1.6, 0.1); g.frost = false; g.soot = false;
  }
  // Into the pond, and out of it as an ice block that slides away and cracks.
  function* divePond(g) {
    const p = g.st.pond, y = g.st.y;
    yield* go(g, p + (g.x > p ? 12 : -12), 2);
    g.pose = "run"; yield* jump(g, p, 11);
    g.hidden = true; g.fire = 0; g.say = null;
    puff(p, y - 2, 20, WATER, 2, 0.16); puff(p, y - 6, 10, SMOKE);
    for (let i = 0; i < 26; i++) { if (i % 5 === 0) spark(p + rnd(-3, 3), y - 1, 0, -0.3, 5, "#ffffff", 0); yield; }
    g.hidden = false; g.pose = "stand"; g.ice = true; g.bald = true;
    puff(p, y - 2, 14, WATER, 1.8, 0.16);
    const dir = p < (g.st.l + g.st.r) / 2 ? 1 : -1;
    yield* jump(g, p + 12 * dir, 9, 8);
    for (let v = 1.6; v > 0.1; v *= 0.88) { g.x = Math.max(g.st.l + 4, Math.min(g.st.r - 4, g.x + v * dir)); yield; }
    yield* wait(16);
    for (let i = 0; i < 8; i++) { g.x += i % 2 ? 1 : -1; yield; }
    g.ice = false; g.soot = false; puff(g.x, y - 6, 16, WATER, 1.6, 0.16);
    g.pose = "cheer"; yield* wait(10);
  }
  const quench = g => g.st.pond != null && Math.random() < 0.5 ? divePond(g) : diveSnow(g);
  // Lights the rocket at the bottle and steps back.
  function* light(st, g) {
    const side = g.x < st.launch ? -1 : 1;
    yield* go(g, st.launch + 5 * side, 1);
    g.dir = -side; g.pose = "light"; st.rocket = { a: Math.PI / 2, fuse: true };
    yield* wait(16);
  }
  const back = (st, g, d = 16) => go(g, st.launch + (g.x < st.launch ? -d : d), 1.8);
  // The rocket tips over towards dir.
  function* topple(st, dir) { for (let i = 1; i <= 5; i++) { st.rocket.a = Math.PI / 2 - dir * Math.PI / 2 * (i / 5) ** 2; yield; } yield* wait(3); }
  // The rocket races along the ground, following where() until it reaches it.
  function* chase(st, where, v = 2.6, max = 90) {
    const r = st.runner = { x: st.launch, y: st.y - 2, dx: 1, dy: 0 };
    st.rocket = null;
    while (max-- > 0) {
      const [x, y] = where(), dx = x - r.x, dy = y - r.y, d = Math.hypot(dx, dy);
      if (d <= v + 1) break;
      r.dx = dx; r.dy = dy; r.x += dx / d * v; r.y += dy / d * v + (dy ? 0 : (scene.t % 2 ? 0.6 : -0.6));
      spark(r.x - dx / d * 4, r.y, -dx / d * rnd(0.3, 1), rnd(-0.6, 0.2), 8, pick(FIRE)); spark(r.x - dx / d * 5, r.y, 0, -0.1, 12, pick(SMOKE), -0.02);
      yield;
    }
    st.runner = null;
    return r;
  }
  const boom = (x, y, s = 1) => { burst("parrot", Math.round(x), Math.round(y), s); puff(x, y, 14, FIRE, 2, 0.08); puff(x, y, 10, SMOKE, 1.2); };
  const others = (st, n, not = []) => shuffle(st.guests.filter(g => !not.includes(g))).slice(0, n);
  const cheer = st => { for (const g of st.guests) if (!g.busy) { g.pose = "cheer"; g.idle = 22; } };
  // Runs moves side by side until all are done.
  function* all(...gens) { let live = gens; while (live.length) { live = live.filter(x => !x.next().done); if (live.length) yield; } }

  /* ---------- little accidents: each gets its stage and the guests it uses (busy meanwhile) ---------- */

  const SKITS = {
    // it works, for once
    proper: [1, function* (st, [a]) { yield* light(st, a); yield* back(st, a); st.rocket = null; shoot(st.launch, st.y - 6, true); a.pose = "cheer"; cheer(st); yield* wait(30); }],
    // the rocket tips over and sets someone on fire
    sideways: [2, function* (st, [a, b]) {
      yield* light(st, a);
      const dir = b.x > st.launch ? 1 : -1;
      yield* all(back(st, a), topple(st, dir));
      a.say = "!";
      yield* chase(st, () => [b.x, st.y - 3]);
      puff(b.x, st.y - 5, 16, FIRE, 1.8, 0.08); burn(b); a.say = null;
      yield* go(b, b.x - 16 * dir, 2.2); yield* go(b, b.x + 22 * dir, 2.2); yield* go(b, b.x - 14 * dir, 2.2);
      yield* quench(b);
    }],
    // the rocket follows whoever lit it, right into the pond
    chase: [1, function* (st, [a]) {
      yield* light(st, a); yield* topple(st, a.x > st.launch ? 1 : -1);
      a.say = "!";
      const run = function* () { yield* go(a, st.r - 6, 2.4); yield* go(a, st.l + 6, 2.4); yield* go(a, st.pond + (a.x > st.pond ? 12 : -12), 2.4); a.pose = "run"; yield* jump(a, st.pond, 11); a.hidden = true; puff(st.pond, st.y - 2, 18, WATER, 2, 0.16); };
      yield* all(run(), chase(st, () => a.hidden ? [st.pond, st.y] : [a.x - a.dir * 7, st.y - 3], 2.6, 400));
      yield* wait(14);
      puff(st.pond, st.y - 3, 40, WATER, 3.2, 0.16); boom(st.pond, st.y - 24, 1);
      a.hidden = false; a.say = null; a.soot = true; a.bald = true; a.pose = "cheer";
      const dir = st.pond < (st.l + st.r) / 2 ? 1 : -1;
      yield* jump(a, st.pond + 20 * dir, 26, 16); yield* fall(a, 22); yield* wait(14);
      a.soot = false;
    }],
    // hooked on the rocket: up it goes, and down again with an umbrella or into the snowdrift
    ride: [1, function* (st, [a]) {
      yield* light(st, a); st.rocket = null; a.x = st.launch + 2; a.pose = "cheer"; a.say = "!";
      const top = Math.max(16, Math.min(60, st.head)), x0 = a.x;
      for (let v = 0.6; a.lift < top; v += 0.25) { a.lift += v; a.x = x0 + Math.sin(a.lift / 7) * 3; a.onRocket = true; spark(a.x - 3, st.y - a.lift, rnd(-0.3, 0.3), 1, 9, pick(FIRE)); yield; }
      a.onRocket = false; a.say = null; boom(a.x, st.y - a.lift - 10, 1); a.soot = true; a.bald = true;
      yield* wait(8);
      if (Math.random() < 0.5) {
        a.umbrella = true; a.pose = "stand"; const x = a.x;
        for (let i = 0; a.lift > 0; i++) { a.lift = Math.max(0, a.lift - 0.7); a.x = x + Math.sin(i / 7) * 5; yield; }
        a.umbrella = false; yield* wait(12); a.pose = "cheer"; yield* wait(14); a.soot = false;
      } else {
        const x = a.x, h = a.lift, n = 12; a.pose = "run";
        for (let i = 1; i <= n; i++) { a.x = x + (st.drift - x) * i / n; a.lift = h * (1 - (i / n) ** 2); yield; }
        yield* diveSnow(a);
      }
    }],
    // it won't go off, so everybody has a closer look
    dud: [3, function* (st, [a, b, c]) {
      yield* light(st, a); yield* back(st, a, 14); st.rocket.fuse = false; yield* wait(18);
      a.say = "?"; yield* wait(10);
      yield* all(go(a, st.launch - 5), go(b, st.launch + 5), go(c, st.launch + 10));
      a.dir = 1; b.dir = c.dir = -1; a.pose = "light"; a.say = null; b.say = "?"; yield* wait(26);
      b.say = null; st.rocket.fuse = true; yield* wait(5); st.rocket = null;
      boom(st.launch, st.y - 18, 1); puff(st.launch, st.y - 6, 40, SMOKE, 2);
      for (const g of [a, b, c]) { g.soot = g.bald = true; g.pose = "stand"; }
      yield* wait(30);
      puff(b.x, st.y - 8, 5, SMOKE, 0.6); yield* wait(12);
      yield* fall(c, 10); yield* fall(a, 12); a.pose = b.pose = c.pose = "cheer"; yield* wait(20);
      for (const g of [a, b, c]) g.soot = false;
    }],
    // a hat catches fire, and a friend helps with a drink
    drink: [2, function* (st, [a, b]) {
      yield* light(st, a); yield* back(st, a, 12); st.rocket = null; shoot(st.launch, st.y - 6, true);
      a.pose = "cheer"; yield* wait(8); burn(a, 0.4); a.pose = "stand"; a.say = "?"; yield* wait(12); a.say = "!";
      yield* go(b, a.x + (b.x > a.x ? 9 : -9), 1.8); b.dir = a.x > b.x ? 1 : -1; b.pose = "drink"; yield* wait(8);
      for (let i = 0; i < 12; i++) spark(b.x + b.dir * 3, st.y - 7, b.dir * rnd(0.6, 1.4), rnd(-0.9, -0.2), 9, "#ffe066");
      yield* wait(6); puff(a.x, st.y - 8, 24, FIRE, 2.2, 0.02); burn(a, 2.2); b.say = "!"; b.pose = "run";
      yield* go(a, a.x > (st.l + st.r) / 2 ? st.l + 8 : st.r - 8, 2.4); b.say = null;
      yield* quench(a);
    }],
    // the cork flies and a row of guests goes down like dominoes
    cork: [4, function* (st, gs) {
      const [a, ...row] = gs, x = Math.max(st.l + 12, Math.min(st.r - 30, st.launch + 8));
      yield* all(go(a, x - 12), ...row.map((g, i) => go(g, x + i * 7, 1.2)));
      for (const g of row) { g.dir = -1; g.pose = "drink"; }
      a.dir = 1; a.bottle = true;
      for (let i = 0; i < 26; i++) { a.lift = i % 2; yield; }
      a.lift = 0; a.popped = 20;
      for (let cx = a.x + 4, cy = st.y - 9; cx < row[0].x - 1; cx += 1.6) { st.cork = [cx, cy]; yield; }
      st.cork = null; puff(row[0].x, st.y - 8, 6, ["#ffe066", "#ffffff"], 1);
      for (const g of row) { g.pose = "lie"; g.say = "star"; puff(g.x, st.y - 2, 5, SNOW, 1, 0.1); yield* wait(4); }
      a.bottle = false; a.pose = "drink"; yield* wait(24);
      for (const g of row) { g.say = null; g.pose = "cheer"; yield* wait(4); }
      yield* wait(10);
    }],
    // the snowman loses its head, and somebody gets it
    snowman: [3, function* (st, [a, b, c]) {
      const dir = st.launch < (st.l + st.r) / 2 ? 1 : -1, sx = Math.max(st.l + 6, Math.min(st.r - 6, st.launch + 26 * dir));
      const bx = sx + 13 * dir > st.r - 3 || sx + 13 * dir < st.l + 3 ? sx - 11 * dir : sx + 13 * dir;
      st.snowman = { x: sx, head: true }; puff(sx, st.y - 6, 10, SNOW, 1.2, 0.1);
      yield* all(light(st, a), go(b, bx, 1)); b.pose = "drink";
      yield* all(back(st, a), topple(st, dir)); yield* chase(st, () => [sx, st.y - 11]);
      puff(sx, st.y - 12, 16, SNOW, 1.8, 0.1); st.snowman.head = false;
      for (let i = 1; i <= 10; i++) { st.head2 = [sx + (b.x - sx) * i / 10, st.y - 12 - Math.sin(i / 10 * Math.PI) * 14]; yield; }
      st.head2 = null; b.snowhead = true; b.pose = "stand"; yield* wait(8); b.say = "?";
      yield* go(b, b.x - 14 * dir, 0.7); yield* go(b, b.x + 8 * dir, 0.7);
      yield* go(c, b.x + 8 * dir, 1.4); yield* go(b, c.x - 3 * dir, 1.2); b.say = null;
      b.snowhead = false; puff(b.x, st.y - 8, 16, SNOW, 1.6, 0.1); yield* all(fall(b), fall(c));
      st.snowman = null; puff(sx, st.y - 5, 16, SNOW, 1.4, 0.1);
    }],
    // through the front door, once round the house and out of the chimney
    house: [1, function* (st, [a]) {
      const h = scene.house;
      yield* light(st, a); yield* all(back(st, a), topple(st, h.x + 33 > st.launch ? 1 : -1)); a.say = "!";
      yield* chase(st, () => [h.x + 33, h.y - 3], 3.4, 160);
      puff(h.x + 33, h.y - 4, 10, FIRE, 1.4); houseParty = 40; a.say = "?"; yield* wait(38);
      puff(h.x + 49, h.y - 46, 30, SMOKE, 1.6); boom(h.x + 49, h.y - 58, 1); a.say = null; cheer(st); yield* wait(26);
    }],
    // everybody joins the conga
    conga: [3, function* (st, gs) {
      const line = st.guests.filter(g => !g.busy || gs.includes(g)), from = st.l + 8;
      for (const g of line) g.busy = true;
      yield* all(...line.map((g, i) => go(g, from + (line.length - 1 - i) * 7, 1.4)));
      for (let k = 0, dir = 1, x = line[0].x; k < 150; k++) {
        if (x > st.r - 6) dir = -1; if (x < st.l + 6 + line.length * 7) dir = 1;
        x += 0.6 * dir; line.forEach((g, i) => { g.dir = dir; g.x = x - i * 7; g.pose = "dance"; g.p = i * 2; });
        yield;
      }
      line.forEach(g => { if (!gs.includes(g)) g.busy = false; });
    }]
  };

  /* ---------- the stages ---------- */

  // Stretches of snow (the near hills or the ridge with the town) that no card covers, wide enough for a party.
  function findStages() {
    const { W, H, house } = scene, out = [];
    const snow = (x, y) => Math.min(scene.ground(x), scene.farY(x)) <= y - 1;
    for (let n = 0; n < 2; n++) {
      let best = null;
      for (let y = house.y - 1; y < H - 3; y += y < house.y + 12 ? 1 : 4) for (let l = 0, x = 0; x <= W; x += 2) {
        const ok = x < W && scene.free(x, Math.min(W, x + 2), y - 20, y + 1) && snow(x, y) && !(x > house.x - 12 && x < house.x + 66 && y < house.y + 14)
          && !out.some(s => Math.abs(s.y - y) < 26 && x > s.l - 6 && x < s.r + 6);
        if (ok) continue;
        const w = Math.min(x - l, 170);
        const score = w - Math.abs(y - house.y) * 0.25;
        if (w >= 74 && (!best || score > best.score)) best = { l: l + (x - l - w) / 2, r: l + (x - l + w) / 2, y, score };
        l = x + 2;
      }
      if (best) out.push(best);
    }
    if (out.length) return out;
    // no snow in sight (laptops): the party is on top of a card, beside the crew, and scrolls with it
    for (const c of scene.covers) {
      const w = Math.min(120, (c.r - c.l) * 0.65), l = c.l + 4, y = Math.floor(c.t) - 1;
      if (w >= 74 && y < H && scene.free(l, l + w, y - 14, y)) return [{ l, r: l + w, y, onCard: true }];
    }
    return out;
  }
  function layout() {
    const { W, H } = scene, spots = findStages();
    // the same places as before (only the data was refreshed): the party just goes on
    if (spots.length === stages.length && spots.every((s, i) => ["l", "r", "y"].every(k => Math.abs(s[k] - stages[i][k]) < 1))) return;
    shells = []; rockets = []; sparks = [];
    stages = spots.map(s => {
      const w = s.r - s.l, st = Object.assign(s, { drift: Math.round(s.l + 11), pond: Math.round(s.r - 12), launch: Math.round(s.l + w * rnd(0.42, 0.58)), skit: null, next: scene.t + Math.round(rnd(1, 3) * FPS), deck: [] });
      st.head = 16; // room above for rides
      while (st.head < 60 && scene.free(st.launch - 8, st.launch + 8, st.y - st.head - 24, st.y)) st.head += 4;
      st.guests = Array.from({ length: Math.max(4, Math.min(9, Math.round(w / 17))) }, () => newGuest(st, rnd(s.l + 22, s.r - 24)));
      return st;
    });
    confetti = Array.from({ length: Math.round(W * H / 1100) }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(0.25, 0.6), c: pick(PARTY_COLORS), p: rnd(0, 6) }));
  }
  function idle(g) { // what guests do between accidents
    if (g.idle-- > 0) {
      if (g.pose === "walk") { g.x += 0.45 * g.dir; if (g.x < g.st.l + 22) g.dir = 1; if (g.x > g.st.r - 24) g.dir = -1; }
      return;
    }
    g.bald = false; g.say = null;
    g.pose = pick(["dance", "dance", "drink", "drink", "sing", "sing", "walk", "cheer"]);
    g.dir = Math.random() < 0.5 ? -1 : 1; g.idle = Math.round(rnd(2, 6) * FPS);
  }
  function reset(g) { Object.assign(g, { busy: false, lift: 0, say: null, fire: 0, soot: false, frost: false, ice: false, hidden: false, umbrella: false, onRocket: false, snowhead: false, bottle: false, popped: 0, pose: "cheer", idle: 14 }); }
  function stepStage(st) {
    if (!st.skit && scene.t >= st.next) {
      if (!st.deck.length) st.deck = shuffle(Object.keys(SKITS)); // every accident once, then again
      const [n, play] = SKITS[st.deck.pop()], cast = others(st, n);
      if (cast.length === n) { cast.forEach(g => { reset(g); g.busy = true; g.pose = "stand"; }); st.cast = cast; st.skit = play(st, cast); }
    }
    if (st.skit && st.skit.next().done) {
      for (const g of st.cast) reset(g);
      Object.assign(st, { skit: null, rocket: null, runner: null, cork: null, snowman: null, head2: null, next: scene.t + Math.round(rnd(1.5, 4) * FPS) });
    }
    for (const g of st.guests) {
      if (!g.busy) idle(g);
      if (g.fire && scene.t % 2) spark(g.x, st.y - g.lift - 9, rnd(-0.3, 0.3), -0.5, 9, pick(SMOKE), -0.03);
      if (g.popped) { g.popped--; spark(g.x + 4 * g.dir, st.y - 9, g.dir * rnd(0.3, 1.2), rnd(-1.2, -0.3), 9, pick(["#ffffff", "#ffe066"])); }
    }
  }

  function drawStage(st) {
    const { pal, t } = scene, y = st.y, shade = pal.groundShade;
    // the pond: a hole in the ice
    R(st.pond - 9, y - 2, 19, 1, "#dff2ff"); R(st.pond - 10, y - 1, 21, 2, "#2f6fb0"); R(st.pond - 8, y + 1, 17, 1, "#24588e");
    P(st.pond - 6 + Math.floor(t / 5) % 9, y - 1, "#8fd4ff"); P(st.pond + 5 - Math.floor(t / 7) % 8, y, "#8fd4ff");
    // the snowman and the bottle the rockets stand in
    const m = st.snowman;
    if (m) {
      R(m.x - 3, y - 5, 7, 5, "#ffffff"); R(m.x - 2, y - 9, 5, 4, "#ffffff"); R(m.x + 2, y - 5, 2, 5, shade); R(m.x - 4, y - 1, 9, 1, shade); P(m.x, y - 7, "#15101c"); P(m.x, y - 4, "#15101c");
      R(m.x - 2, y - 10, 5, 1, "#e0262b");
      if (m.head) snowHead(m.x, y - 13);
    }
    R(st.launch - 1, y - 4, 3, 4, "#2e8b3e"); P(st.launch, y - 5, "#5fc070"); P(st.launch - 1, y - 3, "#8fe09a");
    if (st.rocket) {
      const a = st.rocket.a, dx = Math.cos(a), dy = -Math.sin(a), up = Math.max(0, Math.sin(a));
      rocketAt(st.launch + dx * 4, y - 2 - 6 * up, dx, dy);
      if (st.rocket.fuse) P(st.launch + dx * -1 + (t % 2 ? 1 : -1), y - 2 - 4 * up, t % 2 ? "#ffffff" : "#ff9a2e");
    }
    const inSnow = g => g.pose === "dive";
    for (const g of st.guests) if (!g.hidden && !inSnow(g)) guest(g);
    for (const g of st.guests) if (inSnow(g)) drawGuest(g);
    // the snowdrift, in front of whoever is in it
    [[4, 7], [7, 5], [9, 4], [11, 2], [12, 1]].forEach(([w, h], i) => R(st.drift - w, y - h, w * 2, h, i ? "#ffffff" : shade));
    R(st.drift - 11, y - 1, 23, 1, shade); R(st.drift + 3, y - 4, 4, 1, shade); R(st.drift - 6, y - 3, 3, 1, shade); R(st.drift - 3, y - 7, 6, 1, shade);
    if (st.runner) rocketAt(st.runner.x, st.runner.y, st.runner.dx, st.runner.dy);
    if (st.cork) R(st.cork[0], st.cork[1], 2, 1, "#d8a060");
    if (st.head2) snowHead(Math.round(st.head2[0]), Math.round(st.head2[1]));
  }
  function snowHead(x, y) { R(x - 2, y - 1, 5, 4, "#ffffff"); R(x - 1, y - 2, 3, 1, "#15101c"); R(x - 1, y - 4, 3, 2, "#15101c"); P(x - 1, y, "#15101c"); P(x + 1, y, "#15101c"); P(x + 2, y + 1, "#ff8a1f"); P(x + 3, y + 1, "#ff8a1f"); }
  function guest(g) {
    const y = g.st.y - Math.round(g.lift), x = Math.round(g.x), k = scene.t + g.p;
    if (!g.lift) R(x - 2, g.st.y, 5, 1, "rgba(20,10,40,0.3)");
    if (g.onRocket) rocketAt(x - 3, y - 8, 0, -1);
    drawGuest(g);
    if (g.bottle) { R(x + 3 * g.dir, y - 7, 1, 4, "#2e8b3e"); P(x + 3 * g.dir, y - 8, "#5fc070"); }
    if (!g.busy && g.pose === "sing") { const a = k % 20; glyphAt("note", x + 3 + (a >> 2), y - 13 - (a >> 1), PARTY_COLORS[(g.p + Math.floor(k / 20)) % 8]); }
  }

  /* ---------- hooks for the scene ---------- */

  function step() {
    const { W, H, t } = scene;
    if (t >= nextShell) { // the town's own fireworks
      nextShell = t + Math.round(rnd(1.6, 3.4) * FPS);
      if (shells.length < (W < 260 ? 2 : 4)) { const x = rnd(4, W - 4); shoot(x, scene.farY(x) - 6, false); }
    }
    for (const s of shells) s.age++;
    shells = shells.filter(s => s.age < BURST + HOLD + FADE);
    for (const r of rockets) {
      r.k++;
      const f = r.k / 16, e = 1 - (1 - f) ** 1.6, px = r.x, py = r.y;
      r.x = r.x0 + (r.tx - r.x0) * f + Math.sin(f * 9) * 1.5; r.y = r.y0 + (r.ty - r.y0) * e; r.dx = r.x - px; r.dy = r.y - py;
      spark(r.x, r.y + 2, rnd(-0.2, 0.2), 0.3, 7, pick(FIRE), 0.03);
    }
    rockets = rockets.filter(r => r.k < 16);
    for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += s.g; s.life--; }
    sparks = sparks.filter(s => s.life > 0);
    for (const c of confetti) { c.y += c.v; c.x += Math.sin(t / 8 + c.p) * 0.3; if (c.y > H) { c.y = -1; c.x = rnd(0, W); } }
    if (houseParty) houseParty--;
    stages.forEach(stepStage);
  }
  // Behind the house: the bursts and the town's rockets.
  function sky() { shells.forEach(drawShell); for (const r of rockets) if (!r.front && r.k) rocketAt(r.x, r.y, r.dx, r.dy); }
  // In front of it: the party.
  function ground(windows) {
    if (houseParty) windows.forEach((w, i) => R(w.x, w.y, 4, 5, PARTY_COLORS[(i * 3 + Math.floor(scene.t / 5)) % 8])); // the rocket is in the house
    for (const c of confetti) R(c.x, c.y, Math.sin(scene.t / 4 + c.p) > 0 ? 2 : 1, 1, c.c);
    const dy = stages.some(s => s.onCard) ? -Math.round(scrollY / scene.PX) : 0;
    scene.shift(dy);
    stages.forEach(drawStage);
    for (const r of rockets) if (r.front && r.k) rocketAt(r.x, r.y, r.dx, r.dy);
    for (const s of sparks) P(s.x, s.y, s.life < s.max / 3 ? labHex(s.c, 0.5) : s.c);
    scene.shift(-dy);
  }

  /* ---------- the cards and the crew (canvas #crew, cc; positions in page pixels, scaled by CPX) ---------- */

  function setCards(cards, slots) {
    cardList = cards.map((c, i) => ({ l: c.l, r: c.r, t: c.t, i,
      left: slots.some(s => s.y === c.t && s.a >= c.l && s.a < c.l + 20), right: slots.some(s => s.y === c.t && s.b <= c.r && s.b > c.r - 20) })); // room above its corners
  }
  function cards(cc, CPX, CH) {
    const { t } = scene;
    const px = (x, y, c, w = 1, h = 1) => { cc.fillStyle = c; cc.fillRect(Math.round(x), Math.round(y), w, h); };
    for (const c of cardList) {
      const l = Math.round(c.l / CPX), r = Math.round(c.r / CPX), y = Math.round((c.t - scrollY) / CPX), n = c.i * 3;
      if (y > CH + 20 || y < -40) continue;
      // bunting along the top edge, small enough to stay above the card's title
      const span = Math.max(12, (r - l) / Math.max(1, Math.round((r - l) / 30)));
      for (let x = l + 3; x < r - 3; x++) {
        const f = ((x - l) % span) / span, sag = Math.round(Math.sin(f * Math.PI) * 1.4);
        px(x, y + sag, "#8a7d9c");
        const k = (x - l) % 5, col = PARTY_COLORS[(Math.floor((x - l) / 5) + n) % 8], sway = Math.sin(t / 9 + x / 14) > 0.6 ? 1 : 0;
        if (k < 3) { px(x, y + sag + 1, col); if (k === 1) px(x + sway, y + sag + 2, col, 1, CPX < 3 ? 2 : 1); }
      }
      // confetti on the edge, curly streamers down both sides
      for (let x = l + 6; x < r - 6; x += 3) if (labHash(x * 7 + c.i * 101) < 0.3) px(x, y - 1, PARTY_COLORS[(x + n) % 8]);
      for (const [sx, k] of [[l - 1, 0], [r + 1, 3]]) for (let i = 0; i < 22; i++) px(sx + Math.round(Math.sin(i / 1.8 + t / 10 + k) * 1.2), y + 2 + i, PARTY_COLORS[(n + k + (i >> 3)) % 8]);
      if (c.left) partyHat(px, l + 4, y - 1, PARTY_COLORS[(n + 2) % 8], PARTY_COLORS[(n + 5) % 8]);
      if (c.right) [[-9, 11, 1], [-4, 14, 4], [0, 10, 6]].forEach(([dx, h, k]) => { // balloons
        const bx = r - 5 + dx + Math.round(Math.sin(t / 11 + k) * 1.2), by = y - h - 5, col = PARTY_COLORS[(n + k) % 8];
        for (let i = 0; i < h; i++) px(bx + 2 + (r - 7 - bx) * i / h, by + 6 + i * (h - 1) / h, "rgba(200,200,220,0.8)");
        px(bx + 1, by, col, 3, 6); px(bx, by + 1, col, 5, 4); px(bx + 1, by + 1, "#ffffff", 1, 2);
      });
    }
  }
  function partyHat(px, x, y, c1, c2) { [1, 1, 3, 3, 5, 5, 7].forEach((w, i) => px(x - (w >> 1), y - 6 + i, !i ? "#ffffff" : i % 2 ? c1 : c2, w)); }
  // A small party hat on a crew member's sprite, on top of whatever it wears already.
  function hat(cc, frame, x, top, flip, seed) {
    const row = frame[0], a = row.search(/[^.]/), b = row.length - [...row].reverse().join("").search(/[^.]/);
    const mid = x + (flip ? row.length - (a + b) / 2 : (a + b) / 2);
    const c1 = PARTY_COLORS[seed % 8], c2 = PARTY_COLORS[(seed + 3) % 8];
    [[1, "#ffffff"], [1, c1], [3, c2], [3, c1], [5, c2]].forEach(([w, c], i) => { cc.fillStyle = c; cc.fillRect(Math.round(mid - w / 2), top - 4 + i, w, 1); });
  }
  const crewAct = () => pick(["drink", "dance", "dance", "song", "horn", "sparkler", "tipsy"]);
  // What a celebrating crew member holds or does; front: the column in front of it, d: the way it faces.
  function crewEffect(cc, act, k, x, top, w, flip) {
    const d = flip ? -1 : 1, front = flip ? x - 1 : x + w, seed = Math.floor(k / 24);
    const px = (px2, py, c, pw = 1, ph = 1) => { cc.fillStyle = c; cc.fillRect(Math.round(d < 0 ? px2 - pw + 1 : px2), Math.round(py), pw, ph); };
    const note = (nx, ny, c) => { cc.fillStyle = c; GLYPHS.note.forEach((row, r) => { for (let i = 0; i < 4; i++) if (row[i] === "1") cc.fillRect(Math.round(nx) + i, Math.round(ny) + r, 1, 1); }); };
    if (act === "drink") { // a glass of champagne
      const y = top + (k % 28 < 14 ? 3 : 7);
      px(front, y, "#ffffff"); px(front + 2 * d, y, "#ffffff"); px(front, y + 1, "#ffe066", 3); px(front, y + 2, "#ffd23f", 3); px(front + d, y + 3, "#ffffff", 1, 2); px(front, y + 5, "#ffffff", 3);
      px(front + d, y - 1 - (k % 5), "#fff6c0");
    } else if (act === "dance" || act === "song") {
      for (let i = 0; i < 2; i++) { const a = (k + i * 9) % 18; note(front + d * (a / 3) - (flip ? 4 : 0), top + 3 - a / 2, PARTY_COLORS[(seed + i * 3) % 8]); }
    } else if (act === "horn") { // a party horn that rolls out and back
      const n = [1, 3, 6, 8, 8, 8, 5, 2][Math.floor(k / 2) % 8];
      for (let i = 0; i < n; i++) px(front + i * d, top + 7, i % 2 ? "#ff6b6b" : "#ffe066", 1, 2);
      if (n < 3) px(front + n * d, top + 6, "#ffe066", 2, 3);
    } else if (act === "sparkler") {
      px(front, top + 5, "#8a8a96", 1, 5);
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + k * 0.5, r = 1 + (i * 7 + k) % 4; px(front + Math.cos(a) * r, top + 4 + Math.sin(a) * r, i % 3 ? "#ffe066" : "#ffffff"); }
    }
  }

  // Where the crew mustn't walk: a card's top edge right in front of a stage (page pixels per scene pixel: PX).
  const keepOut = (y, PX) => stages.filter(s => y > (s.y - 6) * PX && y < (s.y + 18) * PX).map(s => [s.l * PX, s.r * PX]);

  return { keepOut, layout, step, sky, ground, setCards, cards, onCard: () => stages.some(s => s.onCard), hat, crewAct, crewEffect };
}
