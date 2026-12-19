"use strict";

// The board's animated background, in the style of late-80s 16-colour adventure games, all of it LGT's own:
// - the scene (canvas #lab, fixed behind the page): a night sky with twinkling stars and drifting clouds, a moon,
//   green hills with a haunted Victorian mansion whose lights go on and off, a bare tree and a fence. The mansion
//   stands where no card covers it (on phones just above the first card), on a flat hilltop. Shadows pass its lit
//   windows, bats circle the tower, an owl blinks in the tree and a cat sits on the fence; now and then a ghost drifts
//   out, someone with a lantern walks up the path, and a meteor lands beside the mansion with a purple glow.
// - the crew (canvas #crew, fixed above the cards, clicks pass through): characters that stand on the top edges of
//   cards with free space above them, walk along them and stop to do their thing (pour a flask, sing, scan...).
// Light and dark mode differ only in palette (twilight and night). Paused while the tab is hidden; nothing flashes.

const LAB_FPS = 12;
const EGA = {
  black: "#000000", blue: "#0000aa", green: "#00aa00", cyan: "#00aaaa", red: "#aa0000", magenta: "#aa00aa",
  brown: "#aa5500", gray: "#aaaaaa", dgray: "#555555", lblue: "#5555ff", lgreen: "#55ff55", lcyan: "#55ffff",
  lred: "#ff5555", lmagenta: "#ff55ff", yellow: "#ffff55", white: "#ffffff"
};
const LAB_PALETTES = {
  light: { sky: ["#000066", "#00007a", "#0000aa", "#2a2ad0", "#5555ff"], star: EGA.white, star2: EGA.lcyan,
    cloud: "#8c8cd8", cloudShade: "#6a6ac0", moon: "#ffffaa", moonShade: "#d8d890", bat: "#000022", cat: "#000022" },
  dark: { sky: ["#000000", "#000000", "#00000f", "#000020", "#000033"], star: EGA.white, star2: EGA.lcyan,
    cloud: "#3a3a52", cloudShade: "#26263a", moon: "#ffffaa", moonShade: "#c8c880", bat: "#55557a", cat: "#44445e" }
};

/* ---------- the crew: sprites face right, "." is transparent ---------- */

