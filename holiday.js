"use strict";

// The board's animated background, holiday edition: pixel art in the style of late-80s 16-colour adventure games, a
// gothic Halloween town that tries its best at Christmas. All of it LGT's own (no characters from films or games):
// - the scene (canvas #lab, fixed behind the page): a twilight/night sky with snow falling, a big full moon that a
//   witch on a broom crosses now and then, snowy hills with gravestones, a town and a power plant on a distant ridge,
//   and a crooked three-storey snow-covered house strung with thousands of lights, a wreath and jack-o'-lanterns in
//   Santa hats. It stands where no card covers it (on phones just above the first card), on a flat hilltop. Every 45
//   seconds the house switches its lights on and the town's power gives out (the light show, at showState). Shadows pass its lit windows, bats circle the tower, an owl blinks in the bauble
//   tree and a cat sits on the fence; now and then a ghost in a Santa hat drifts out, someone with a lantern walks up
//   the path, and a present falls from the sky and lands beside the house with a glow.
// - the easter egg: a wrapped present beside the house that wiggles now and then. Hovering over it (a tap on phones)
//   opens the lid and the owner's party parrot rises out and dances until the pointer leaves.
// - the crew (canvas #crew, fixed above the cards, clicks pass through): holiday monsters that stand on the top edges
//   of cards with free space above them, walk along them and stop to do their thing (toss a present, sing carols...).
// Light and dark mode differ only in palette (twilight and night). Paused while the tab is hidden.

const LAB_FPS = 12;
const EGA = {
  black: "#000000", blue: "#0000aa", green: "#00aa00", cyan: "#00aaaa", red: "#aa0000", magenta: "#aa00aa",
  brown: "#aa5500", gray: "#aaaaaa", dgray: "#555555", lblue: "#5555ff", lgreen: "#55ff55", lcyan: "#55ffff",
  lred: "#ff5555", lmagenta: "#ff55ff", yellow: "#ffff55", white: "#ffffff"
};
const LAB_PALETTES = {
  light: { sky: ["#1a0a2e", "#24103f", "#331753", "#472068", "#5e2c7c"], star: EGA.white, star2: "#ffd27a",
    cloud: "#6a5a8a", cloudShade: "#4d4070", moon: "#fff2c0", moonShade: "#e3d29c", bat: "#120818", cat: "#120818",
    snow: "#ffffff", ground: "#dfe8f5", groundShade: "#c3cee4", path: "#8f9bba", stone: "#6d6880",
    far: "#5a5480", town: "#2a1540", townHi: "#34204c", townWin: "#ffcf6a", steam: "#d8cce8" },
  dark: { sky: ["#000000", "#04020a", "#090514", "#0f0920", "#160d2c"], star: EGA.white, star2: "#ffd27a",
    cloud: "#2a2440", cloudShade: "#1c1830", moon: "#f4e8b8", moonShade: "#d2c38e", bat: "#4a3d6a", cat: "#3a3350",
    snow: "#e8eef8", ground: "#b9c6dc", groundShade: "#9fadc8", path: "#5d6888", stone: "#4f4a62",
    far: "#262840", town: "#1f1934", townHi: "#2b2446", townWin: "#ffcf6a", steam: "#8a80a0" }
};

/* ---------- the crew: sprites face right, "." is transparent ---------- */

// Each character: colours, the standing/walking frames (legs swap), an action pose (rows replaced by index)
// and the effect drawn while acting. All of them LGT's own holiday monsters.
const CREW = {
  pumpkin: { // a jack-o'-lantern head in a Santa hat; tosses a present
    colors: { W: "#ffffff", r: "#d42a2a", o: "#ff8a1f", O: "#c45a00", y: "#ffe066", g: "#2e8b3e", G: "#1f5e2a", b: "#1a1a1a", B: "#ffd23f" },
    rows: [".......WW.", "......rr..", ".....rrr..", "....rrrr..", "..WWWWWWW.", "..oOoooOo.", ".ooyooyooo", ".oOoooooOo",
      ".ooyyyyoo.", "..oooooo..", "...gggg...", ".GgggWggG.", "..gggWgg..", "..bbbBbb..", "..gggggg.."],
    legs: [["..gg.gg...", "..gg.gg...", ".bbb.bbb.."], ["...ggg....", "...g.g....", "..bb.bb..."]],
    act: { 11: "G.gggWgg.G", 10: "G..gggg..G" }, effect: "gift" },
  vampire: { // sings carols
    colors: { k: "#15101c", p: "#dfe6f0", R: "#c4141a", w: "#ffffff", r: "#7a0e14" },
    rows: ["..kkkkk...", ".kkkkkkk..", ".kppkppk..", ".kpRppRp..", "..pppppp..", "..pwppwp..", "...pppp...", "....pp....",
      "kkkwwwkkk.", "krkwRwkrk.", "krkkRkkrk.", "krkkkkkrk.", ".kkkkkkk.."],
    legs: [["..kk.kk...", "..kk.kk...", ".kkk.kkk.."], ["...kkk....", "...k.k....", "..kk.kk..."]],
    act: { 6: "...pkkp...", 9: "rrkwRwkrr.", 10: "r.kkRkk.r." }, effect: "sing" },
  witch: { // a holly sprig on her hat and a star wand
    colors: { m: "#5b2a86", g: "#2e8b3e", R: "#e0262b", h: "#ff7a1a", s: "#8fd16a", k: "#15101c", d: "#4a2470", y: "#ffe066", b: "#7a4a2a" },
    rows: [".....m....", "....mm....", "....mmm...", "...mmgRm..", ".mmmmmmmmm", "..hssssh..", ".hhskssk..", ".hhsssss..",
      ".h..sss...", "...dddd..y", "..dddddd.b", ".sdddddsb.", "..dddddd..", ".dddddddd."],
    legs: [["...k..k...", "...k..k...", "..kk.kk..."], ["....kk....", "....kk....", "...kk.k..."]],
    act: { 9: "...dddd.yy", 10: "..ddddddb.", 11: ".sdddddb.." }, effect: "sparkle" },
  snowman: { // a snowman with a carved pumpkin for a head; stands still and lets it snow
    colors: { k: "#15101c", o: "#ff8a1f", O: "#c45a00", y: "#ffe066", r: "#d42a2a", w: "#f4f8ff", l: "#b8c8e0", b: "#6a4a2a" },
    rows: ["...kkkk...", "...kkkk...", "..kkkkkk..", "...oooo...", "..oyOOyo..", "..oOooOo..", "..oyyyyo..", "...oooo...",
      "..rrrrrr..", "b.wwrwww.b", ".bwwrwwlb.", "..wwwwwl..", ".wwwkwwwl.", ".wwwwwwwl.", ".wwwkwwwl.", "..wwwwll.."],
    legs: [[".lllllll.."]], still: true, act: { 4: "..okOOko.." }, effect: "snow" },
  elf: { // a little skeleton in an elf's hat with a bell
    colors: { G: "#2e9b3e", y: "#ffd23f", W: "#f2efe6", k: "#15101c", r: "#d42a2a" },
    rows: [".....Gy...", "....GG....", "...GGG....", "..GGGGG...", "..WWWWW...", "..WkWkW...", "..WWWWW...", "...kWk....",
      "...WWW....", "....W.....", "..rrrrrr..", ".WrrrrrrW.", ".W.ryyr.W.", "...rrrr..."],
    legs: [["...W..W...", "...W..W...", "..GG..GG.."], ["....WW....", "....WW....", "...GGGG..."]],
    act: { 9: "W...W...W.", 10: "W.rrrrrr.W", 11: "..rrrrrr..", 12: "...ryyr..." }, effect: "jingle" },
  mummy: { // tangled up in fairy lights; stands still and lets them blink
    colors: { w: "#ddddcc", l: "#aaaa99", a: "#f4f4e8", d: "#77776a", e: "#555544", k: EGA.black, x: "#2e8b3e" },
    rows: ["...wlww...", "..wlwwlw..", "..wwlwww..", "..eewwee..", "..wwwlww..", "...lwwl...", "....ww....", ".xwlwwlw..",
      ".wxlwwlww.", ".aaxadaaa.", ".daaxaaad.", "..wdwxdw..", "..wlwwxw..", "..wwwlwxl.", "...wlwl.x."],
    legs: [["...lwwl...", "...wwlw...", "...wlww...", "..llllll.."]], still: true,
    act: { 4: "..wwkwww.." }, effect: "lights" },
  monster: { // a stitched-up monster in a reindeer-antler headband; its red nose glows
    colors: { B: "#9a6a3a", k: "#15101c", f: "#86b86f", R: "#ff2a2a", g: "#9a9aa8", j: "#3a3a55", d: "#22222e" },
    rows: ["B..B.B..B.", ".BB...BB..", "..BB.BB...", "..kkkkkk..", "..kkkkkk..", "..ffffff..", "g.fkffkf.g", "..fffRff..",
      "..fkkkkf..", "...ffff...", ".jjjjjjj..", "fjjjjjjjf.", "f.jjjjj.f.", "..jjjjj..."],
    legs: [["..dd.dd...", "..dd.dd...", ".kkk.kkk.."], ["...ddd....", "...d.d....", "..kk.kk..."]],
    act: {}, effect: "glow" },
  devil: { // a little devil throwing candy canes
    colors: { k: "#15101c", r: "#d42a2a", R: "#8e1414", s: "#ffb08a" },
    rows: ["..k....k..", "..kr..rk..", "..rrrrrr..", "..rssssr..", "..rkssks..", "..rssssr..", "...sRRs...", "....ss....",
      "..rrrrrr..", ".srrrrrrs.", ".s.rrrr.s.", "...rrrr..r", "...rrrr.r."],
    legs: [["...rr.rr..", "...rr.rr..", "..kk..kk.."], ["....rrr...", "....r.r...", "...kk.kk.."]],
    act: { 8: "..rrrrrr.s", 9: ".srrrrrrs.", 10: ".s.rrrr..." }, effect: "candy" }
};
const CAST = ["pumpkin", "vampire", "witch", "snowman", "elf", "mummy", "monster", "devil"];
for (const c of Object.values(CREW)) {
  const pad = f => { const w = Math.max(...f.map(r => r.length)); return f.map(r => r.padEnd(w, ".")); };
  c.frames = c.legs.map(l => pad([...c.rows, ...l]));
  c.actFrame = pad([...c.rows, ...c.legs[c.legs.length - 1]].map((r, i) => c.act[i] || r));
  c.w = c.frames[0][0].length;
  c.h = c.frames[0].length;
}
// Fairy lights on the house, the mummy and the tree.
const LIGHTS = ["#ff4d4d", "#4ddb5e", "#ffd84d", "#4db2ff"];
// The easter egg: a party parrot (the owner's GIF, scaled down to fit inside the present: 10 frames of 17×12 in a row).
const PARROT = { w: 17, h: 12, frames: 10, src: "data:image/png;base64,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" };
const GLYPHS = {
  "?": ["111", "..1", ".1.", "...", ".1."], "!": ["1", "1", "1", ".", "1"], z: ["111", "..1", ".1.", "111"],
  note: ["..11", "..1.", "..1.", "111.", "11.."], star: [".1.", "111", ".1."]
};

