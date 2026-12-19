"use strict";

// Builds the Today and History views from stored data. Used by the public
// board page, so it only uses the data passed in: { days, people, me, status }.

function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : String(k));
  return n;
}

const initials = (people, id) => personName(people, id).split(/\s+/).map(w => w[0] || "").join("").slice(0, 2).toUpperCase();

function avatar(data, id) {
  const p = data.people[id];
  const usable = p && p.photo && (!p.photo.expiresAt || p.photo.expiresAt > Date.now()) && !data.noPhotos;
  if (usable) return el("img", { class: "ava", src: p.photo.url, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
  return el("span", { class: "ava ava-txt", "aria-hidden": "true" }, initials(data.people, id));
}

function rankBadge(rank) {
  return el("span", { class: `rank${rank <= 3 ? ` r${rank}` : ""}` }, rank);
}

function flags(row) {
  return row.flawless ? el("span", { class: "flag", title: "Flawless: no hints, no mistakes" }, "✦") : null;
}

function resultRow(data, row) {
  const me = row.id === data.me;
  const name = el("span", { class: "name" }, personName(data.people, row.id));
  if (row.state === "failed") {
    return el("li", { class: `row failed${me ? " me" : ""}` },
      el("span", { class: "rank", title: "Didn't solve it" }, "✗"), avatar(data, row.id), name, el("span", { class: "score muted" }, "failed"));
  }
  if (row.rank == null && row.state === "solved") {
    return el("li", { class: `row${me ? " me" : ""}` },
      el("span", { class: "rank", title: "Not on LinkedIn's leaderboard yet" }, "–"), avatar(data, row.id), name, flags(row),
      fmtScore(row) ? el("span", { class: "score" }, fmtScore(row)) : el("span", { class: "score muted" }, "solved"));
  }
  if (row.rank == null) {
    return el("li", { class: `row waiting${me ? " me" : ""}` },
      el("span", { class: "rank" }, "–"), avatar(data, row.id), name, el("span", { class: "score muted" }, "not yet"));
  }
  return el("li", { class: `row${me ? " me" : ""}` },
    rankBadge(row.rank), avatar(data, row.id), name, flags(row), el("span", { class: "score" }, fmtScore(row)));
}

// The day's own result in History: "You #2 · 0:42", "You · 5 guesses" (not ranked yet), "You: failed" or "You: –".
function mineText(r) {
  if (!r) return "You: –";
  if (r.state === "failed") return "You: failed";
  if (r.rank != null) return `You #${r.rank} · ${fmtScore(r)}`;
  return r.state === "solved" ? `You · ${fmtScore(r) || "solved"}` : "You: –";
}

// Today: one card per game with its connections leaderboard.
function renderToday(data, onOpenGame) {
  const games = latestDays(data.days);
  if (!games.length) return el("p", { class: "empty" }, "No results yet. The first check runs a minute after installing.");
  return el("div", {}, renderDaily(data, games), el("div", { class: "grid" }, games.map(d => {
    const played = d.rows.filter(hasPlayed).length;
    return el("section", { class: "card game" },
      el("header", { class: "card-head" },
        el("h2", {}, onOpenGame ? el("button", { class: "linkish", onclick: () => onOpenGame(d.type), title: "History" }, gameName(d.type)) : gameName(d.type)),
        el("span", { class: "puzzle" }, `#${d.puzzle}`),
        el("span", { class: "count" }, `${played} of ${d.rows.length} played`)),
      d.rows.length
        ? el("ol", { class: "rows" }, d.rows.map(r => resultRow(data, r)))
        : el("p", { class: "muted" }, "No connections on the leaderboard yet."));
  })));
}

const perDayText = s => (Math.round(s.perDay * 10) / 10).toFixed(1);
const leaderCells = s => [el("td", {}, s.played), el("td", {}, s.wins), el("td", {}, avgRankText(s)), el("td", { class: "pts" }, s.points),
  el("td", { class: "per-day" }, perDayText(s))];
const dailyCells = s => leaderCells(s).slice(0, 4); // one day: no points per day

// Top of Today: everyone who played one of today's games, all games together.
function renderDaily(data, games) {
  const n = games.filter(d => d.rows.some(hasPlayed)).length;
  if (!n) return null;
  return el("section", { class: "card leader daily" },
    el("header", { class: "card-head" }, el("h2", {}, "Today's leaderboard"),
      el("span", { class: "count" }, `${n} ${n === 1 ? "game" : "games"}`)),
    sortableTable(data, "daily", DAILY_COLS, DAILY_SORT, sort => daily(data.days, sort, data.people), dailyCells));
}

// Table sorts, remembered per browser and view (fall back to the default without storage).
const sorts = {};
function tableSort(name, cols, fallback) {
  if (!sorts[name]) {
    try { sorts[name] = JSON.parse(localStorage.getItem(`lgt-sort-${name}`)); } catch (e) { /* no storage */ }
    if (!sorts[name] || !cols.some(c => c.key === sorts[name].key)) sorts[name] = fallback;
  }
  return sorts[name];
}
function setTableSort(name, sort) {
  sorts[name] = sort;
  try { localStorage.setItem(`lgt-sort-${name}`, JSON.stringify(sort)); } catch (e) { /* no storage */ }
}

const playerCell = (data, id) => el("td", { class: "l" }, el("span", { class: "who" }, avatar(data, id),
  el("span", { class: "name" }, personName(data.people, id))));

// Columns marked `fold` start collapsed on phones held upright (narrow, tap + to open, − to close again), so the
// table fits without hiding anything; which ones are open is remembered per browser and table.
const folds = {};
function openFolds(name) {
  if (!folds[name]) {
    try { folds[name] = JSON.parse(localStorage.getItem(`lgt-open-${name}`)); } catch (e) { /* no storage */ }
    if (!Array.isArray(folds[name])) folds[name] = [];
  }
  return folds[name];
}
function toggleFold(name, key) {
  const open = openFolds(name);
  folds[name] = open.includes(key) ? open.filter(k => k !== key) : open.concat(key);
  try { localStorage.setItem(`lgt-open-${name}`, JSON.stringify(folds[name])); } catch (e) { /* no storage */ }
}

// A standings table: a click on a column header sorts by it (again: reverses).
// rows(sort) gives the sorted entries, cells(entry) the cells after the player.
function sortableTable(data, name, cols, fallback, rows, cells) {
  const sort = tableSort(name, cols, fallback), open = openFolds(name);
  const redraw = () => wrap.replaceWith(sortableTable(data, name, cols, fallback, rows, cells));
  const foldClass = c => c.fold ? `fold${open.includes(c.key) ? " open" : ""}` : null;
  const head = cols.map(c => {
    const on = c.key === sort.key, isOpen = open.includes(c.key);
    const pick = () => { setTableSort(name, on ? { key: c.key, dir: -sort.dir } : { key: c.key, dir: c.dir }); redraw(); };
    return el("th", { class: c.key === "name" ? "l" : foldClass(c), title: c.title, "aria-sort": on ? (sort.dir > 0 ? "ascending" : "descending") : null },
      c.fold ? el("button", { class: "fold-btn", "aria-label": `${isOpen ? "Collapse" : "Show"} ${c.label}`, "aria-expanded": String(isOpen),
        onclick: () => { toggleFold(name, c.key); redraw(); } }, isOpen ? "−" : "+") : null,
      el("button", { class: `sort${on ? " on" : ""}${c.title ? " help" : ""}`, onclick: pick },
        el("span", { class: "lbl" }, c.label), c.short ? el("span", { class: "lbl short" }, c.short) : null, el("span", { class: "arrow", "aria-hidden": "true" }, on ? (sort.dir > 0 ? "▲" : "▼") : "")));
  });
  const row = s => {
    const tds = cells(s);
    tds.forEach((td, i) => { const f = foldClass(cols[i + 1]); if (f) td.className = `${td.className} ${f}`.trim(); });
    return el("tr", { class: s.id === data.me ? "me" : null }, playerCell(data, s.id), tds);
  };
  const table = el("table", { class: "standings" },
    el("thead", {}, el("tr", {}, head)),
    el("tbody", {}, rows(sort).map(row)));
  // Wider than the card (columns opened on a phone): it scrolls sideways inside the card instead of being cut off.
  const wrap = el("div", { class: "table-wrap" }, table);
  return wrap;
}

const avgRankText = s => s.avgRank == null ? "–" : s.avgRank.toFixed(1);

function standingsTable(data, type, days) {
  // Pinpoint counts guesses: best and average as numbers ("3", "3.5"), times as 1:05.
  const guesses = byGuesses(data.days, type);
  const score = v => v == null ? "" : guesses ? String(Math.round(v * 10) / 10) : fmtTime(v);
  const cols = !guesses ? STANDING_COLS : STANDING_COLS.map(c =>
    c.key === "best" ? Object.assign({}, c, { title: "Fewest guesses" }) : c.key === "avg" ? Object.assign({}, c, { title: "Average number of guesses" }) : c);
  return sortableTable(data, "history", cols, DEFAULT_SORT, sort => standings(days, type, sort, data.people),
    s => [el("td", {}, s.played), el("td", {}, s.wins), el("td", {}, avgRankText(s)), el("td", {}, score(s.best)), el("td", {}, score(s.avg)),
      el("td", { class: "pts" }, s.points), el("td", { class: "per-day" }, perDayText(s))]);
}

// The range Standings and the Leaderboard add up (RANGES in common.js): starts with the month on every visit,
// shared by both views until the page is reloaded.
let range = DEFAULT_RANGE;
function rangePicker(data, onPick) {
  return el("nav", { class: "range", "aria-label": "Range" }, RANGES.map(r =>
    el("button", { class: r === range ? "on" : null, "aria-pressed": String(r === range), onclick: () => { range = r; onPick(); } },
      rangeLabel(r, data.days))));
}
const countText = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const noResults = data => el("p", { class: "range-empty" }, range === "all" ? "No results yet." : `No results in ${rangeLabel(range, data.days)} yet.`);

// Leaderboard: everyone who played in the range, over all games.
function renderLeaderboard(data) {
  if (!Object.keys(data.days).length) return el("p", { class: "empty" }, "No results yet.");
  const days = Object.values(rangeDays(data.days, range));
  const games = new Set(days.map(d => d.type)).size, dates = new Set(days.map(d => d.date)).size;
  const rows = leaderboard(rangeDays(data.days, range), LEADER_SORT, data.people);
  const card = el("section", { class: "card leader" },
    el("header", { class: "card-head" }, el("h2", {}, "Leaderboard"),
      el("span", { class: "count" }, `${countText(games, "game", "games")} · ${countText(dates, "day", "days")}`)),
    rangePicker(data, () => view.replaceWith(renderLeaderboard(data))),
    rows.length ? sortableTable(data, "leaderboard", LEADER_COLS, LEADER_SORT, sort => leaderboard(rangeDays(data.days, range), sort, data.people), leaderCells)
      : noResults(data));
  const view = el("div", { class: "leader-view" }, card, dayWinsTableCard(data));
  return view;
}

// Leaderboard → Daily wins: how many finished days everyone won per category, in the same range.
function dayWinsTableCard(data) {
  const days = rangeDays(data.days, range), done = dayResults(days).filter(d => !d.running).length;
  const rows = dayWins(days, DAYWIN_SORT, data.people);
  return el("section", { class: "card leader" },
    el("header", { class: "card-head" }, el("h2", {}, "Daily wins"), el("span", { class: "count" }, countText(done, "finished day", "finished days"))),
    rows.length ? sortableTable(data, "daywins", DAYWIN_COLS, DAYWIN_SORT, sort => dayWins(days, sort, data.people),
      s => [el("td", { class: "pts" }, s.points), el("td", {}, s.wins), el("td", {}, s.avgRank)])
      : el("p", { class: "range-empty" }, range === "all" ? "No finished days yet." : `No finished days in ${rangeLabel(range, data.days)} yet.`));
}

// History → Standings of one game in the range.
function standingsCard(data, type) {
  const days = rangeDays(data.days, range);
  const card = el("section", { class: "card" },
    el("header", { class: "card-head" }, el("h2", {}, "Standings"), el("span", { class: "count" }, countText(daysOf(days, type).length, "day", "days"))),
    rangePicker(data, () => card.replaceWith(standingsCard(data, type))),
    standings(days, type, null, data.people).length ? standingsTable(data, type, days) : noResults(data));
  return card;
}

// History → Days: the newest DAYS_SHOWN, the rest behind "Show all" (until the page is reloaded).
const DAYS_SHOWN = 30;
let allDays = false;
function daysCard(data, type) {
  const list = daysOf(data.days, type);
  const shown = allDays ? list : list.slice(0, DAYS_SHOWN);
  const card = el("section", { class: "card" }, el("header", { class: "card-head" }, el("h2", {}, "Days"),
      el("span", { class: "count" }, countText(list.length, "day", "days"))),
    el("ol", { class: "days" }, shown.map(d => dayItem(data, d))),
    shown.length < list.length ? el("button", { class: "more", onclick: () => { allDays = true; card.replaceWith(daysCard(data, type)); } },
      `Show all ${list.length} days`) : null);
  return card;
}

function dayItem(data, d) {
  const ranked = d.rows.filter(r => r.rank != null);
  const mine = d.rows.find(r => r.id === data.me);
  return el("li", { class: "day" },
    el("div", { class: "day-head" },
      el("strong", {}, fmtDay(d.date)), el("span", { class: "puzzle" }, `#${d.puzzle}`),
      data.me ? el("span", { class: "count" }, mineText(mine)) : null),
    el("div", { class: "podium" }, ranked.slice(0, 3).map(r =>
      el("span", { class: "pod" }, rankBadge(r.rank), personName(data.people, r.id).split(" ")[0], el("span", { class: "muted" }, fmtScore(r))))));
}

// History → Daily wins: every day (all games together) with its winners by points (first), wins and average rank.
let allDayWins = false;
function dayWinsCard(data) {
  const list = dayResults(data.days), shown = allDayWins ? list : list.slice(0, DAYS_SHOWN);
  const card = el("section", { class: "card daywins" }, el("header", { class: "card-head" }, el("h2", {}, "Daily wins"),
      el("span", { class: "count" }, countText(list.length, "day", "days"))),
    el("ol", { class: "days" }, shown.map(d => dayWinItem(data, d))),
    shown.length < list.length ? el("button", { class: "more", onclick: () => { allDayWins = true; card.replaceWith(dayWinsCard(data)); } },
      `Show all ${list.length} days`) : null);
  return card;
}
const winNames = (data, ids) => ids.map(id => personName(data.people, id).split(" ")[0]).join(", ");
function dayWinItem(data, d) {
  const side = (label, c, text) => el("span", { class: "pod" }, el("span", { class: "muted" }, label),
    c.ids.length ? [winNames(data, c.ids), el("span", { class: "muted" }, text(c.value))] : el("span", { class: "muted" }, "–"));
  return el("li", { class: "day" },
    el("div", { class: "day-head" }, el("strong", {}, fmtDay(d.date)), d.running ? el("span", { class: "live" }, "running") : null,
      el("span", { class: "count" }, countText(d.games, "game", "games"))),
    el("div", { class: "daywin-main" }, rankBadge(1),
      d.points.ids.length ? [el("span", { class: "name" }, winNames(data, d.points.ids)), el("span", { class: "score" }, `${d.points.value} pts`)]
        : el("span", { class: "muted" }, "No points yet")),
    el("div", { class: "podium" }, side("Wins", d.wins, v => `(${v})`), side("Ø rank", d.avgRank, v => `(${(Math.round(v * 10) / 10).toFixed(1)})`)));
}

// History: Daily wins (pill 0, the default) or one game: standings in the chosen range, and the days themselves.
const DAYWINS = 0;
function renderHistory(data, type, onPickGame) {
  const types = [...new Set(Object.values(data.days).map(d => d.type))].sort((a, b) => a - b);
  if (!types.length) return el("p", { class: "empty" }, "No history yet.");
  if (!types.includes(type)) type = DAYWINS;
  const pill = (t, label) => el("button", { class: `pill${t === type ? " on" : ""}`, "aria-pressed": String(t === type), onclick: () => onPickGame(t) }, label);
  const pills = el("nav", { class: "pills", "aria-label": "Game" }, pill(DAYWINS, "Daily wins"), types.map(t => pill(t, gameName(t))));
  return el("div", { class: "history" }, pills, type === DAYWINS ? dayWinsCard(data)
    : el("div", { class: "hist-grid" }, standingsCard(data, type), daysCard(data, type)));
}