// Each character: colours, the standing/walking frames (legs swap), an action pose (rows replaced by index)
// and the effect drawn while acting.
const CREW = {
  nerd: { colors: { o: "#ff8833", s: "#ffb08a", k: EGA.black, w: EGA.white, R: EGA.red, g: EGA.green, c: "#c8a060", b: EGA.brown, B: "#cc3333" },
    rows: ["...ooooo..", "..ooooooo.", "..osssss..", "..kkskks..", "..ssssss..", "...swws...", "....ss....", "..wwRww...",
      ".wgggggw..", ".sgggggs..", ".sgggggs..", "..ggggg...", "..ccccc..."],
    legs: [["..cc.cc...", "..ss.ss...", "..ww.ww...", ".bbb.bbb.."], ["...ccc....", "...s.s....", "...w.w....", "..bb.bb..."]],
    act: { 9: ".sgggBBB..", 10: ".sggBBBB.." }, effect: "think" },
  girl: { colors: { n: "#221111", Y: EGA.yellow, s: "#ffb08a", k: EGA.black, R: EGA.lred, t: EGA.cyan, j: EGA.blue, w: EGA.white },
    rows: ["..nnnnn...", ".nnnnnnnY.", ".nnsssss..", ".nnsksks..", ".nnssssss.", ".nn.sRs...", ".nn..s....", "..tttttt..",
      ".s.tttt.s.", ".s.ssss.s.", "...jjjj...", "...jjjj..."],
    legs: [["...jj.jj..", "...jj.jj..", "...jj.jj..", "..ww..ww.."], ["....jjj...", "....j.j...", "....j.j...", "...ww.ww.."]],
    act: {}, effect: "gum" },
  punk: { colors: { m: EGA.lmagenta, s: "#ffb08a", k: EGA.black, R: EGA.red, l: "#222222", a: EGA.gray, r: EGA.red, f: EGA.dgray, B: "#111111", g: EGA.gray },
    rows: ["....mm....", "...mmmm...", "...mmmm...", "..ssssss..", "..skssks..", "..ssssss..", "...sRRs...", "....ss....",
      ".lllllll..", "llalllall.", "s.lllll.s.", "..rrrrr...", "..rrrrrr.."],
    legs: [["...ff.ff..", "...ff.ff..", "..BBB.BBB.", "..BBB.BBB."], ["....fff...", "....f.f...", "...BB.BB..", "...BB.BB.."]],
    act: { 6: "...sRRsg..", 7: "....ss.s..", 10: "s.lllll..." }, effect: "sing" },
  cop: { colors: { a: EGA.yellow, P: "#000077", Y: EGA.yellow, o: "#ff9944", k: EGA.black, u: EGA.gray, G: EGA.dgray, b: "#222222", B: "#111111" },
    rows: ["..a....a..", "...a..a...", "..PPPPPP..", "..PPYPPPP.", "..ooooo...", "..kokoko..", "..ooooo...", "...ooo....",
      "..uuuuuu..", ".uuYuuuuu.", ".ouuuuuo..", "..uuuuu...", "..bbbbb..."],
    legs: [["..uu.uu...", "..uu.uu...", "..uu.uu...", ".BBB.BBB.."], ["...uuu....", "...u.u....", "...u.u....", "..BB.BB..."]],
    act: { 10: ".ouuuuuuGG" }, effect: "scan" },
  scientist: { colors: { w: EGA.white, s: "#ffb08a", G: EGA.dgray, L: EGA.lgreen, M: EGA.white, c: EGA.white, R: EGA.red, d: "#333344", b: "#111111", F: EGA.lgreen },
    rows: [".w.ww.w...", "wwwwwwww..", "wwsssssw..", ".wGLsGLs..", ".wsssssss.", "..sMMMs...", "...sss....", "..cccccc..",
      ".ccccccc..", "cRcccccR..", "..ccccc...", "..ccccc...", "..ccccc..."],
    legs: [["..dd.dd...", "..dd.dd...", "..dd.dd...", ".bbb.bbb.."], ["...ddd....", "...d.d....", "...d.d....", "..bb.bb..."]],
    act: { 8: ".cccccccRF", 9: "cRcccccc.F" }, effect: "bubbles" },
  oops: { // the clumsy tentacle: a yellow blob with a curly tip, big goofy eyes and suction cups; it hops
    colors: { y: EGA.yellow, s: "#ccaa00", c: "#fff6c0", o: "#e08800", w: EGA.white, k: EGA.black, R: EGA.lred },
    rows: [".......yy...", "......yy....", "....yyys....", "....yyyys...", "...ywwywws..", "...ywkywks..", "...yyyyyyy..",
      "...yykkkyys.", "...yykRkyys.", "..yyyyoyyys.", "..yyyocoyys.", "..yyyyoyyys.", ".yyyyyoyyyys", ".yyyyocoyyys"],
    legs: [["yyyyyyoyyyyy", "cc.cc..cc.cc"], [".yyyyyoyyyy.", ".cc.cc.cc.c."]], hop: true, act: {}, effect: "fall" },
  boss: { // the evil tentacle: a blue blob with angry brows, a monocle and a toothy grin
    colors: { b: EGA.lblue, B: EGA.blue, c: "#aaccff", w: EGA.white, k: EGA.black, e: "#000044", m: EGA.yellow },
    rows: [".......bb...", "......bb....", "....bbbB....", "..ee.bbeeB..", "...wwbmwmB..", "...wkbmkmB..", "...bbbbmBB..",
      "...kwkwkbB..", "...bkkkbbB..", "..bbbcbbbbB.", "..bbcBcbbbB.", "..bbbcbbbbB.", ".bbbbcbbbbbB", ".bbbcBcbbbbB"],
    legs: [["bbbbbcbbbbbb", "cc.cc..cc.cc"], [".bbbbcbbbbb.", ".cc.cc.cc.c."]], hop: true, act: {}, effect: "zap" },
  nurse: { colors: { W: EGA.white, R: EGA.red, g: EGA.gray, s: "#ffb08a", k: EGA.black, B: "#ddddee" },
    rows: ["...WWWW...", "...WRWW...", "..ggggg...", ".gssssgg..", "..kkskk...", "..ssssss..", "...sRs....", "....s.....",
      "..WWWWW...", ".WWWWWWW..", ".sWWWWWs..", "..WWWWW...", "..WWWWW...", "..WWWWWW.."],
    legs: [["...s..s...", "...s..s...", "..BB..BB.."], ["....ss....", "....ss....", "...BBBB..."]],
    act: { 9: ".WWWWWWs..", 10: ".sWWWWW..." }, effect: "syringe" },
  mummy: { // stands still, facing you, arms crossed, and snoozes: never walks
    colors: { w: "#ddddcc", l: "#aaaa99", a: "#f4f4e8", d: "#77776a", e: "#555544", k: EGA.black },
    rows: ["...wlww...", "..wlwwlw..", "..wwlwww..", "..eewwee..", "..wwwlww..", "...lwwl...", "....ww....", "..wlwwlw..",
      ".wwlwwlww.", ".aaaadaaa.", ".daadaaad.", "..wdwwdw..", "..wlwwlw..", "..wwwlwwl.", "...wlwl.l."],
    legs: [["...lwwl...", "...wwlw...", "...wlww...", "..llllll.."]], still: true,
    act: { 4: "..wwkwww..", 13: "..wwwlww..", 14: "...wlwlll." }, effect: "snore" },
  son: { colors: { h: "#332211", s: "#ffb08a", k: EGA.black, w: EGA.white, T: "#222222", C: "#557733", c: "#886633", b: "#111111" },
    rows: ["..hhhhh...", "..hssssh..", "..kkkkkk..", "..sksks...", "..ssssss..", "..sswws...", "...sss....", ".TTTTTTT..",
      "sTTwwTTTs.", "sTTwkTTTs.", ".TTTTTTT..", "..CCCCC...", "..CcCcC..."],
    legs: [["..Cc.cC...", "..cC.Cc...", ".bbb.bbb.."], ["...CcC....", "...c.C....", "..bb.bb..."]],
    act: { 0: "..hhhhh.s.", 1: "..hssssss.", 8: "sTTwwTTT..", 9: "sTTwkTTT.." }, effect: "huh" }
};
const CAST = ["nerd", "girl", "punk", "cop", "scientist", "oops", "boss", "nurse", "mummy", "son"];
for (const c of Object.values(CREW)) {
  const pad = f => { const w = Math.max(...f.map(r => r.length)); return f.map(r => r.padEnd(w, ".")); };
  c.frames = c.legs.map(l => pad([...c.rows, ...l]));
  c.actFrame = pad([...c.rows, ...c.legs[c.legs.length - 1]].map((r, i) => c.act[i] || r));
  c.w = c.frames[0][0].length;
  c.h = c.frames[0].length;
}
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
  let stars = [], clouds = [], windows = [], shadows = [], house = null, meteor = null, nextMeteor = 0, meteorSpots = [], crew = [];
  let ghost = null, nextGhost = 20 * LAB_FPS, walker = null, nextWalker = 8 * LAB_FPS;
  let t = 0, last = 0, raf = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- the scene ---------- */

  function measure() {
    const phone = innerWidth < 600;
    PX = phone ? 2 : 4; CPX = phone ? 2 : 3;
    W = bgCanvas.width = Math.ceil(innerWidth / PX);
    H = bgCanvas.height = Math.ceil(innerHeight / PX);
    CW = crewCanvas.width = Math.ceil(innerWidth / CPX);
    CH = crewCanvas.height = Math.ceil(innerHeight / CPX);
    // What covers the scene with the page scrolled to the top (in scene pixels): the header and note above, and
    // the cards. The mansion goes where nothing covers it, preferably on the right at about half height; on phones
    // that's just above the first card. Its hill rises to it with a flat top, so it stands on solid ground.
    const px = r => ({ l: r.left / PX, r: r.right / PX, t: (r.top + scrollY) / PX, b: (r.bottom + scrollY) / PX });
    const above = [...document.querySelectorAll(".top, .note:not([hidden])")].map(e => px(e.getBoundingClientRect()));
    topLimit = Math.max(0, ...above.map(r => r.b)) + 2;
    covers = [...document.querySelectorAll("#view .card, #view .pills, #unlock:not([hidden]), #error:not([hidden])")]
      .map(e => px(e.getBoundingClientRect())).filter(r => r.r > r.l);
    hillW = phone ? 0.25 : 0.14;
    house = placeHouse();
    meteorSpots = spots();
    stars = Array.from({ length: Math.round(W * H / 220) }, (_, i) => ({ x: Math.floor(labHash(i * 3 + 1) * W), y: Math.floor(labHash(i * 3 + 2) * H * 0.6),
      big: labHash(i * 3 + 3) < 0.06, p: labHash(i * 7) * 6.28 }));
    clouds = Array.from({ length: Math.max(2, Math.round(W / 70)) }, (_, i) => ({ x: labHash(i + 99) * W, y: Math.round(H * (0.08 + labHash(i + 199) * 0.3)),
      w: Math.round(20 + labHash(i + 299) * 26), v: (0.15 + labHash(i + 399) * 0.3) / LAB_FPS }));
    windows = []; shadows = [];
    if (!nextMeteor) nextMeteor = t + 3 * LAB_FPS; // the first one soon after opening, then every minute or two
  }

  // The mansion's footprint around (x, y) = (left wall, ground): the tower and spire stick out on the left.
  const FOOT = { l: -9, r: 64, t: -64 };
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

  // The hills: a low one on the left, the mansion's hill with a flat top under the whole house.
  function ground(x) {
    const f = x / W, base = Math.max(H * 0.66, house.y + 6);
    const rolling = base - H * 0.04 * Math.exp(-((f - 0.25) ** 2) / 0.02) + Math.sin(x / 9) * 0.8;
    const pl = house.x - 7, pr = house.x + 65, d = x < pl ? pl - x : x > pr ? x - pr : 0;
    const k = Math.exp(-((d / (W * hillW)) ** 2));
    return Math.round(house.y * k + rolling * (1 - k));
  }

  // Where a meteor may land: on the hill beside the mansion, where no card covers the glow.
  function spots() {
    const out = [];
    for (const dx of [-44, -36, -16, 74, 82, 92, 104]) {
      const x = house.x + dx, y = ground(x);
      if (free(x - 12, x + 12, y - 16, y + 4)) out.push(x);
    }
    return out;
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
    // the moon: a crescent with a few craters
    const mx = Math.round(W * 0.6), my = Math.round(H * 0.18), r = Math.max(7, Math.round(Math.min(W, H) * 0.06));
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      if ((x - r * 0.5) ** 2 + y * y < r * r) continue; // the dark part: a crescent remains on the left
      P(mx + x, my + y, labHash((x + 50) * 131 + y) < 0.08 ? pal.moonShade : pal.moon);
    }
    for (const c of clouds) {
      const x = Math.round(c.x), y = c.y, w = c.w;
      R(x + 2, y + 3, w - 4, 1, pal.cloudShade); R(x, y + 2, w, 1, pal.cloudShade); // a flat, shaded bottom
      R(x + 1, y + 1, w - 2, 1, pal.cloud); R(x + 3, y, w - 8, 1, pal.cloud);    // puffs on top
      R(x + 5, y - 1, Math.round(w / 3), 1, pal.cloud); R(x + Math.round(w / 2), y - 1, Math.round(w / 4), 1, pal.cloud);
      R(x + 7, y - 2, Math.round(w / 5), 1, pal.cloud);
      for (let i = x + 1; i < x + w - 1; i += 2) P(i, y + 4, pal.cloudShade);
    }
  }

  function hills() {
    for (let x = 0; x < W; x++) {
      const g = ground(x);
      R(x, g, 1, H - g, EGA.green);
      for (let y = g; y < H; y++) if (labHash(x * 7919 + y * 104729) < Math.max(0.04, 0.5 - (y - g) / 10)) P(x, y, EGA.lgreen);
      P(x, g, EGA.lgreen);
    }
    // a path winding down from the porch
    for (let y = house.y; y < H; y++) {
      const f = (y - house.y) / Math.max(1, H - house.y), x = pathX(y);
      R(x, y, 2 + Math.round(f * 6), 1, EGA.dgray);
      if (y % 3 === 0) P(x + 1, y, EGA.gray);
    }
  }

  function tree(x, y) {
    const c1 = EGA.brown, c2 = "#ff7744";
    R(x, y - 18, 2, 18, c1); R(x - 1, y - 2, 4, 2, c1);
    const branch = (bx, by, dx, dy, n, c) => { for (let i = 0; i < n; i++) { P(bx + dx * i + Math.round(Math.sin(i) * 0.6), by + dy * i, c); } };
    branch(x, y - 18, -1, -1, 7, c1); branch(x + 1, y - 18, 1, -1, 8, c1); branch(x + 1, y - 12, 1, -0.5, 9, c2);
    branch(x, y - 10, -1, -0.6, 8, c2); branch(x - 6, y - 24, -1, 0.3, 4, c2); branch(x + 8, y - 26, 1, 0.4, 5, c2); branch(x + 9, y - 16, 0.5, -1, 4, c1);
  }

  // The mansion, LGT's own design: a tower with a pointed roof, two storeys under gabled roofs, a porch.
  function mansion(doorOpen) {
    const { x, y } = house;
    const wall = EGA.dgray, trim = EGA.gray, roof = EGA.blue, roofHi = EGA.lblue, win = EGA.yellow, dark = "#222244";
    R(x + 4, y - 28, 52, 28, wall);                       // main block
    for (let i = 0; i < 14; i++) R(x + 2 + i, y - 29 - i, 56 - i * 2, 1, i % 3 ? roof : roofHi); // hipped roof
    R(x + 18, y - 52, 24, 9, roof); R(x + 19, y - 53, 22, 1, roofHi); // roof ridge
    R(x + 44, y - 50, 4, 9, EGA.red); R(x + 43, y - 51, 6, 1, EGA.dgray); // chimney
    R(x + 10, y - 47, 3, 6, EGA.red);
    R(x - 6, y - 40, 14, 40, wall);                       // the tower
    for (let i = 0; i < 16; i++) R(x + 1 - Math.floor(i * 0.5), y - 41 - (16 - i), Math.max(1, i + 1), 1, i % 4 ? roof : roofHi);
    R(x - 7 + 7, y - 60, 1, 4, trim); P(x, y - 61, EGA.yellow);
    R(x - 8, y - 41, 18, 1, trim); R(x - 8, y - 22, 18, 1, trim);
    R(x + 2, y - 15, 56, 1, trim);                        // porch roof
    R(x + 2, y - 14, 56, 2, roof);
    for (let i = 0; i < 7; i++) R(x + 4 + i * 9, y - 12, 1, 12, trim); // porch posts
    R(x + 2, y - 5, 56, 1, trim);                         // porch rail
    if (doorOpen) R(x + 32, y - 9, 4, 9, EGA.yellow); else { R(x + 32, y - 9, 4, 9, EGA.red); P(x + 35, y - 5, EGA.yellow); } // the door
    R(x - 4, y - 1, 66, 2, "#aa3333");                    // red brick base
    for (let i = x - 4; i < x + 62; i += 3) P(i, y - 1, EGA.lred);
    // windows: some lit, and every now and then one goes on or off
    if (!windows.length) {
      const spots = [];
      for (let i = 0; i < 6; i++) spots.push([x + 8 + i * 8, y - 25], [x + 8 + i * 8, y - 12]);
      spots.push([x - 3, y - 36], [x + 2, y - 36], [x - 3, y - 18], [x + 2, y - 18], [x + 26, y - 50], [x + 32, y - 50]);
      for (const [wx, wy] of spots) if (!(wx >= x + 30 && wx <= x + 36 && wy === y - 12)) windows.push({ x: wx, y: wy, on: Math.random() < 0.7 });
    }
    for (const w of windows) {
      R(w.x, w.y, 4, 5, w.on ? win : dark); R(w.x - 1, w.y + 5, 6, 1, trim);
      if (w.on) R(w.x + 1, w.y, 1, 5, "#dddd33");
    }
    if (t % (LAB_FPS * 3) === 0) { const w = windows[Math.floor(Math.random() * windows.length)]; if (w) w.on = !w.on; }
    // a picket fence on the hill
    const fx = x + 70;
    if (fx < W - 4) for (let i = 0; i < 20; i += 3) { const gy = ground(fx + i); R(fx + i, gy - 5, 1, 5, EGA.gray); }
  }

  // A meteor now and then: it lands on the hill beside the mansion (coming in from that side, so it doesn't cross
  // the house) with a purple glow and a glowing rock that cools down.
  function drawMeteor(front) {
    if (!meteor && t >= nextMeteor) {
      const left = meteorSpots.filter(x => x < house.x), right = meteorSpots.filter(x => x > house.x);
      const side = right.length && (!left.length || Math.random() < 0.6) ? right : left;
      if (side.length) {
        const tx = side[Math.floor(Math.random() * side.length)], ty = ground(tx) - 1, dir = tx > house.x ? 1 : -1;
        meteor = { x: tx + 90 * dir, y: ty - 100, tx, ty, v: 3.5, hit: 0 };
      } else { // no free spot beside it: behind the mansion, as before
        const tx = house.x + 20 + Math.random() * 24, ty = house.y - 40;
        meteor = { x: tx + 90, y: ty - 90, tx, ty, v: 3.5, hit: 0, behind: true };
      }
    }
    if (!meteor) return;
    const m = meteor;
    if (!m.hit) {
      if (front) return; // the flight passes behind the mansion's tower and the tree
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
      for (let i = 1; i < 14; i++) P(m.x + dx / d * -i * 1.6 + Math.sin(i + t) * 0.5, m.y + dy / d * -i * 1.6, i < 4 ? EGA.yellow : i < 8 ? "#ff8833" : EGA.red);
      R(m.x - 1, m.y - 1, 3, 3, "#776655"); P(m.x, m.y, EGA.lmagenta); P(m.x + 1, m.y - 1, "#998877");
      return;
    }
    if (front === !!m.behind) return; // the glow: behind the mansion if it fell there, else in front on the hill
    const k = m.hit, life = 2.5 * LAB_FPS, f = k / life, r = 6 + f * 26;
    for (let ring = 3; ring >= 1; ring--) {
      bg.fillStyle = labHex(ring === 1 ? EGA.lmagenta : EGA.magenta, (1 - f) * 0.22 * ring);
      const rr = r * ring / 3;
      for (let y = -rr; y <= rr; y += 1) { const w = Math.sqrt(rr * rr - y * y); bg.fillRect(Math.round(m.tx - w), Math.round(m.ty + y), Math.round(w * 2), 1); }
    }
    if (!m.behind) { // the rock in a small crater: bright at first, then it cools down
      R(m.tx - 3, m.ty + 1, 7, 1, "#225522"); R(m.tx - 1, m.ty - 1, 3, 2, "#776655");
      P(m.tx, m.ty - 1, f < 0.5 ? EGA.white : f < 0.8 ? EGA.lmagenta : EGA.magenta);
    }
    if (k < 10) for (let i = 0; i < 8; i++) P(m.tx + Math.cos(i) * k * 1.5, m.ty + Math.sin(i) * k - k * 0.6, EGA.lmagenta);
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

  /* ---------- life in and around the mansion ---------- */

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
      R(w.x + 1, w.y + 1, 2, 2, "#7a6400"); R(w.x, w.y + 3, 4, 2, "#7a6400"); // head and shoulders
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
    const sw = Math.floor(t / 4) % 4; // the tail
    P(x - 1, y - 3, pal.cat); P(x - 2, y - 4 - (sw === 1 ? 1 : 0), pal.cat); P(x - 2 - (sw > 1 ? 1 : 0), y - 5 - (sw === 2 ? 1 : 0), pal.cat);
  }

  // Now and then a ghost drifts out of the mansion and fades, and someone with a lantern walks up the path and goes
  // in (the door lights up). Only where there's room for them: not on phones, where the cards cover the hill.
  const GHOST = [".www.", "wwwww", "wkwkw", "wwwww", "wwwww", "w.w.w"];
  function drawGhost() {
    if (PX < 4) return;
    if (!ghost && t >= nextGhost) ghost = { x: house.x + 20, y: house.y - 30, age: 0, dir: Math.random() < 0.5 ? -1 : 1 };
    if (!ghost) return;
    const g = ghost, life = 10 * LAB_FPS, a = Math.min(1, g.age / 20, (life - g.age) / 20) * 0.6;
    const x = Math.round(g.x + g.dir * g.age * 0.35), y = Math.round(g.y - g.age * 0.12 + Math.sin(g.age / 4) * 2);
    bg.fillStyle = labHex("#ddeeff", Math.max(0, a));
    GHOST.forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === "w") bg.fillRect(x + c, y + r, 1, 1); });
    bg.fillStyle = labHex("#000033", Math.max(0, a)); bg.fillRect(x + 1, y + 2, 1, 1); bg.fillRect(x + 3, y + 2, 1, 1);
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
      P(x + 2, y - 4, EGA.yellow); P(x + 3, y - 4, labHex(EGA.yellow, 0.5)); // the lantern
      return false;
    }
    if (!w.inside) w.inside = t;
    if (t - w.inside > LAB_FPS) { walker = null; nextWalker = t + Math.round(rnd(50, 100) * LAB_FPS); return false; }
    return true; // the door is open for a moment
  }

  function drawScene() {
    sky();
    drawMeteor(false); // its flight and a glow behind the mansion
    hills();
    const tx = Math.max(6, house.x - 24), ty = ground(tx);
    tree(tx, ty);
    const open = drawWalker();
    mansion(open);
    drawShadows();
    if (PX >= 4) { drawOwl(tx, ty); if (house.x + 90 < W - 4) drawCat(house.x + 70); }
    drawBats();
    drawGhost();
    drawMeteor(true); // the glow on the hill beside it
  }

  /* ---------- the crew on the cards ---------- */

  // Free stretches on cards' top edges: no other card in the band just above, where a character would stand.
  function slots() {
    const cards = [...document.querySelectorAll("#view .card")].map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY }; })
      .filter(c => c.r - c.l > 80);
    const need = 19 * CPX, out = [];
    for (const c of cards) {
      let segs = [[c.l + 14, c.r - 14]];
      for (const o of cards) {
        if (o === c || o.b <= c.t - need || o.t >= c.t) continue;
        segs = segs.flatMap(([a, b]) => o.r <= a || o.l >= b ? [[a, b]] : [[a, Math.min(b, o.l - 6)], [Math.max(a, o.r + 6), b]].filter(([p, q]) => q - p > 0));
      }
      for (const [a, b] of segs) if (b - a >= 70) out.push({ a, b, y: c.t });
    }
    return out;
  }

  function cast() {
    const free = slots(), pool = CAST.slice().sort(() => Math.random() - 0.5);
    crew = [];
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
        if (c.mode === "walk") { c.mode = Math.random() < 0.7 ? "act" : "idle"; c.timer = Math.round(rnd(3, 6) * LAB_FPS); }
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
    for (const c of crew) {
      const ch = c.ch, flip = c.dir < 0;
      const feet = Math.round((c.y - scrollY) / CPX), x = Math.round(c.x / CPX);
      if (feet < -2 || feet - ch.h > CH) continue;
      const acting = c.mode === "act";
      let frame = acting ? ch.actFrame : c.mode === "walk" ? ch.frames[Math.floor(t / 3 + c.phase) % ch.frames.length] : ch.frames[ch.frames.length - 1];
      let lift = c.mode === "walk" && ch.hop && Math.floor(t / 3 + c.phase) % 2 ? 1 : 0;
      if (acting && ch.effect === "fall") { // the clumsy tentacle trips and lies on its side for a moment
        const age = c.timer;
        frame = frame[0].split("").map((_, i) => frame.map(r => r[i]).reverse().join("")); // turned 90°
        if (age % 6 < 3) glyph("star", x + 4 + (age % 4), feet - frame.length - 4, EGA.yellow);
      }
      if (acting && ch.effect === "zap") lift = t % 2; // shakes with evil laughter
      const top = feet - frame.length - lift;
      cc.fillStyle = "rgba(0, 0, 0, 0.25)"; cc.fillRect(x + 1, feet - 1, frame[0].length - 2, 1);
      sprite(frame, ch.colors, x, top, flip);
      if (acting) effect(c, x, top, frame[0].length, flip);
    }
    cc.restore();
  }

  function effect(c, x, top, w, flip) {
    const front = flip ? x - 1 : x + w, k = t + c.phase * 5;
    switch (c.ch.effect) {
      case "think": if (k % 24 < 16) glyph(k % 48 < 24 ? "!" : "?", x + 3, top - 7, EGA.yellow); break;
      case "gum": { const r = (k % 30) / 6; if (r < 4) { cc.fillStyle = "#ff88cc"; for (let y = -r; y <= r; y++) { const hw = Math.round(Math.sqrt(r * r - y * y)); cc.fillRect(Math.round((flip ? x + 2 : x + w - 3) + (flip ? -hw : 0)), Math.round(top + 5 + y), hw + 1, 1); } } break; }
      case "sing": for (let i = 0; i < 2; i++) { const a = (k + i * 9) % 18; glyph("note", front + (flip ? -5 - a / 3 : a / 3), top + 2 - a / 2, i ? EGA.lmagenta : EGA.lcyan); } break;
      case "scan": { cc.fillStyle = labHex(EGA.lcyan, 0.35 + 0.2 * Math.sin(k)); const y = top + 10, n = 10 + (k % 6); for (let i = 1; i < n; i++) cc.fillRect(flip ? x - 1 - i : x + w - 1 + i, y - Math.floor(i / 4), 1, 1 + Math.floor(i / 2)); break; }
      case "bubbles": for (let i = 0; i < 3; i++) { const a = (k + i * 5) % 15; cc.fillStyle = i % 2 ? EGA.lgreen : EGA.white; cc.fillRect(Math.round((flip ? x : x + w - 1) + Math.sin(a + i) * 1), top + 7 - a, 1, 1); } break;
      case "zap": for (let i = 0; i < 6; i++) { cc.fillStyle = i % 2 ? EGA.yellow : EGA.white; cc.fillRect(x + 4 + ((k * 3 + i * 5) % 7) - 3, top - 2 - ((k + i * 3) % 4), 1, 1); } break;
      case "syringe": { const sx = flip ? x - 8 : x + w - 1, sy = top + 9; cc.fillStyle = "#aaddff"; cc.fillRect(sx, sy, 6, 2); cc.fillStyle = EGA.gray; cc.fillRect(flip ? sx - 2 : sx + 6, sy, 2, 1);
        cc.fillRect(flip ? sx + 6 : sx - 1, sy - 1, 1, 4); cc.fillStyle = EGA.lgreen; cc.fillRect(sx + 1, sy, 3, 2); if (k % 12 < 6) cc.fillRect(flip ? sx - 3 : sx + 8, sy + 1 + (k % 6), 1, 1); break; }
      case "snore": glyph("z", x + w - 4 + (k % 20) / 5, top - 4 - (k % 20) / 4, EGA.white); break;
      case "huh": glyph("?", x + 3, top - 7 - (k % 8 < 4 ? 0 : 1), EGA.white); break;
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
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 1000 / LAB_FPS) return;
    last = now;
    step();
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
  addEventListener("scroll", () => drawCrew(), { passive: true });
  const view = document.getElementById("view");
  if (view) new MutationObserver(relayout).observe(view, { childList: true, subtree: true });
  new ResizeObserver(relayout).observe(document.body);
  document.addEventListener("visibilitychange", run);
  darkMq.addEventListener("change", e => { pal = LAB_PALETTES[e.matches ? "dark" : "light"]; frame(); });
}
