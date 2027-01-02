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
// An Elo change: "+12" green, "−8" red, "±0" grey; "–" without one.
const eloChange = v => el("span", { class: `elo-change${v > 0 ? " up" : v < 0 ? " down" : ""}` },
  v == null ? "–" : v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "±0");
const dailyCells = s => [el("td", {}, s.played), el("td", {}, s.points), el("td", {}, eloChange(s.change)), s.elo == null ? el("td", {}, "–") : eloCell(s)];

// Top of Today: everyone who played one of today's games, all games together.
function renderDaily(data, games) {
  const n = games.filter(d => d.rows.some(hasPlayed)).length;
  if (!n) return null;
  return el("section", { class: "card leader daily" },
    el("header", { class: "card-head" }, el("h2", {}, "Today's leaderboard"), eloInfoButton(),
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

// The range Stats adds up (RANGES in common.js): starts with the month on every visit,
// shared by its cards until the page is reloaded.
let range = DEFAULT_RANGE;
function rangePicker(data, onPick) {
  return el("nav", { class: "range", "aria-label": "Range" }, RANGES.map(r =>
    el("button", { class: r === range ? "on" : null, "aria-pressed": String(r === range), onclick: () => { range = r; onPick(); } },
      rangeLabel(r, data.days))));
}
const countText = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const noResults = data => el("p", { class: "range-empty" }, range === "all" ? "No results yet." : `No results in ${rangeLabel(range, data.days)} yet.`);

// The Elo tab: the rating is the board's one ranking; all other totals are in Stats.
const renderElo = data => (Object.keys(data.days).length && eloCard(data)) || el("p", { class: "empty" }, "No results yet.");

// Pills to pick all games together (0, the default) or one game; History and Stats share them. pick() gets the game's type.
const ALL_GAMES = 0;
function gamePills(data, type, onPick) {
  const types = [...new Set(Object.values(data.days).map(d => d.type))].sort((a, b) => a - b);
  if (!types.includes(type)) type = ALL_GAMES;
  const pill = (t, label) => el("button", { class: `pill${t === type ? " on" : ""}`, "aria-pressed": String(t === type), onclick: () => onPick(t) }, label);
  return { type, pills: el("nav", { class: "pills", "aria-label": "Game" }, pill(ALL_GAMES, "All games"), types.map(t => pill(t, gameName(t)))) };
}

// Stats: points and daily wins over all games, or one game's standings, in the chosen range.
function renderStats(data, picked, onPickGame) {
  if (!Object.keys(data.days).length) return el("p", { class: "empty" }, "No results yet.");
  const { type, pills } = gamePills(data, picked, onPickGame);
  return el("div", {}, pills, type === ALL_GAMES ? pointsCards(data) : standingsCard(data, type));
}

// Stats → All games: everyone who played in the range, and the days they won.
function pointsCards(data) {
  const days = Object.values(rangeDays(data.days, range));
  const games = new Set(days.map(d => d.type)).size, dates = new Set(days.map(d => d.date)).size;
  const rows = leaderboard(rangeDays(data.days, range), LEADER_SORT, data.people);
  const card = el("section", { class: "card leader" },
    el("header", { class: "card-head" }, el("h2", {}, "Points"),
      el("span", { class: "count" }, `${countText(games, "game", "games")} · ${countText(dates, "day", "days")}`)),
    rangePicker(data, () => view.replaceWith(pointsCards(data))),
    rows.length ? sortableTable(data, "leaderboard", LEADER_COLS, LEADER_SORT, sort => leaderboard(rangeDays(data.days, range), sort, data.people), leaderCells)
      : noResults(data));
  const view = el("div", { class: "leader-view" }, card, dayWinsTableCard(data));
  return view;
}

// "1080?" while provisional, grey while paused.
const eloCell = s => el("td", { class: `pts${s.paused ? " paused" : ""}`, title: s.paused ? "Paused: away for more than three days" : s.provisional ? "Provisional: still moves twice as fast" : null },
  s.elo, s.provisional ? el("span", { class: "muted" }, "?") : null);
const freezeMeter = n => el("span", { class: "freezes", role: "img", "aria-label": `${n} of ${ELO_RULES.freezes} freezes` },
  Array.from({ length: ELO_RULES.freezes }, (_, i) => el("span", { class: i < n ? "on" : null }, "❄\uFE0E")));
const eloInfoButton = () =>
  el("button", { class: "info-btn", type: "button", title: "How Elo works", "aria-label": "How Elo works", "aria-haspopup": "dialog", onclick: showEloInfo }, el("span", { class: "info-dot" }, "i"));

// "How Elo works", behind the "i" on the Elo card and Today's leaderboard. The numbers come from the rules in common.js, so they can't drift apart.
function showEloInfo() {
  const R = ELO_RULES;
  const duel = (them, res) => el("td", {}, eloChange(Math.round(ELO_K * (res - eloExpect(ELO_START, them)))));
  const sign = (mark, text) => [el("dt", {}, mark), el("dd", {}, text)];
  const close = () => box.close();
  const box = el("dialog", { class: "card sheet", "aria-labelledby": "elo-info-title", onclose: () => box.remove(), onclick: ev => { if (ev.target === box) close(); } },
    el("header", { class: "sheet-head" }, el("h2", { id: "elo-info-title" }, "How Elo works"),
      el("button", { class: "sheet-close", type: "button", "aria-label": "Close", onclick: close }, "✕")),
    el("div", { class: "sheet-body", tabindex: "0" },
      el("p", {}, `Your rating shows how well you play compared to everyone else on this board. Everyone starts at ${ELO_START}.`),
      el("h3", {}, "Every game is a set of duels"),
      el("p", {}, "You play one duel against everyone else who played that game. Finish ahead of them and you win it; the same rank is a draw. Beating someone rated higher earns more, losing to them costs less:"),
      el("table", { class: "duels" },
        el("thead", {}, el("tr", {}, el("th", {}, `You have ${ELO_START}, they have`), el("th", {}, "You win"), el("th", {}, "You lose"))),
        el("tbody", {}, [ELO_START + 200, ELO_START, ELO_START - 200].map(e => el("tr", {}, el("td", {}, e), duel(e, 1), duel(e, 0))))),
      el("p", {}, `Your change for a game is the average of its duels, so it doesn't matter how many people played.`),
      el("h3", {}, "Skipping doesn't protect your rating"),
      el("ul", {},
        el("li", {}, el("b", {}, "Skipping one game: "), "if you usually play it (at least half of your recent days) and play others that day, it counts as last place."),
        el("li", {}, el("b", {}, "A day without any game: "), `uses one of your ${R.freezes} freezes and costs nothing. Without a freeze, every game you usually play counts as a third of a last place. You earn a freeze back every ${R.earn} days you play.`),
        el("li", {}, el("b", {}, "Holidays: "), `after ${R.maxAbsent} days away in a row your rating pauses until you're back.`)),
      el("p", {}, "Skipped games and days only count once LinkedIn's reset has passed. Until then, today's changes can still move."),
      el("h3", {}, "What the signs mean"),
      el("dl", { class: "signs" },
        sign([ELO_START + 80, el("span", { class: "muted" }, "?")], `Moves twice as fast: your first ${R.newDays} days, and ${R.backDays} days after a month away.`),
        sign(el("span", { class: "paused" }, ELO_START + 80), "Paused: away for a while."),
        sign(freezeMeter(R.freezes - 1), `Freezes left, here ${R.freezes - 1} of ${R.freezes}.`),
        sign(el("span", { class: "freeze-used" }, "❄\uFE0E"), "In History: didn't play that day and used a freeze."))));
  document.body.append(box);
  box.showModal();
}

// Elo → the ratings: from the whole history, whatever range Stats shows.
function eloCard(data) {
  if (!eloTable(data.days, null, data.people).length) return null;
  return el("section", { class: "card leader" },
    el("header", { class: "card-head" }, el("h2", {}, "Elo rating"),
      eloInfoButton(),
      el("span", { class: "count" }, "all time")),
    sortableTable(data, "elo", ELO_COLS, ELO_SORT, sort => eloTable(data.days, sort, data.people),
      s => [eloCell(s), el("td", {}, eloChange(s.change)), el("td", {}, eloChange(s.month)), el("td", {}, freezeMeter(s.freezes)), el("td", {}, s.skipped), el("td", {}, s.peak)]));
}

// Stats → Daily wins: how many finished days everyone won per category, in the same range.
function dayWinsTableCard(data) {
  const days = rangeDays(data.days, range), done = dayResults(days).filter(d => !d.running).length;
  const rows = dayWins(days, DAYWIN_SORT, data.people);
  return el("section", { class: "card leader" },
    el("header", { class: "card-head" }, el("h2", {}, "Daily wins"), el("span", { class: "count" }, countText(done, "finished day", "finished days"))),
    rows.length ? sortableTable(data, "daywins", DAYWIN_COLS, DAYWIN_SORT, sort => dayWins(days, sort, data.people),
      s => [el("td", { class: "pts" }, s.points), el("td", {}, s.wins), el("td", {}, s.avgRank)])
      : el("p", { class: "range-empty" }, range === "all" ? "No finished days yet." : `No finished days in ${rangeLabel(range, data.days)} yet.`));
}

// Stats → one game: its standings in the range.
function standingsCard(data, type) {
  const days = rangeDays(data.days, range);
  const card = el("section", { class: "card leader" },
    el("header", { class: "card-head" }, el("h2", {}, `${gameName(type)} standings`), el("span", { class: "count" }, countText(daysOf(days, type).length, "day", "days"))),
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
  const card = el("section", { class: "card daywins" }, el("header", { class: "card-head" }, el("h2", {}, `${gameName(type)} days`),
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

// History → All games: every day with its winner by points and everyone's Elo change. (Winners by wins and average rank
// are counted in Stats → Daily wins.)
let allDayWins = false;
function dayWinsCard(data) {
  const list = dayResults(data.days), shown = allDayWins ? list : list.slice(0, DAYS_SHOWN);
  const card = el("section", { class: "card daywins" }, el("header", { class: "card-head" }, el("h2", {}, "Days"),
      el("span", { class: "count" }, countText(list.length, "day", "days"))),
    el("ol", { class: "days" }, shown.map(d => dayWinItem(data, d))),
    shown.length < list.length ? el("button", { class: "more", onclick: () => { allDayWins = true; card.replaceWith(dayWinsCard(data)); } },
      `Show all ${list.length} days`) : null);
  return card;
}
const winNames = (data, ids) => ids.map(id => personName(data.people, id).split(" ")[0]).join(", ");
function dayWinItem(data, d) {
  return el("li", { class: "day" },
    el("div", { class: "day-head" }, el("strong", {}, fmtDay(d.date)), d.running ? el("span", { class: "live" }, "running") : null,
      el("span", { class: "count" }, countText(d.games, "game", "games"))),
    el("div", { class: "daywin-main" }, rankBadge(1),
      d.points.ids.length ? [el("span", { class: "name" }, winNames(data, d.points.ids)), el("span", { class: "score" }, `${d.points.value} pts`)]
        : el("span", { class: "muted" }, "No points yet")),
    eloLine(data, d.date));
}
// Everyone's Elo change on that day, best first; ❄ for a freeze used.
function eloLine(data, date) {
  const list = eloDay(data.days, date);
  return list.length ? el("div", { class: "podium elo-line" }, el("span", { class: "muted" }, "Elo"),
    list.map(s => el("span", { class: "pod" }, winNames(data, [s.id]), s.change == null ? el("span", { class: "freeze-used", title: "Didn't play: used a freeze" }, "❄\uFE0E") : eloChange(s.change)))) : null;
}

// History: the days themselves, all games together or one game with its top 3.
function renderHistory(data, picked, onPickGame) {
  if (!Object.keys(data.days).length) return el("p", { class: "empty" }, "No history yet.");
  const { type, pills } = gamePills(data, picked, onPickGame);
  return el("div", { class: "history" }, pills, type === ALL_GAMES ? dayWinsCard(data) : daysCard(data, type));
}
