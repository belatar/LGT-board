"use strict";

// Shared by the home checker (server/run.mjs) and the public board page.

// LinkedIn's gameTypeId → name. Unknown ids show as "Game n" until named here.
const GAMES = {
  1: "Pinpoint",
  2: "Crossclimb",
  3: "Queens",
  4: "Wend",
  5: "Tango",
  6: "Zip",
  7: "Mini Sudoku",
  8: "Patches",
  9: "Sumbreak"
};
const gameName = type => GAMES[type] || `Game ${type}`;

// LinkedIn's persisted queries. They can change; the checker takes overrides from .env (QUERY_GAMES, QUERY_BOARD,
// QUERY_END).
const QUERIES = {
  games: "voyagerIdentityDashGames.f854b81db0ddac8d34a258e73d6414c5",
  board: "voyagerIdentityDashGameConnectionsEntities.3ba704202db4679ab5a17add51058ae8",
  // The result screen after a game: your own results for all of today's games (time or guesses, solved or
  // failed). Only asked when LinkedIn's leaderboard doesn't list you yet (it lags behind, e.g. for Pinpoint).
  endPage: "voyagerIdentityDashGameEndPage.319a70534af9a99b7c328cf51ae2442a"
};

const MIN_INTERVAL = 15;
// LinkedIn's puzzles change at midnight Pacific time, so a puzzle's date is the Pacific date.
function puzzleDate(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(d);
}

// The next reset of LinkedIn's puzzles (midnight Pacific): { la: "PST" or "PDT", local: "09:00 MEZ" } in the
// viewer's own time zone, 24h. Worked out each time, so it follows both daylight saving switches.
function resetInfo(now = new Date()) {
  const [y, m, d] = puzzleDate(now).split("-").map(Number);
  const zone = (at, opts, locale = "en-US") => new Intl.DateTimeFormat(locale, Object.assign({ timeZone: "America/Los_Angeles" }, opts))
    .formatToParts(at).find(p => p.type === "timeZoneName").value;
  const offset = Number(zone(new Date(Date.UTC(y, m - 1, d + 1, 8)), { timeZoneName: "shortOffset" }).replace("GMT", "") || 0);
  const at = new Date(Date.UTC(y, m - 1, d + 1, -offset));
  const here = locale => new Intl.DateTimeFormat(locale, { timeZoneName: "short" }).formatToParts(at).find(p => p.type === "timeZoneName").value;
  let name = here("de-DE"); // MEZ / MESZ
  if (/^(GMT|UTC)/.test(name)) name = here("en-US"); // EST, PDT, … outside Europe
  const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  return { at, la: zone(at, { timeZoneName: "short" }), local: `${time} ${name}` };
}