function labHex(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
// Pseudo-random from a number, for grass and stars that stay put.
const labHash = n => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

function startLab(bgCanvas, crewCanvas) {
  const bg = bgCanvas.getContext("2d"), cc = crewCanvas.getContext("2d");
  const darkMq = matchMedia("(prefers-color-scheme: dark)");
  let pal = LAB_PALETTES[darkMq.matches ? "dark" : "light"];
  let PX = 4, CPX = 3, W = 0, H = 0, CW = 0, CH = 0, hillW = 0.14, topLimit = 0, covers = [];
  let stars = [], clouds = [], flakes = [], graves = [], windows = [], shadows = [], house = null, meteor = null, nextMeteor = 0, meteorSpots = [], crew = [];
  let ghost = null, nextGhost = 20 * LAB_FPS, walker = null, nextWalker = 8 * LAB_FPS, witch = null, nextWitch = 15 * LAB_FPS;
  let gift = null, buildings = [], plant = 0;
  let t = 0, last = 0, raf = 0, beat = 0; // beat: draws, for the parrot (twice per step while it's out)
  const rnd = (a, b) => a + Math.random() * (b - a);
  const parrot = new Image();
  parrot.src = PARROT.src;

  // New Year's party (newyear.js, loaded on 31 December and 1 January only)
  const party = typeof newYearParty === "function" ? newYearParty({ R: (...a) => R(...a), P: (...a) => P(...a), rnd, free: (...a) => free(...a), ground, farY,
    shift: dy => bg.translate(0, dy), get PX() { return PX; }, get covers() { return covers; }, get W() { return W; }, get H() { return H; }, get t() { return t; }, get house() { return house; }, get pal() { return pal; } }, newYear() || new Date().getFullYear()) : null;

  /* ---------- the scene ---------- */

  function measure() {
    const phone = innerWidth < 600;
    PX = phone ? 2 : 4; CPX = phone ? 2 : 3;
    W = bgCanvas.width = Math.ceil(innerWidth / PX);
    H = bgCanvas.height = Math.ceil(innerHeight / PX);
    CW = crewCanvas.width = Math.ceil(innerWidth / CPX);
    CH = crewCanvas.height = Math.ceil(innerHeight / CPX);
    // What covers the scene with the page scrolled to the top (in scene pixels): the header and note above, and
    // the cards. The house goes where nothing covers it, preferably on the right at about half height; on phones
    // that's just above the first card. Its hill rises to it with a flat top, so it stands on solid ground.
    const px = r => ({ l: r.left / PX, r: r.right / PX, t: (r.top + scrollY) / PX, b: (r.bottom + scrollY) / PX });
    const above = [...document.querySelectorAll(".top, .note:not([hidden])")].map(e => px(e.getBoundingClientRect()));
    topLimit = Math.max(0, ...above.map(r => r.b)) + 2;
    covers = [...document.querySelectorAll("#view .card, #view .pills, #unlock:not([hidden]), #error:not([hidden])")]
      .map(e => px(e.getBoundingClientRect())).filter(r => r.r > r.l);
    hillW = phone ? 0.25 : 0.14;
    house = placeHouse();
    meteorSpots = spots();
    gift = placeGift(gift);
    stars = Array.from({ length: Math.round(W * H / 260) }, (_, i) => ({ x: Math.floor(labHash(i * 3 + 1) * W), y: Math.floor(labHash(i * 3 + 2) * H * 0.6),
      big: labHash(i * 3 + 3) < 0.06, p: labHash(i * 7) * 6.28 }));
    clouds = Array.from({ length: Math.max(2, Math.round(W / 80)) }, (_, i) => ({ x: labHash(i + 99) * W, y: Math.round(H * (0.08 + labHash(i + 199) * 0.3)),
      w: Math.round(20 + labHash(i + 299) * 26), v: (0.12 + labHash(i + 399) * 0.25) / LAB_FPS }));
    flakes = Array.from({ length: Math.round(W * H / 450) }, (_, i) => ({ x: labHash(i * 5 + 11) * W, y: labHash(i * 5 + 12) * H,
      v: 0.15 + labHash(i * 5 + 13) * 0.35, p: labHash(i * 5 + 14) * 6.28, big: labHash(i * 5 + 15) < 0.08 }));
    graves = [];
    for (let i = 0; i < 6; i++) {
      const gx = Math.round(W * (0.04 + i * 0.09 + labHash(i + 777) * 0.04));
      if (gx > house.x - 40 && gx < house.x + 100) continue;
      if (Math.abs(gx - pathX(Math.min(H - 1, ground(gx)))) < 8) continue;
      graves.push({ x: gx, cross: labHash(i + 888) < 0.4 });
    }
    windows = []; shadows = [];
    // the town on the horizon, its windows going dark from the house outwards (k), and the power plant away from it
    plant = null;
    for (let d = 36; d < W && plant == null; d += 4) for (const px of [house.x - d, house.x + 40 + d]) {
      if (plant == null && free(px - 6, px + 24, farY(px + 9) - 22, farY(px + 9) + 2)) plant = px;
    }
    if (plant == null) plant = house.x + 27 > W / 2 ? Math.round(W * 0.14) : Math.round(W * 0.8);
    buildings = [];
    for (let bx = 0, i = 0; bx < W; i++) {
      const h = k => labHash(i * 13 + k + 5000), w = 5 + Math.floor(h(1) * 6);
      if (bx + w > plant - 8 && bx < plant + 26) { bx = plant + 26; continue; }
      if (bx + w > house.x - 14 && bx < house.x + 68) { bx = house.x + 68; continue; }
      const b = { x: bx, w, h: 4 + Math.floor(h(2) * 9), peak: h(3) < 0.35, spire: h(4) < 0.08, win: [] };
      for (let r = 2; r < b.h - 1; r += 2) for (let c = 1; c < w - 1; c += 2) {
        const n = i * 977 + r * 31 + c;
        if (labHash(n) < 0.55) b.win.push({ r, c, k: Math.max(0.05, Math.min(0.98, 0.1 + Math.abs(bx - house.x) / W * 0.9 + (labHash(n + 1) - 0.5) * 0.3)) });
      }
      buildings.push(b);
      bx += w + Math.floor(h(5) * 3);
    }
    if (party) party.layout();
    if (!nextMeteor) nextMeteor = t + 3 * LAB_FPS; // the first one soon after opening, then every minute or two
  }

  // The house's footprint around (x, y) = (left wall, ground): the leaning tower and its spire stick out on the left,
  // the attic gable is the top.
  const FOOT = { l: -10, r: 64, t: -64 };
  const free = (l, r, t, b) => t >= topLimit && b <= H && l >= 0 && r <= W && !covers.some(c => c.l < r && c.r > l && c.t < b && c.b > t);
  function placeHouse() {
    const want = H * 0.56, wantX = W * 0.78;
    let best = null;
    for (let x = 2 - FOOT.l; x + FOOT.r <= W - 2; x += 2) {
      const l = x + FOOT.l, r = x + FOOT.r;
      // the free stretches of this column, between the header and the cards that overlap it
      const cuts = covers.filter(c => c.l < r && c.r > l).map(c => [c.t, c.b]).sort((a, b) => a[0] - b[0]);
      let from = topLimit;
      for (const [ct, cb] of [...cuts, [H, H]]) {
        const lo = from - FOOT.t, hi = Math.min(ct, H) - 2;
        if (hi >= lo) {
          const y = Math.round(Math.max(lo, Math.min(hi, want)));
          const score = Math.abs(y - want) + Math.abs(x + 27 - wantX) * 0.3;
          if (!best || score < best.score) best = { x, y, score };
        }
        from = Math.max(from, cb);
      }
    }
    if (!best) best = { x: Math.round(wantX - 27), y: Math.round(H * 0.54) }; // nowhere free: as before
    return { x: best.x, y: best.y, w: 64 };
  }

  // The hills: a low one on the left, the house's hill with a flat top under the whole house.
  // rolling: the land without the house's hill (the town stands on it, behind the hills).
  function rolling(x) {
    const f = x / W, base = Math.max(H * 0.66, house.y + 6);
    return base - H * 0.04 * Math.exp(-((f - 0.25) ** 2) / 0.02) + Math.sin(x / 9) * 0.8;
  }
  // farY: a distant ridge a little above the house's hill, where the town stands.
  function farY(x) { return Math.round(house.y - 8 + Math.sin(x / 23) * 1.5 + Math.sin(x / 7) * 0.5); }
  function ground(x) {
    const pl = house.x - 7, pr = house.x + 65, d = x < pl ? pl - x : x > pr ? x - pr : 0;
    const k = Math.exp(-((d / (W * hillW)) ** 2));
    return Math.round(house.y * k + rolling(x) * (1 - k));
  }

  // Where a falling present may land: on the hill beside the house, where no card covers the glow.
  function spots() {
    const out = [];
    for (const dx of [-44, -36, -16, 74, 82, 92, 104]) {
      const x = house.x + dx, y = ground(x);
      if (free(x - 12, x + 12, y - 16, y + 4)) out.push(x);
    }
    return out;
  }

  // The easter-egg present: on the hill beside the house where the parrot has room to rise, else on the porch.
  const GIFT = { w: 18, h: 9 };
  function placeGift(old) {
    let at = null;
    for (const dx of [-46, -52, -58, -66, 96, 104]) {
      const x = house.x + dx, y = ground(x + 8);
      if (free(x - 6, x + GIFT.w + 6, y - 32, y + 1)) { at = { x, y }; break; }
    }
    if (!at) at = { x: house.x + 4, y: house.y };
    return Object.assign({ k: 0, want: false, until: 0 }, old || {}, at);
  }

  const R = (x, y, w, h, c) => { bg.fillStyle = c; bg.fillRect(Math.round(x), Math.round(y), w, h); };
  const P = (x, y, c) => R(x, y, 1, 1, c);

  function sky() {
    const n = pal.sky.length, top = H * 0.7, band = Math.max(1, Math.ceil(top / n));
    for (let y = 0; y < H; y++) {
      const b = Math.min(n - 1, Math.floor(y / band));
      R(0, y, W, 1, pal.sky[b]);
      if (y % band === band - 1 && b + 1 < n) for (let x = y & 1; x < W; x += 2) P(x, y, pal.sky[b + 1]);
    }
    for (const s of stars) {
      const tw = Math.sin(t / 6 + s.p);
      if (tw < -0.6) continue;
      if (s.big && tw > 0.2) { P(s.x, s.y, pal.star); P(s.x - 1, s.y, pal.star2); P(s.x + 1, s.y, pal.star2); P(s.x, s.y - 1, pal.star2); P(s.x, s.y + 1, pal.star2); }
      else P(s.x, s.y, tw > 0.4 ? pal.star : pal.star2);
    }
    // the moon: big and full, with a faint halo and a few craters
    const mx = Math.round(W * 0.6), my = Math.round(H * 0.2), r = Math.max(9, Math.round(Math.min(W, H) * 0.085));
    bg.fillStyle = labHex(pal.moon, 0.08);
    for (let y = -r - 3; y <= r + 3; y++) { const w = Math.floor(Math.sqrt((r + 3) ** 2 - y * y)); bg.fillRect(mx - w, my + y, w * 2 + 1, 1); }
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      const crater = labHash((x + 50) * 131 + y) < 0.07 || ((x + r * 0.3) ** 2 + (y - r * 0.2) ** 2 < r * r * 0.05);
      P(mx + x, my + y, crater ? pal.moonShade : pal.moon);
    }
    drawWitch(mx, my, r);
    for (const c of clouds) {
      const x = Math.round(c.x), y = c.y, w = c.w;
      R(x + 2, y + 3, w - 4, 1, pal.cloudShade); R(x, y + 2, w, 1, pal.cloudShade); // a flat, shaded bottom
      R(x + 1, y + 1, w - 2, 1, pal.cloud); R(x + 3, y, w - 8, 1, pal.cloud);    // puffs on top
      R(x + 5, y - 1, Math.round(w / 3), 1, pal.cloud); R(x + Math.round(w / 2), y - 1, Math.round(w / 4), 1, pal.cloud);
      R(x + 7, y - 2, Math.round(w / 5), 1, pal.cloud);
      for (let i = x + 1; i < x + w - 1; i += 2) P(i, y + 4, pal.cloudShade);
    }
  }

  // Now and then a witch on her broom crosses the sky in front of the moon, a present dangling from the broom.
  const WITCH = ["....k.......", "...kk.......", "..kkk.......", "kkkkkkk.....", "..kks.......", "..kkkk......", ".kkkkkk.....",
    "bbbbbbbbbyyy", "..k.k...yy..", "....r......."];
  function drawWitch(mx, my, r) {
    if (!witch && t >= nextWitch) witch = { x: -14, y: my - 2 + Math.round(rnd(-r * 0.6, r * 0.4)) };
    if (!witch) return;
    const w = witch, y = Math.round(w.y + Math.sin(t / 5) * 1.5);
    WITCH.forEach((row, r2) => { for (let c = 0; c < row.length; c++) {
      const k = row[c]; if (k === ".") continue;
      P(w.x + c, y + r2, k === "k" || k === "s" ? pal.bat : k === "b" ? "#3a2416" : k === "y" ? "#5a4020" : EGA.red);
    } });
    w.x += 0.7;
    if (w.x > W + 2) { witch = null; nextWitch = t + Math.round(rnd(45, 90) * LAB_FPS); }
  }

  function hills() {
    for (let x = 0; x < W; x++) {
      const g = ground(x);
      R(x, g, 1, H - g, pal.ground);
      for (let y = g + 3; y < H; y++) if (labHash(x * 7919 + y * 104729) < Math.min(0.12, (y - g) / 120)) P(x, y, pal.groundShade);
      P(x, g, pal.snow);
    }
    // a trodden path winding down from the porch
    for (let y = house.y; y < H; y++) {
      const f = (y - house.y) / Math.max(1, H - house.y), x = pathX(y);
      R(x, y, 2 + Math.round(f * 6), 1, pal.path);
      if (y % 3 === 0) P(x + 1, y, pal.groundShade);
    }
    // gravestones with snow caps on the low hill
    for (const g of graves) {
      const y = ground(g.x + 1);
      if (g.cross) { R(g.x + 1, y - 7, 1, 7, pal.stone); R(g.x, y - 5, 3, 1, pal.stone); P(g.x + 1, y - 8, pal.snow); P(g.x, y - 6, pal.snow); P(g.x + 2, y - 6, pal.snow); }
      else { R(g.x, y - 5, 4, 5, pal.stone); R(g.x + 1, y - 6, 2, 1, pal.stone); R(g.x + 1, y - 7, 2, 1, pal.snow); P(g.x, y - 6, pal.snow); P(g.x + 3, y - 6, pal.snow); R(g.x + 1, y - 4, 2, 1, "#00000033"); }
    }
  }

  // A bare, crooked tree hung with baubles and a star on top.
  function tree(x, y) {
    const c1 = "#2a1f33", c2 = "#3d2c4a";
    R(x, y - 18, 2, 18, c1); R(x - 1, y - 2, 4, 2, c1);
    const ends = [];
    const branch = (bx, by, dx, dy, n, c) => { let px = 0, py = 0; for (let i = 0; i < n; i++) { px = bx + dx * i + Math.round(Math.sin(i) * 0.6); py = by + dy * i; P(px, py, c); } ends.push([px, py]); };
    branch(x, y - 18, -1, -1, 7, c1); branch(x + 1, y - 18, 1, -1, 8, c1); branch(x + 1, y - 12, 1, -0.5, 9, c2);
    branch(x, y - 10, -1, -0.6, 8, c2); branch(x - 6, y - 24, -1, 0.3, 4, c2); branch(x + 8, y - 26, 1, 0.4, 5, c2); branch(x + 9, y - 16, 0.5, -1, 4, c1);
    ends.forEach(([ex, ey]) => lamp(ex, ey + 1, 4));
    const sx = x + 1, sy = y - 21, on = Math.floor(t / 6) % 2; // the star
    P(sx, sy, EGA.yellow); P(sx - 1, sy, "#ffd27a"); P(sx + 1, sy, "#ffd27a"); P(sx, sy - 1, "#ffd27a"); if (on) P(sx, sy - 2, EGA.white);
  }

  // The light show, LGT's own: every 45 seconds the house plugs in its thousands of lights. A false start (a few
  // flickers), then they come on part by part, and when the last part lights up the town's power gives out: its
  // windows and the power plant go dark, the whole scene dims and only the house blazes, until the town's lights come
  // back one by one. The lights stay on until the round starts again.
  const SHOW = 45 * LAB_FPS, SHOW_START = 8 * LAB_FPS; // the first one about 10 seconds after opening
  const BULB_OFF = ["#4a2028", "#1f3b28", "#4a4224", "#1f2c4a"];
  let show = { on: 0, dud: false, out: 0, flash: false };
  function showState() {
    const s = ((t + SHOW_START) % SHOW) / LAB_FPS;
    return {
      on: s < 20.5 ? 0 : Math.min(5, 1 + Math.floor((s - 20.5) / 0.7)), // parts lit (0 porch … 4 yard)
      dud: (s >= 18 && s < 18.35) || (s >= 18.8 && s < 19) || (s >= 19.3 && s < 19.4),
      out: s < 23.3 ? 0 : s < 23.8 ? (s - 23.3) / 0.5 : s < 34 ? 1 : s < 37 ? 1 - (s - 34) / 3 : 0, // the blackout
      flash: s >= 23.3 && s < 23.7
    };
  }
  // One bulb of part sec: its colour stays put, now and then one sparkles white; unlit it shows as a dark bulb.
  function lamp(lx, ly, sec) {
    lx = Math.round(lx); ly = Math.round(ly);
    const n = Math.imul(lx, 73856093) ^ Math.imul(ly, 19349663), ci = Math.floor(labHash(n) * 4);
    if (sec < show.on || show.dud) P(lx, ly, labHash(n ^ Math.imul(Math.floor(t / 3) + 1, 83492791)) < 0.07 ? EGA.white : LIGHTS[ci]);
    else P(lx, ly, BULB_OFF[ci]);
  }

  // The town on the horizon (rooftops with lit windows, a church) and its power plant with two cooling towers.
  function town() {
    for (let x = 0; x < W; x++) { const f = farY(x); R(x, f, 1, H - f, pal.far); P(x, f, labHex(pal.snow, 0.6)); }
    for (const b of buildings) {
      const base = farY(b.x + b.w / 2) + 2, top = base - b.h;
      R(b.x, top, b.w, b.h, pal.town);
      if (b.peak) for (let i = 1; i <= 3; i++) R(b.x + i, top - i, b.w - i * 2, 1, pal.town);
      if (b.spire) { R(b.x + Math.floor(b.w / 2), top - 6, 1, 6, pal.town); P(b.x + Math.floor(b.w / 2) - 1, top - 4, pal.town); P(b.x + Math.floor(b.w / 2) + 1, top - 4, pal.town); }
      for (const w of b.win) if (show.out < w.k) P(b.x + w.c, top + w.r, pal.townWin);
      P(b.x, top, pal.snow); R(b.x, top - 1, b.w, 1, labHex(pal.snow, 0.5)); // snow on the roofs
    }
    const px = plant, base = farY(px + 9) + 2, strain = show.on / 5;
    R(px - 6, base - 5, 30, 5, pal.townHi);
    for (let i = 0; i < 5; i++) if (show.out < 0.3 + i * 0.1) P(px - 4 + i * 6, base - 3, pal.townWin);
    const towers = [[px, 13], [px + 10, 10]];
    for (const [cx, h] of towers) for (let i = 0; i < h; i++) {
      const hw = (5 - 1.8 * Math.sin(i / h * Math.PI * 0.9)) * h / 13;
      R(Math.round(cx - hw), base - i, Math.max(2, Math.round(hw * 2)), 1, pal.townHi);
    }
    R(px + 18, base - 19, 2, 19, pal.townHi);
    if (show.out < 0.5 && Math.floor(t / 8) % 2) P(px + 18, base - 20, EGA.lred); // the warning light
    // steam, heavier while the house draws more power, and gone in the blackout
    bg.fillStyle = labHex(pal.steam, 0.3 * (1 - show.out) * (0.6 + strain * 0.6));
    if (show.out < 1) for (const [cx, h] of towers) for (let j = 0; j < 6; j++) {
      const r = 1 + j * (0.6 + strain * 0.4), sy = base - h - 2 - j * 3 - (t % 9) / 3, sx = cx + Math.sin(j + t / 10) * j * 0.6 + j;
      for (let y = -r; y <= r; y++) { const w = Math.sqrt(r * r - y * y); bg.fillRect(Math.round(sx - w), Math.round(sy + y), Math.max(1, Math.round(w * 2)), 1); }
    }
  }

  // The house, LGT's own design in a gothic storybook style: three crooked storeys stacked on each other (each
  // leaning its own way) under snowy eaves that curl at the tips, a leaning tower with a curling spire, a pointed
  // attic gable that curls over at the top, a crooked chimney, a porch with a pointed door, a wreath and
  // jack-o'-lanterns in Santa hats. Everything is strung with lights (lamp), in five parts that come on one by one.
  function mansion(doorOpen) {
    const { x, y } = house;
    const wall = "#3b3049", wallLo = "#30273d", trim = "#8a7d9c", roof = "#1d1830", roofHi = "#2e2648", snow = pal.snow;
    const win = "#ffb347", dark = "#1a1424";
    const none = () => 0, lean = row => Math.round((y - row) / 12);
    const offB = row => Math.round((y - 22 - row) / 5);     // the second storey leans right
    const offC = row => 3 - Math.round((y - 38 - row) / 4); // the attic leans back left
    const block = (l, r, bot, top, off) => { for (let row = top; row < bot; row++) { const o = off(row); R(l + o, row, r - l, 1, wall); for (let i = l + 3; i < r - 1; i += 4) P(i + o, row, wallLo); } };
    const curl = (cx, row, d) => { P(cx, row, roof); P(cx + d, row - 1, roof); P(cx + d, row - 2, roof); P(cx, row - 3, roof); P(cx, row - 4, snow); };
    const eave = (l, r, row, sec) => { R(l, row, r - l, 1, trim); R(l, row - 1, r - l, 1, snow); curl(l - 1, row, -1); curl(r, row, 1); for (let i = l; i < r; i += 2) lamp(i, row + 1, sec); };
    const drape = (l, r, row, off, sec) => { for (let i = l; i < r; i += 2) lamp(i + off(row), row + Math.round(2 * Math.sin(((i - l) % 8) / 8 * Math.PI)), sec); };
    const star = (sx, sy, sec) => { const c = sec < show.on || show.dud ? EGA.yellow : BULB_OFF[2]; P(sx, sy, c); if (c === EGA.yellow) { P(sx - 1, sy, "#ffd27a"); P(sx + 1, sy, "#ffd27a"); P(sx, sy - 1, "#ffd27a"); } };
    // the leaning tower and its spire
    for (let row = y - 38; row < y; row++) { const o = lean(row); R(x - 6 + o, row, 12, 1, wall); if (row % 2 === 0) { lamp(x - 7 + o, row, 2); lamp(x + 6 + o, row, 2); } }
    R(x - 7 + lean(y - 20), y - 20, 14, 1, trim);
    for (let row = y - 37; row < y - 1; row++) if ((y - row) % 12 < 10) lamp(x - 6 + lean(row) + ((y - row) % 12), row, 2); // a strand wound round it
    let tipX = 0;
    for (let i = 0; i < 16; i++) {
      const row = y - 54 + i, bend = Math.round(((15 - i) / 15) ** 2 * 5), l = x + lean(row) - Math.floor(i * 0.5) + bend, w = i + 1;
      R(l, row, w, 1, i % 4 ? roof : roofHi);
      if (i % 5 === 4) P(l, row, snow);
      if (i % 2) { lamp(l - 1, row, 2); lamp(l + w, row, 2); }
      if (!i) tipX = l;
    }
    P(tipX + 1, y - 55, roof); P(tipX + 2, y - 56, roof); P(tipX + 2, y - 57, roof); P(tipX + 1, y - 58, roof);
    star(tipX, y - 58, 2);
    // the ground floor
    block(x + 4, x + 56, y, y - 18, none);
    for (let i = 0; i < 2; i++) R(x + 3 + i * 3, y - 20 - i, 54 - i * 6, 1, i % 2 ? roofHi : roof);
    for (let i = x + 7; i < x + 54; i += 2) lamp(i, y - 21, 0);
    eave(x + 1, x + 59, y - 19, 0);
    for (let row = y - 16; row < y - 1; row += 2) { lamp(x + 4, row, 0); lamp(x + 55, row, 0); }
    // the second storey, its roof and the crooked chimney
    block(x + 10, x + 50, y - 22, y - 35, offB);
    for (let row = y - 42; row < y - 36; row++) R(x + 46 + Math.round((y - 36 - row) / 3), row, 3, 1, "#6a2a2a");
    R(x + 47, y - 43, 4, 1, snow);
    R(x + 14, y - 37, 36, 1, roof);
    for (let i = x + 15; i < x + 49; i += 2) lamp(i, y - 37, 1);
    eave(x + 9, x + 55, y - 36, 1);
    drape(x + 10, x + 50, y - 26, offB, 1);
    // the attic and its curling gable
    block(x + 18, x + 42, y - 38, y - 48, offC);
    for (let row = y - 47; row < y - 38; row += 2) { lamp(x + 17 + offC(row), row, 3); lamp(x + 42 + offC(row), row, 3); }
    let gx = 0;
    for (let i = 0; i < 11; i++) {
      const row = y - 49 - i, w = Math.max(1, 28 - i * 2.6), c = x + 30 + offC(y - 48) + Math.round((i / 10) ** 2 * 4);
      const l = Math.round(c - w / 2), r = Math.round(c + w / 2);
      R(l, row, r - l, 1, i % 3 ? roof : roofHi);
      if (i % 3 === 1) { P(l, row, snow); P(r - 1, row, snow); }
      lamp(l - 1, row, 3); lamp(r, row, 3);
      gx = c;
    }
    P(gx + 1, y - 60, roof); P(gx + 2, y - 60, roof); P(gx + 3, y - 59, roof); P(gx + 3, y - 58, roof);
    star(gx, y - 61, 3);
    // the porch: snowy roof on posts, a pointed door with a wreath, a stone base
    R(x + 19, y - 12, 28, 1, snow); R(x + 19, y - 11, 28, 1, trim); R(x + 19, y - 10, 28, 1, roof);
    for (let i = 19; i < 47; i += 2) lamp(x + i, y - 9, 0);
    for (const p of [21, 29, 37, 45]) { R(x + p, y - 9, 1, 9, trim); for (let row = y - 7; row < y - 1; row += 2) lamp(x + p + 1, row, 0); }
    const door = doorOpen ? win : "#4a2a1a";
    R(x + 31, y - 7, 5, 7, door); P(x + 32, y - 8, door); P(x + 33, y - 8, door); P(x + 34, y - 8, door);
    if (!doorOpen) P(x + 35, y - 3, EGA.yellow);
    for (const [dx, dy] of [[0, 0], [1, -1], [2, -1], [3, 0], [3, 1], [2, 2], [1, 2], [0, 1]]) P(x + 32 + dx, y - 6 + dy, "#2e8b3e"); // wreath
    P(x + 33, y - 4, EGA.red); P(x + 34, y - 4, EGA.red);
    R(x - 8, y - 1, 70, 2, "#2a2236");
    for (let i = x - 8; i < x + 62; i += 3) P(i, y - 1, "#463a57");
    for (const px of [x + 24, x + 40]) { // jack-o'-lanterns in Santa hats on the steps
      R(px, y - 3, 3, 2, "#ff8a1f"); P(px + 1, y - 3, EGA.yellow); P(px, y - 4, EGA.red); P(px + 1, y - 4, EGA.red); P(px + 2, y - 5, EGA.white);
    }
    // windows: warm orange, pointed on top, and every now and then one goes on or off
    if (!windows.length) {
      const spots = [[x + 7, y - 14], [x + 15, y - 14], [x + 49, y - 14]];
      for (const wx of [14, 22, 30, 38]) spots.push([x + wx + offB(y - 30), y - 32]);
      spots.push([x + 25 + offC(y - 44), y - 45], [x + 33 + offC(y - 44), y - 45]);
      spots.push([x - 2 + lean(y - 30), y - 31], [x - 2 + lean(y - 13), y - 14]);
      for (const [wx, wy] of spots) windows.push({ x: wx, y: wy, on: Math.random() < 0.7 });
    }
    for (const w of windows) {
      const c = w.on ? win : dark;
      R(w.x, w.y, 4, 5, c); P(w.x + 1, w.y - 1, c); P(w.x + 2, w.y - 1, c);
      R(w.x - 1, w.y + 5, 6, 1, trim); P(w.x - 1, w.y + 4, snow); P(w.x + 4, w.y + 4, snow);
      if (w.on) R(w.x + 1, w.y, 1, 5, "#ffd27a");
      const sec = w.x < x + 3 ? 2 : w.y > y - 20 ? 0 : w.y > y - 37 ? 1 : 3; // lights round the frame
      for (let i = 0; i < 6; i += 2) { lamp(w.x - 1, w.y + i - 1, sec); lamp(w.x + 4, w.y + i - 1, sec); }
      lamp(w.x, w.y - 2, sec); lamp(w.x + 3, w.y - 2, sec);
    }
    if (t % (LAB_FPS * 3) === 0) { const w = windows[Math.floor(Math.random() * windows.length)]; if (w) w.on = !w.on; }
    // a picket fence on the hill, and lights along the snow from the tree to the fence
    const fx = x + 70;
    if (fx < W - 4) for (let i = 0; i < 20; i += 3) { const gy = ground(fx + i); R(fx + i, gy - 5, 1, 5, EGA.gray); P(fx + i, gy - 6, snow); lamp(fx + i, gy - 7, 4); }
    for (let i = x - 30; i < Math.min(W - 2, x + 92); i += 3) if (i < x - 8 || i > x + 62) lamp(i, ground(i) - 1, 4);
  }

  // When the house is lit: a warm glow around it (bright for a moment when the last part comes on).
  function glow() {
    if (!show.on && !show.dud) return;
    const cx = house.x + 28, cy = house.y - 30, r = 64 + (show.flash ? 30 : 0);
    const g = bg.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, `rgba(255,200,130,${(show.flash ? 0.45 : 0.06 * Math.max(1, show.on))})`);
    g.addColorStop(1, "rgba(255,200,130,0)");
    bg.save(); bg.globalCompositeOperation = "lighter"; bg.fillStyle = g; bg.fillRect(cx - r, cy - r, r * 2, r * 2); bg.restore();
  }
  // A present now and then: it falls from the sky with a sparkling trail and lands on the hill beside the house
  // (coming in from that side, so it doesn't cross the house) with a red and green glow.
  function drawMeteor(front) {
    if (!meteor && t >= nextMeteor) {
      const left = meteorSpots.filter(x => x < house.x), right = meteorSpots.filter(x => x > house.x);
      const side = right.length && (!left.length || Math.random() < 0.6) ? right : left;
      if (side.length) {
        const tx = side[Math.floor(Math.random() * side.length)], ty = ground(tx) - 1, dir = tx > house.x ? 1 : -1;
        meteor = { x: tx + 90 * dir, y: ty - 100, tx, ty, v: 3, hit: 0 };
      } else { // no free spot beside it: behind the house
        const tx = house.x + 20 + Math.random() * 24, ty = house.y - 40;
        meteor = { x: tx + 90, y: ty - 90, tx, ty, v: 3, hit: 0, behind: true };
      }
    }
    if (!meteor) return;
    const m = meteor;
    const box = (bx, by) => { R(bx - 1, by - 1, 4, 3, EGA.red); R(bx, by - 1, 1, 3, EGA.yellow); R(bx - 1, by, 4, 1, EGA.yellow); P(bx - 1, by - 2, EGA.yellow); P(bx + 1, by - 2, EGA.yellow); };
    if (!m.hit) {
      if (front) return; // the flight passes behind the house's tower and the tree
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
      for (let i = 2; i < 14; i++) if ((i + t) % 3) P(m.x + dx / d * -i * 1.6 + Math.sin(i + t) * 0.8, m.y + dy / d * -i * 1.6, i < 5 ? EGA.white : i < 9 ? EGA.yellow : "#ffd27a");
      box(m.x, m.y);
      return;
    }
    if (front === !!m.behind) return; // the glow: behind the house if it fell there, else in front on the hill
    const k = m.hit, life = 2.5 * LAB_FPS, f = k / life, r = 6 + f * 22;
    for (let ring = 3; ring >= 1; ring--) {
      bg.fillStyle = labHex(ring === 2 ? "#4ddb5e" : "#ff4d4d", (1 - f) * 0.2 * ring);
      const rr = r * ring / 3;
      for (let y = -rr; y <= rr; y += 1) { const w = Math.sqrt(rr * rr - y * y); bg.fillRect(Math.round(m.tx - w), Math.round(m.ty + y), Math.round(w * 2), 1); }
    }
    if (!m.behind) { R(m.tx - 3, m.ty + 1, 7, 1, pal.groundShade); box(m.tx, m.ty); }
    if (k < 10) for (let i = 0; i < 8; i++) P(m.tx + Math.cos(i) * k * 1.5, m.ty + Math.sin(i) * k - k * 0.6, i % 2 ? EGA.yellow : EGA.white);
  }
  function stepMeteor() {
    if (!meteor) return;
    const m = meteor;
    if (!m.hit) {
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
      m.x += dx / d * m.v; m.y += dy / d * m.v;
      if (d < 4) m.hit = 1;
    } else if (++m.hit > 2.5 * LAB_FPS) { meteor = null; nextMeteor = t + Math.round(rnd(60, 120) * LAB_FPS); }
  }

  // The easter egg. Closed it wiggles now and then; opening swings the lid open on a hinge (to the side away from the
  // house), then the parrot rises out of the box and dances. The lid ends up beside the box, clear of the parrot.
  const OPEN_STEPS = 12, LID_STEPS = 5;
  // The lid in its own pixels: u along it from the hinge, v up from its bottom edge (3 rows of lid, 2 of bow).
  function lidColor(u, v, closed) {
    const n = GIFT.w + 2;
    if (u < 0 || u >= n || v < 0) return null;
    if (v < 3) return u === 9 || u === 10 ? EGA.yellow : "#d42a2a";
    if (v < 4) return u === 6 || u === 13 ? EGA.yellow : null;
    if (v < 5) return u === 5 || u === 14 ? EGA.yellow : null;
    if (v < 6) return closed && u === 15 && t % (LAB_FPS * 4) < 3 ? EGA.white : null; // a glint on the bow
    return null;
  }
  function drawLid(hx, hy, ang, d) {
    const c = Math.cos(ang), s = Math.sin(ang), n = GIFT.w + 8;
    for (let Y = hy - n; Y < hy + 4; Y++) for (let X = hx - n; X < hx + n; X++) {
      const up = -d * (X + 0.5 - hx), vp = hy - (Y + 0.5); // turned back to the closed lid
      const col = lidColor(Math.floor(up * c + vp * s), Math.floor(-up * s + vp * c), !ang);
      if (col) P(X, Y, col);
    }
  }
  function drawGift() {
    const g = gift, { w, h } = GIFT;
    const lid = Math.min(g.k, LID_STEPS) / LID_STEPS, rise = Math.max(0, g.k - LID_STEPS) / (OPEN_STEPS - LID_STEPS);
    const wig = !g.k && t % (LAB_FPS * 9) < 4 ? (t % 2 ? 1 : -1) : 0; // a little hop now and then: something's inside
    const bx = g.x + wig, top = g.y - h, d = g.x + w / 2 < house.x + 28 ? -1 : 1; // opens away from the house
    if (rise > 0 && parrot.complete && parrot.naturalWidth) {
      const vis = Math.round(rise * PARROT.h), f = g.k >= OPEN_STEPS ? beat % PARROT.frames : 0;
      bg.drawImage(parrot, f * PARROT.w, 0, PARROT.w, vis, bx + Math.round((w - PARROT.w) / 2), top + 1 - vis, PARROT.w, vis);
    }
    R(bx, top, w, h, "#b81d2a"); R(bx, top + h - 2, w, 2, "#8e1420");     // the box
    R(bx + 8, top, 2, h, EGA.yellow); R(bx, top + 4, w, 1, "#ffd27a");      // ribbon
    drawLid(d < 0 ? bx - 1 : bx + w + 1, top, lid * lid * (3 - 2 * lid) * Math.PI * 0.6, d); // eased, to 108°
  }
  function stepGift() {
    const g = gift;
    if (g.until && t > g.until) { g.want = false; g.until = 0; }
    if (g.want && g.k < OPEN_STEPS) g.k++;
    else if (!g.want && g.k > 0) g.k--;
  }
  // Whether the pointer is on the present (in scene pixels), not on a card or the header in front of it.
  function overGift(e) {
    if (!gift || (e.target && e.target.closest && e.target.closest(".card, .top, .note, .pills, a, button, input, label, form"))) return false;
    const sx = e.clientX * W / innerWidth, sy = e.clientY * H / innerHeight;
    return sx >= gift.x - 3 && sx <= gift.x + GIFT.w + 3 && sy >= gift.y - GIFT.h - 6 && sy <= gift.y + 1;
  }

  /* ---------- life in and around the house ---------- */

  // Shadows of people passing lit windows: one shows up in a window, waits, and sometimes walks on to the next
  // window of the same floor.
  function stepShadows() {
    for (const s of shadows) if (t >= s.until) {
      const w = windows[s.wi], next = windows.findIndex(o => o.on && o.y === w.y && o.x === w.x + 8 * s.dir);
      if (next >= 0 && Math.random() < 0.6) { s.wi = next; s.until = t + Math.round(rnd(1, 3) * LAB_FPS); } else s.gone = true;
    }
    shadows = shadows.filter(s => !s.gone);
    if (shadows.length < 2 && t % LAB_FPS === 0 && Math.random() < 0.3) {
      const lit = windows.map((w, i) => i).filter(i => windows[i].on && !shadows.some(s => s.wi === i));
      if (lit.length) shadows.push({ wi: lit[Math.floor(Math.random() * lit.length)], until: t + Math.round(rnd(2, 4) * LAB_FPS), dir: Math.random() < 0.5 ? -1 : 1 });
    }
  }
  function drawShadows() {
    for (const s of shadows) {
      const w = windows[s.wi];
      if (!w.on) continue;
      R(w.x + 1, w.y + 1, 2, 2, "#7a3a00"); R(w.x, w.y + 3, 4, 2, "#7a3a00"); // head and shoulders
    }
  }

  const BAT = [["k...k", ".kkk.", "..k.."], ["..k..", ".kkk.", "k...k"]];
  function drawBats() {
    const cx = house.x + 14, cy = house.y - 66;
    for (let i = 0; i < 3; i++) {
      const a = t * 0.07 + i * 2.1, x = Math.round(cx + Math.cos(a) * (22 + i * 6)), y = Math.round(cy + Math.sin(a * 1.7) * 6 - i * 3);
      if (y < topLimit) continue;
      BAT[Math.floor(t / 2 + i) % 2].forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === "k") P(x + c, y + r, pal.bat); });
    }
  }

  // An owl in the tree that blinks, and a cat on the fence that swishes its tail.
  function drawOwl(tx, ty) {
    const x = tx + 4, y = ty - 15;
    R(x, y, 3, 4, "#664422"); P(x, y - 1, "#664422"); P(x + 2, y - 1, "#664422");
    const blink = (t + 5) % (LAB_FPS * 4) < 2;
    P(x, y + 1, blink ? "#664422" : EGA.yellow); P(x + 2, y + 1, blink ? "#664422" : EGA.yellow);
  }
  function drawCat(fx) {
    const x = fx + 9, y = ground(x) - 5;
    R(x, y - 3, 4, 3, pal.cat); P(x + 3, y - 4, pal.cat); P(x + 3, y - 5, pal.cat); P(x + 4, y - 4, pal.cat); P(x + 5, y - 5, pal.cat);
    P(x + 4, y - 4, EGA.lgreen); // the eye
    P(x + 1, y - 1, EGA.red); P(x + 2, y - 1, EGA.red); // a red collar bow
    const sw = Math.floor(t / 4) % 4; // the tail
    P(x - 1, y - 3, pal.cat); P(x - 2, y - 4 - (sw === 1 ? 1 : 0), pal.cat); P(x - 2 - (sw > 1 ? 1 : 0), y - 5 - (sw === 2 ? 1 : 0), pal.cat);
  }

  // Now and then a ghost in a Santa hat drifts out of the house and fades, and someone with a lantern walks up the
  // path and goes in (the door lights up). Only where there's room for them: not on phones, where cards cover the hill.
  const GHOST = ["...rW", "..rr.", ".www.", "wwwww", "wkwkw", "wwwww", "wwwww", "w.w.w"];
  function drawGhost() {
    if (PX < 4) return;
    if (!ghost && t >= nextGhost) ghost = { x: house.x + 20, y: house.y - 30, age: 0, dir: Math.random() < 0.5 ? -1 : 1 };
    if (!ghost) return;
    const g = ghost, life = 10 * LAB_FPS, a = Math.max(0, Math.min(1, g.age / 20, (life - g.age) / 20) * 0.7);
    const x = Math.round(g.x + g.dir * g.age * 0.35), y = Math.round(g.y - g.age * 0.12 + Math.sin(g.age / 4) * 2);
    const col = { w: "#ddeeff", k: "#000033", r: "#ff4d4d", W: "#ffffff" };
    GHOST.forEach((row, r) => { for (let c = 0; c < 5; c++) { const k = row[c]; if (k === ".") continue; bg.fillStyle = labHex(col[k], a); bg.fillRect(x + c, y + r, 1, 1); } });
    if (++g.age > life) { ghost = null; nextGhost = t + Math.round(rnd(40, 80) * LAB_FPS); }
  }
  function pathX(y) {
    const f = (y - house.y) / Math.max(1, H - house.y);
    return house.x + 34 - f * W * 0.35 + Math.sin(f * 5) * 6;
  }
  function drawWalker() {
    if (PX < 4 || H - house.y < 20) return false;
    if (!walker && t >= nextWalker) walker = { y: Math.min(H - 2, house.y + 40) };
    if (!walker) return false;
    const w = walker;
    if (w.y > house.y) {
      w.y -= 0.35;
      const x = Math.round(pathX(w.y)) + 2, y = Math.round(w.y), step = Math.floor(t / 3) % 2;
      R(x, y - 6, 2, 4, "#332244"); R(x, y - 8, 2, 2, "#ffb08a"); P(x + step, y - 2, "#221133"); P(x + 1 - step, y - 1, "#221133");
      P(x, y - 9, EGA.red); P(x + 1, y - 9, EGA.red); P(x + 2, y - 9, EGA.white); // a Santa hat
      P(x + 2, y - 4, EGA.yellow); P(x + 3, y - 4, labHex(EGA.yellow, 0.5)); // the lantern
      return false;
    }
    if (!w.inside) w.inside = t;
    if (t - w.inside > LAB_FPS) { walker = null; nextWalker = t + Math.round(rnd(50, 100) * LAB_FPS); return false; }
    return true; // the door is open for a moment
  }

  // Snow falling over everything in the scene (the cards stay clear: it's behind them).
  function drawSnow() {
    for (const f of flakes) {
      const x = Math.round(f.x), y = Math.round(f.y);
      P(x, y, pal.snow);
      if (f.big) { P(x - 1, y, labHex(pal.snow, 0.5)); P(x + 1, y, labHex(pal.snow, 0.5)); }
    }
  }
  function stepSnow() {
    for (const f of flakes) {
      f.y += f.v; f.x += Math.sin(t / 10 + f.p) * 0.15;
      if (f.y > H) { f.y = -1; f.x = Math.random() * W; }
    }
  }

  function drawScene() {
    show = showState();
    sky();
    town();
    drawMeteor(false); // its flight and a glow behind the house
    hills();
    const tx = Math.max(6, house.x - 24), ty = ground(tx);
    if (show.out) R(0, 0, W, H, `rgba(4,0,12,${(0.45 * show.out).toFixed(3)})`); // the blackout: all but the house dims
    if (party) party.sky();
    tree(tx, ty);
    const open = drawWalker();
    mansion(open);
    drawShadows();
    glow();
    if (PX >= 4) { drawOwl(tx, ty); if (house.x + 90 < W - 4) drawCat(house.x + 70); }
    drawBats();
    drawGhost();
    drawMeteor(true); // the glow on the hill beside it
    drawGift();
    if (party) party.ground(windows);
    drawSnow();
  }

  /* ---------- the crew on the cards ---------- */

  // Free stretches on cards' top edges: no other card in the band just above, where a character would stand.
  const boxes = sel => [...document.querySelectorAll(sel)]
    .map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY }; });
  const cardBoxes = () => boxes("#view .card").filter(c => c.r - c.l > 80);
  function slots(cards) {
    const need = 19 * CPX, out = [], over = [...cards, ...boxes("#view .pills > *")]; // nobody stands in front of these
    for (const c of cards) {
      let segs = [[c.l + 14, c.r - 14]];
      for (const o of over) {
        if (o === c || o.b <= c.t - need || o.t >= c.t) continue;
        segs = segs.flatMap(([a, b]) => o.r <= a || o.l >= b ? [[a, b]] : [[a, Math.min(b, o.l - 6)], [Math.max(a, o.r + 6), b]].filter(([p, q]) => q - p > 0));
      }
      if (party) for (const [l, r] of party.keepOut(c.t, PX)) segs = segs.flatMap(([a, b]) => r <= a || l >= b ? [[a, b]] : [[a, l], [r, b]]);
      for (const [a, b] of segs) if (b - a >= 70) out.push({ a, b, y: c.t });
    }
    return out;
  }

  function cast() {
    const cards = cardBoxes(), free = slots(cards), pool = CAST.slice().sort(() => Math.random() - 0.5);
    crew = [];
    if (party) party.setCards(cards, free);
    for (const s of free) {
      const n = Math.max(1, Math.min(3, Math.floor((s.b - s.a) / 300)));
      for (let i = 0; i < n && pool.length; i++) {
        const a = s.a + (s.b - s.a) * i / n, b = s.a + (s.b - s.a) * (i + 1) / n, kind = pool.pop(), ch = CREW[kind];
        crew.push({ kind, ch, a, b: b - ch.w * CPX, y: s.y, x: rnd(a, Math.max(a, b - ch.w * CPX)), dir: Math.random() < 0.5 ? -1 : 1,
          speed: (ch.hop ? 7 : 9) / LAB_FPS, mode: "walk", timer: Math.round(rnd(2, 6) * LAB_FPS), phase: Math.floor(rnd(0, 10)) });
      }
    }
  }

  function stepCrew() {
    for (const c of crew) {
      if (c.ch.still) { c.mode = (t + c.phase * 7) % (LAB_FPS * 8) < LAB_FPS * 2 ? "act" : "idle"; continue; }
      if (--c.timer <= 0) {
        if (c.mode === "walk") { c.mode = Math.random() < 0.7 ? "act" : "idle"; c.party = party && Math.random() < 0.85 ? party.crewAct() : null; c.timer = Math.round(rnd(3, 6) * LAB_FPS); }
        else { c.mode = "walk"; c.timer = Math.round(rnd(3, 8) * LAB_FPS); if (Math.random() < 0.4) c.dir = -c.dir; }
      }
      if (c.mode === "walk") {
        c.x += c.speed * CPX * c.dir;
        if (c.x < c.a) { c.x = c.a; c.dir = 1; }
        if (c.x > c.b) { c.x = c.b; c.dir = -1; }
      }
    }
  }

  function sprite(frame, colors, x, y, flip) {
    const w = frame[0].length;
    for (let r = 0; r < frame.length; r++) for (let i = 0; i < w; i++) {
      const k = frame[r][i];
      if (k === "." || !colors[k]) continue;
      cc.fillStyle = colors[k];
      cc.fillRect(x + (flip ? w - 1 - i : i), y + r, 1, 1);
    }
  }
  function glyph(g, x, y, col) {
    cc.fillStyle = col;
    GLYPHS[g].forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] === "1") cc.fillRect(x + i, y + r, 1, 1); });
  }

  function drawCrew() {
    cc.clearRect(0, 0, CW, CH);
    const head = document.querySelector(".top"), hb = head ? head.getBoundingClientRect().bottom : 0;
    cc.save();
    cc.beginPath(); cc.rect(0, Math.ceil(hb / CPX), CW, CH); cc.clip(); // never over the sticky header
    if (party) party.cards(cc, CPX, CH);
    for (const c of crew) {
      const ch = c.ch, acts = c.mode === "act" ? c.party : null; // acts: what it does at the party instead of its own thing
      const flip = c.dir < 0 !== (acts === "dance" && t % 16 < 8);
      const feet = Math.round((c.y - scrollY) / CPX), x = Math.round(c.x / CPX);
      if (feet < -2 || feet - ch.h > CH) continue;
      const acting = c.mode === "act";
      let frame = acting ? ch.actFrame : c.mode === "walk" ? ch.frames[Math.floor(t / 3 + c.phase) % ch.frames.length] : ch.frames[ch.frames.length - 1];
      let lift = c.mode === "walk" && ch.hop && Math.floor(t / 3 + c.phase) % 2 ? 1 : 0;
      if (acts === "dance") { frame = ch.frames[Math.floor(t / 3) % ch.frames.length]; lift = t % 6 < 3 ? 1 : 0; }
      if (acts === "tipsy" ? c.timer < 2 * LAB_FPS : acting && !acts && ch.effect === "fall") { // trips and lies on its side for a moment
        const age = c.timer;
        frame = frame[0].split("").map((_, i) => frame.map(r => r[i]).reverse().join("")); // turned 90°
        if (age % 6 < 3) glyph("star", x + 4 + (age % 4), feet - frame.length - 4, EGA.yellow);
      }
      if (acting && ch.effect === "zap") lift = t % 2; // shakes with evil laughter
      const top = feet - frame.length - lift;
      cc.fillStyle = "rgba(0, 0, 0, 0.25)"; cc.fillRect(x + 1, feet - 1, frame[0].length - 2, 1);
      sprite(frame, ch.colors, x, top, flip);
      if (party && frame.length === ch.h) party.hat(cc, frame, x, top, flip, c.phase);
      if (acts) party.crewEffect(cc, acts, t + c.phase * 5, x, top, frame[0].length, flip);
      else if (acting) effect(c, x, top, frame[0].length, flip);
    }
    cc.restore();
  }

  function effect(c, x, top, w, flip) {
    const front = flip ? x - 1 : x + w, k = t + c.phase * 5, col = i => flip ? x + w - 1 - i : x + i; // col: sprite column → x
    const px = (px2, py, color) => { cc.fillStyle = color; cc.fillRect(Math.round(px2), Math.round(py), 1, 1); };
    switch (c.ch.effect) {
      case "gift": { // tosses a present up and catches it
        const a = k % 14, gy = top - 4 - Math.round(Math.sin(a / 14 * Math.PI) * 9), gx = x + 3;
        cc.fillStyle = "#d42a2a"; cc.fillRect(gx, gy, 4, 3); cc.fillStyle = "#ffe066"; cc.fillRect(gx + 1, gy, 1, 3); cc.fillRect(gx, gy + 1, 4, 1);
        px(gx, gy - 1, "#ffe066"); px(gx + 2, gy - 1, "#ffe066"); break; }
      case "sing": for (let i = 0; i < 2; i++) { const a = (k + i * 9) % 18; glyph("note", front + (flip ? -5 - a / 3 : a / 3), top + 2 - a / 2, i ? "#ff4d4d" : "#4ddb5e"); } break;
      case "sparkle": for (let i = 0; i < 3; i++) { const a = (k + i * 4) % 12; if (a < 8) glyph("star", col(9) - 1 + Math.cos(i * 2.1) * 3, top + 7 - a / 2 - i, i % 2 ? EGA.lcyan : EGA.yellow); } break;
      case "snow": for (let i = 0; i < 6; i++) { const a = (k + i * 7) % 22; px(x + ((i * 3 + Math.floor(k / 5)) % w), top - 8 + a, EGA.white); } break;
      case "jingle": { const a = k % 16; glyph("note", col(6) + (flip ? -2 : 2) + a / 4, top - 2 - a / 2, EGA.yellow); px(col(5), top + 1 - (k % 2), "#ffd23f"); break; }
      case "lights": [[1, 7], [2, 8], [3, 9], [4, 10], [5, 11], [6, 12], [7, 13], [8, 14]].forEach(([cx, cy], i) => px(col(cx), top + cy, LIGHTS[(i + Math.floor(k / 3)) % LIGHTS.length])); break;
      case "glow": { cc.fillStyle = labHex("#ff2a2a", 0.3 + 0.2 * Math.sin(k / 2)); cc.fillRect(col(5) - 1, top + 6, 3, 3); px(col(5), top + 7, "#ffffff");
        if (k % 6 < 2) { px(col(0) + (flip ? 1 : -1), top + 5, EGA.yellow); px(col(9) + (flip ? -1 : 1), top + 5, EGA.yellow); } break; }
      case "candy": { // throws a candy cane in an arc
        const a = k % 18, cx = front + (flip ? -1 : 1) * a * 0.8, cy = top + 8 - Math.sin(a / 18 * Math.PI) * 9;
        for (let i = 0; i < 4; i++) px(cx, cy + i, i % 2 ? "#ffffff" : "#d42a2a"); px(cx + (flip ? -1 : 1), cy - 1, "#d42a2a"); px(cx + (flip ? -2 : 2), cy, "#ffffff"); break; }
    }
  }

  /* ---------- running ---------- */

  function frame() { drawScene(); drawCrew(); }
  function step() {
    t++;
    for (const c of clouds) { c.x += c.v; if (c.x > W + 2) c.x = -c.w - 2; }
    stepCrew();
    stepMeteor();
    stepShadows();
    stepSnow();
    stepGift();
    if (party) party.step();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    // While the present is open the scene is drawn twice as often, so the parrot dances at 24 frames a second;
    // everything else still moves once per LAB_FPS step.
    const fast = gift && gift.k > 0;
    const iv = 1000 / (fast ? LAB_FPS * 2 : LAB_FPS);
    if (now - last < iv) return;
    last = now - last > iv * 3 ? now : last + iv; // keeps the average rate on 60 Hz screens; resyncs after a pause
    if (!fast || ++beat % 2 === 0) step(); else return frame();
    if (!fast) beat++;
    frame();
  }
  function run() {
    cancelAnimationFrame(raf);
    if (document.hidden) frame(); else raf = requestAnimationFrame(loop);
  }

  let recast = 0;
  const relayout = () => { clearTimeout(recast); recast = setTimeout(() => { measure(); cast(); frame(); }, 150); };
  measure();
  cast();
  frame();
  run();
  addEventListener("resize", () => { measure(); relayout(); frame(); });
  addEventListener("scroll", () => party && party.onCard() ? frame() : drawCrew(), { passive: true });
  const view = document.getElementById("view");
  if (view) new MutationObserver(relayout).observe(view, { childList: true, subtree: true });
  new ResizeObserver(relayout).observe(document.body);
  document.addEventListener("visibilitychange", run);
  // The easter egg: the present opens while the mouse is on it; on touch screens a tap opens it for a few seconds.
  addEventListener("pointermove", e => { if (e.pointerType === "mouse" && gift) gift.want = overGift(e); }, { passive: true });
  document.addEventListener("pointerleave", () => { if (gift && !gift.until) gift.want = false; });
  addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" && gift && overGift(e)) { gift.want = true; gift.until = t + 6 * LAB_FPS; } }, { passive: true });
  darkMq.addEventListener("change", e => { pal = LAB_PALETTES[e.matches ? "dark" : "light"]; frame(); });
}