// 8 → "0:08", 754 → "12:34"
function fmtTime(sec) {
  if (sec == null) return "";
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// A row's score as text: time if LinkedIn reports one, otherwise the number of guesses.
function fmtScore(row) {
  if (row.time != null) return fmtTime(row.time);
  if (row.guesses != null) return `${row.guesses} ${row.guesses === 1 ? "guess" : "guesses"}`;
  return "";
}

// "2026-11-08" → "8. November 2026" (board)
function fmtDateDe(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// "2026-11-04" → "Wed 4 Nov"
function fmtDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

function fmtClock(ts) {
  return ts ? new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "never";
}

const personName = (people, id) => {
  const p = people[id];
  return p ? [p.first, p.last].filter(Boolean).join(" ") || "Unknown" : "Unknown";
};

// The day entries of one game, newest first.
function daysOf(days, type) {
  return Object.values(days).filter(d => d.type === type).sort((a, b) => b.puzzle - a.puzzle);
}

// Today's entry per game: the newest puzzle of each game type.
function latestDays(days) {
  const out = {};
  for (const d of Object.values(days)) if (!out[d.type] || d.puzzle > out[d.type].puzzle) out[d.type] = d;
  return Object.values(out).sort((a, b) => a.type - b.type);
}

// Ranges for Standings and the Leaderboard: the calendar month and year of the newest results (LinkedIn's
// puzzle date, not the viewer's clock), or everything. The full history stays stored either way.
const RANGES = ["month", "year", "all"];
const DEFAULT_RANGE = "month";
const newestDate = days => Object.values(days).reduce((m, d) => d.date > m ? d.date : m, "");
function rangeDays(days, range) {
  const len = range === "month" ? 7 : range === "year" ? 4 : 0;
  const newest = newestDate(days);
  if (!len || !newest) return days;
  const out = {};
  for (const [k, d] of Object.entries(days)) if (d.date.slice(0, len) === newest.slice(0, len)) out[k] = d;
  return out;
}
// "December", "2026", "All time".
function rangeLabel(range, days) {
  const newest = newestDate(days) || puzzleDate();
  if (range === "year") return newest.slice(0, 4);
  if (range !== "month") return "All time";
  const [y, m] = newest.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
}

// Whether a row is a finished game: ranked by LinkedIn, or (not ranked yet) solved or failed.
const hasPlayed = r => r.rank != null || r.state === "solved" || r.state === "failed";

// History columns: key, header, natural direction (1 = ascending first). Missing values always go last.
// fold: the column starts collapsed on phones held upright (render.js), so the table fits; short: its label on phones.
const STANDING_COLS = [
  { key: "name", label: "Player", dir: 1 }, { key: "played", label: "Played", dir: -1, fold: true },
  { key: "wins", label: "Wins", dir: -1, fold: true }, { key: "avgRank", label: "Avg rank", short: "Ø rank", dir: 1 },
  { key: "best", label: "Best", dir: 1, fold: true }, { key: "avg", label: "Average", short: "Ø time", dir: 1 },
  { key: "points", label: "Points", short: "Pts", dir: -1, title: "Every day: 1 point for every player you finished ahead of (a better rank, "
    + "or they failed), plus 1 point for a flawless game. Added up over all days of this game." },
  { key: "perDay", label: "Pts/day", short: "Ø/day", dir: -1, title: "Average points per day played (points ÷ days played)." }
];
const DEFAULT_SORT = { key: "avgRank", dir: 1 };

// Leaderboard columns (all games together); the points column explains itself on hover.
const LEADER_COLS = [
  { key: "name", label: "Player", dir: 1 }, { key: "played", label: "Played", dir: -1 },
  { key: "wins", label: "Wins", dir: -1 }, { key: "avgRank", label: "Avg rank", short: "Ø rank", dir: 1 },
  { key: "points", label: "Points", short: "Pts", dir: -1, title: "Each game, every day: 1 point for every player you finished ahead of "
    + "(a better rank, or they failed), plus 1 point for a flawless game. Added up over all games ever played." },
  { key: "perDay", label: "Pts/day", short: "Ø/day", dir: -1, title: "Average points per day played: points ÷ days with at least one game played." }
];
const LEADER_SORT = { key: "points", dir: -1 };

// Today's leaderboard (top of Today): today's puzzle of every game together.
const DAILY_COLS = LEADER_COLS.filter(c => c.key !== "perDay").map(c => c.key !== "points" ? c : Object.assign({}, c, { title: "Each of today's games: 1 point for "
  + "every player you finished ahead of (a better rank, or they failed), plus 1 point for a flawless game. Added up over today's games." }));
const DAILY_SORT = { key: "points", dir: -1 };

function sortStandings(list, sort, people) {
  sort = sort || DEFAULT_SORT;
  const val = s => sort.key === "name" ? personName(people || {}, s.id).toLowerCase() : s[sort.key];
  const cmp = (a, b) => {
    const va = val(a), vb = val(b);
    if ((va == null) !== (vb == null)) return va == null ? 1 : -1;
    if (va == null || va === vb) return 0;
    return (va < vb ? -1 : 1) * sort.dir;
  };
  // Ties: the default order (avg rank, then wins, then played).
  const avg = (a, b) => (a.avgRank == null) - (b.avgRank == null) || (a.avgRank || 0) - (b.avgRank || 0);
  return list.sort((a, b) => cmp(a, b) || avg(a, b) || b.wins - a.wins || b.played - a.played);
}

// Points of one day's game per player: 1 for every player left behind (a worse rank, or failed; without a rank of
// your own, only those who failed), +1 for a flawless game. Nothing for a failed game.
function dayPoints(day) {
  const played = day.rows.filter(hasPlayed), out = {};
  for (const r of played) {
    if (r.state === "failed") { out[r.id] = 0; continue; }
    out[r.id] = played.filter(o => o.id !== r.id && (o.state === "failed" || (r.rank != null && o.rank != null && o.rank > r.rank))).length
      + (r.flawless ? 1 : 0);
  }
  return out;
}

// Per-person totals over the given days: played, wins (rank 1), average rank, points, points per day played, best and average score
// (time, or guesses in games scored by guesses such as Pinpoint).
function totals(dayList) {
  const by = {};
  for (const d of dayList) {
    const points = dayPoints(d);
    for (const r of d.rows) {
      if (!hasPlayed(r)) continue;
      const s = by[r.id] || (by[r.id] = { id: r.id, played: 0, wins: 0, rankSum: 0, ranked: 0, points: 0, scores: [], dates: new Set() });
      s.played++;
      s.dates.add(d.date);
      s.points += points[r.id];
      if (r.rank != null) { s.rankSum += r.rank; s.ranked++; }
      if (r.rank === 1) s.wins++;
      const score = r.time != null ? r.time : r.guesses;
      if (score != null && r.state !== "failed") s.scores.push(score);
    }
  }
  return Object.values(by).map(s => ({
    id: s.id, played: s.played, wins: s.wins, points: s.points,
    days: s.dates.size, perDay: s.points / s.dates.size, // average points per day played (in one game: per game)
    avgRank: s.ranked ? s.rankSum / s.ranked : null,
    best: s.scores.length ? Math.min(...s.scores) : null,
    avg: s.scores.length ? s.scores.reduce((a, b) => a + b, 0) / s.scores.length : null
  }));
}

// History of one game.
function standings(days, type, sort, people) {
  return sortStandings(totals(daysOf(days, type)), sort, people);
}

// Everyone who ever played any game.
function leaderboard(days, sort, people) {
  return sortStandings(totals(Object.values(days)), sort || LEADER_SORT, people);
}

// Everyone who played one of today's games (the newest puzzle of each game).
function daily(days, sort, people) {
  return sortStandings(totals(latestDays(days)), sort || DAILY_SORT, people);
}

// Day wins: for every date (all games of that day together), who won it by points, by wins (rank 1) and by average
// rank. Ties: everyone with the best value wins. Average rank only counts players who played at least half of that
// day's games; a category with nothing in it (no points, no rank 1) has no winner. A day is `running` until LinkedIn's
// reset (its date is today's puzzle date or later): shown, but not counted in dayWins.
const DAY_CATEGORIES = [
  { key: "points", best: s => s.points > 0 ? s.points : null, higher: true },
  { key: "wins", best: s => s.wins > 0 ? s.wins : null, higher: true },
  { key: "avgRank", higher: false }
];
function dayResults(days, today = puzzleDate()) {
  const byDate = {};
  for (const d of Object.values(days)) (byDate[d.date] = byDate[d.date] || []).push(d);
  return Object.keys(byDate).sort().reverse().map(date => {
    const list = byDate[date], games = list.filter(d => d.rows.some(hasPlayed)).length, all = totals(list);
    const out = { date, games, running: date >= today };
    for (const c of DAY_CATEGORIES) {
      const vals = all.map(s => ({ id: s.id, v: c.key === "avgRank" ? (s.played * 2 >= games ? s.avgRank : null) : c.best(s) }))
        .filter(x => x.v != null);
      const value = vals.length ? vals.reduce((m, x) => (c.higher ? x.v > m : x.v < m) ? x.v : m, vals[0].v) : null;
      out[c.key] = { ids: vals.filter(x => Math.abs(x.v - value) < 1e-9).map(x => x.id).sort(), value };
    }
    return out;
  });
}

// Days won per category over finished days, for everyone who won at least one. Sorted by the chosen category
// (points first by default), then the other categories, then name.
const DAYWIN_COLS = [
  { key: "name", label: "Player", dir: 1 },
  { key: "points", label: "Points", short: "Pts", dir: -1, title: "Days won with the most points (all of that day's games together)." },
  { key: "wins", label: "Wins", dir: -1, title: "Days won with the most first places." },
  { key: "avgRank", label: "Avg rank", short: "Ø rank", dir: -1, title: "Days won with the best average rank (only players who played at least half of that day's games)." }
];
const DAYWIN_SORT = { key: "points", dir: -1 };
function dayWins(days, sort, people, today = puzzleDate()) {
  sort = sort || DAYWIN_SORT;
  const by = {};
  for (const d of dayResults(days, today)) {
    if (d.running) continue;
    for (const c of DAY_CATEGORIES) for (const id of d[c.key].ids) (by[id] = by[id] || { id, points: 0, wins: 0, avgRank: 0 })[c.key]++;
  }
  const name = s => personName(people || {}, s.id).toLowerCase();
  const val = s => sort.key === "name" ? name(s) : s[sort.key];
  return Object.values(by).sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir
    || b.points - a.points || b.wins - a.wins || b.avgRank - a.avgRank || (name(a) < name(b) ? -1 : name(a) > name(b) ? 1 : 0));
}

// Whether a game is scored by guesses (Pinpoint) instead of time.
const byGuesses = (days, type) => daysOf(days, type).some(d => d.rows.some(r => r.time == null && r.guesses != null));

// The board's background: the holiday scene from 1 December to 6 January (the viewer's local date), the mansion
// the rest of the year. Returns the published script that draws it (both define startLab).
const holidaySeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
const sceneScript = (d = new Date()) => holidaySeason(d) ? "holiday.js" : "lab.js";
