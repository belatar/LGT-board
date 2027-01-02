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
const DAILY_COLS = [
  { key: "name", label: "Player", dir: 1 }, { key: "played", label: "Played", dir: -1 },
  { key: "points", label: "Points", short: "Pts", dir: -1, title: "Each of today's games: 1 point for every player you finished ahead of "
    + "(a better rank, or they failed), plus 1 point for a flawless game. Added up over today's games." },
  { key: "change", label: "Today", dir: -1, title: "Change of the Elo rating today, all games together; final after LinkedIn's reset." },
  { key: "elo", label: "Elo", dir: -1, title: "Elo rating, today included." }
];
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
  return list.sort((a, b) => cmp(a, b) || avg(a, b) || (b.wins || 0) - (a.wins || 0) || (b.played || 0) - (a.played || 0));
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
  const { players, byDate, newest } = eloHistory(days), changes = byDate[newest] || {};
  const list = totals(latestDays(days)).map(s => Object.assign(s, { change: s.id in changes ? changes[s.id] : null,
    elo: players[s.id] ? players[s.id].elo : null, provisional: !!players[s.id] && players[s.id].provisional }));
  return sortStandings(list, sort || DAILY_SORT, people);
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

// Elo: every game of every day is a round of duels, each player against everyone else who played it. Finishing ahead
// (a better rank, or the other one failed) is a win, the same rank or both failed a draw; a pair LinkedIn doesn't rank
// yet is left out. The duels are averaged over the opponents, so one game moves a rating by less than ELO_K however
// many people played. All games of a date count from the ratings at its start, so their order doesn't matter. Nothing is
// stored: the ratings are worked out from the whole history, whatever range is picked.
//
// Skipping must not pay (the numbers below come from simulated seasons with cheaters and honest irregular players).
// Only finished dates count, and only players LinkedIn lists that day:
// - A day with some games but not a usual one (played on at least `usual` of the last `habit` days they played): that
//   game counts as last place. A stricter `usual` lets people skip themselves out of the habit and then skip for free.
// - A day without any game: uses up a freeze, or without one counts as last place in the usual games, at `dayWeight`.
//   After `maxAbsent` such days in a row the rating pauses.
// - Provisional (faster, shown with "?"): the first `newDays` days played, and `backDays` after `away` days without a game.
const ELO_START = 1000;
const ELO_K = 16; // a simulated season: still ranks by skill, without wild swings from day to day
const ELO_RULES = { freezes: 3, earn: 14, maxAbsent: 3, usual: 0.5, habit: 14, minHabit: 5, dayWeight: 1 / 3, newDays: 5, away: 30, backDays: 3, fast: 2 };
const eloOf = (ratings, id) => ratings[id] == null ? ELO_START : ratings[id];
const eloExpect = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));

// Rating change per player for one day's game, given the ratings before that day. k(id): the player's K.
function eloDeltas(day, ratings, k = () => ELO_K) {
  const played = day.rows.filter(hasPlayed), out = {};
  const result = (a, b) => {
    if (a.state === "failed" || b.state === "failed") return a.state === b.state ? 0.5 : a.state === "failed" ? 0 : 1;
    if (a.rank == null || b.rank == null) return null;
    return a.rank === b.rank ? 0.5 : a.rank < b.rank ? 1 : 0;
  };
  for (const a of played) for (const b of played) {
    const res = a.id === b.id ? null : result(a, b);
    if (res == null) continue;
    out[a.id] = (out[a.id] || 0) + k(a.id) / (played.length - 1) * (res - eloExpect(eloOf(ratings, a.id), eloOf(ratings, b.id)));
  }
  return out;
}

// A skipped game as last place: a loss against everyone who finished it, a draw with those who failed. They win those duels.
function eloSkip(id, day, ratings, k = () => ELO_K, weight = 1) {
  const played = day.rows.filter(hasPlayed), out = { [id]: 0 };
  for (const o of played) {
    const v = weight / played.length * (eloExpect(eloOf(ratings, id), eloOf(ratings, o.id)) - (o.state === "failed" ? 0.5 : 0));
    out[id] -= k(id) * v;
    out[o.id] = k(o.id) * v;
  }
  return out;
}

// { players: { id: { id, elo, peak, games, freezes, skipped, provisional, paused } }, byDate: { date: { id: change } },
// frozen: { date: [ids that used a freeze] }, newest }. Ratings and changes are whole numbers that add up (a change is the
// difference of the rounded ratings). Kept per `days` object and day, as tables redraw often.
const eloCache = new WeakMap();
function eloHistory(days, today = puzzleDate()) {
  const cached = eloCache.get(days);
  if (cached && cached.today === today) return cached.out;
  const R = ELO_RULES, dates = {}, ratings = {}, players = {}, byDate = {}, frozen = {};
  const own = {};     // per player: { days, absent, fast, habit: { type: [1|0, …] } }
  const typical = {}; // per game: how many played it on the last days
  for (const d of Object.values(days)) (dates[d.date] = dates[d.date] || []).push(d);
  for (const date of Object.keys(dates).sort()) {
    const sum = {}, changes = byDate[date] = {};
    const add = deltas => { for (const [id, v] of Object.entries(deltas)) sum[id] = (sum[id] || 0) + v; };
    const games = dates[date].sort((a, b) => a.type - b.type || a.puzzle - b.puzzle)
      .map(d => ({ d, ids: new Set(d.rows.filter(hasPlayed).map(r => r.id)) })).filter(g => g.ids.size > 1);
    const playedToday = new Set(games.flatMap(g => [...g.ids]));
    for (const id of playedToday) {
      players[id] = players[id] || { id, elo: ELO_START, peak: ELO_START, games: 0, freezes: R.freezes, skipped: 0 };
      const o = own[id] = own[id] || { days: 0, absent: 0, fast: R.newDays, habit: {} };
      if (o.absent >= R.away) o.fast = Math.max(o.fast, R.backDays);
    }
    const k = id => ELO_K * (own[id] && own[id].fast > 0 ? R.fast : 1);
    for (const g of games) {
      const deltas = eloDeltas(g.d, ratings, k);
      for (const id of Object.keys(deltas)) players[id].games++;
      add(deltas);
    }
    if (date >= today) for (const id of playedToday) own[id].absent = 0; // back today: no longer paused
    if (date < today) {
      // LinkedIn sometimes never fills a leaderboard: with less than half the usual players, nobody is held to have skipped it.
      const full = games.filter(g => { const t = typical[g.d.type]; return !t || g.ids.size * 2 >= t.reduce((a, b) => a + b, 0) / t.length; });
      const usual = (o, g) => { const h = o.habit[g.d.type] || []; return h.length >= R.minHabit && h.reduce((a, b) => a + b, 0) / h.length >= R.usual; };
      const listed = new Set(games.length ? dates[date].flatMap(d => d.rows.map(r => r.id)) : []);
      for (const id of listed) {
        const p = players[id], o = own[id];
        if (!p) continue;
        const missed = full.filter(g => !g.ids.has(id) && usual(o, g));
        if (playedToday.has(id)) {
          for (const g of missed) { p.skipped++; add(eloSkip(id, g.d, ratings, k)); }
          for (const g of full) o.habit[g.d.type] = (o.habit[g.d.type] || []).concat(g.ids.has(id) ? 1 : 0).slice(-R.habit);
          o.absent = 0;
          o.fast--;
          if (++o.days % R.earn === 0) p.freezes = Math.min(R.freezes, p.freezes + 1);
        } else if (++o.absent <= R.maxAbsent) {
          if (p.freezes > 0) { p.freezes--; (frozen[date] = frozen[date] || []).push(id); }
          else for (const g of missed) add(eloSkip(id, g.d, ratings, k, R.dayWeight));
        }
      }
      for (const g of full) typical[g.d.type] = (typical[g.d.type] || []).concat(g.ids.size).slice(-R.habit);
    }
    for (const id of Object.keys(sum)) {
      const p = players[id], before = p.elo;
      ratings[id] = eloOf(ratings, id) + sum[id];
      p.elo = Math.round(ratings[id]);
      p.peak = Math.max(p.peak, p.elo);
      changes[id] = p.elo - before;
    }
  }
  for (const [id, p] of Object.entries(players)) {
    if (!p.games) { delete players[id]; continue; }
    p.provisional = own[id].fast > 0;
    p.paused = own[id].absent > R.maxAbsent;
  }
  const out = { players, byDate, frozen, newest: newestDate(days) };
  eloCache.set(days, { today, out });
  return out;
}

// One date's changes, best first, then who used a freeze: [{ id, change }] (change null: a freeze).
function eloDay(days, date, today) {
  const h = eloHistory(days, today);
  return Object.entries(h.byDate[date] || {}).map(([id, change]) => ({ id, change })).sort((a, b) => b.change - a.change || (a.id < b.id ? -1 : 1))
    .concat((h.frozen[date] || []).map(id => ({ id, change: null })));
}

const ELO_COLS = [
  { key: "name", label: "Player", dir: 1 },
  { key: "elo", label: "Elo", dir: -1, title: `Everyone starts at ${ELO_START}. In every game you play a duel against everyone else who played it: `
    + "finishing ahead is a win, and beating someone rated higher is worth more. Worked out from all results so far." },
  { key: "change", label: "Today", dir: -1, title: "Change on the newest day; final after LinkedIn's reset." },
  { key: "month", label: "Month", dir: -1, title: "Change in the month of the newest results." },
  { key: "freezes", label: "Freezes", short: "❄\uFE0E", dir: -1, title: "Freezes left: each covers one day without any game." },
  { key: "skipped", label: "Skipped", short: "Skips", dir: 1, fold: true, title: "Usual games skipped on days they played others; each counted as last place." },
  { key: "peak", label: "Peak", dir: -1, fold: true, title: "Highest rating at the end of a day." }
];
const ELO_SORT = { key: "elo", dir: -1 };
function eloTable(days, sort, people, today) {
  const { players, byDate, newest } = eloHistory(days, today), changes = byDate[newest] || {};
  const month = {}; // null for someone without a change this month
  for (const [date, c] of Object.entries(byDate)) if (date.slice(0, 7) === newest.slice(0, 7)) for (const [id, v] of Object.entries(c)) month[id] = (month[id] || 0) + v;
  const list = Object.values(players).map(p => Object.assign({ change: p.id in changes ? changes[p.id] : null, month: p.id in month ? month[p.id] : null }, p));
  return sortStandings(list.sort((a, b) => b.elo - a.elo), sort || ELO_SORT, people);
}

// Whether a game is scored by guesses (Pinpoint) instead of time.
const byGuesses = (days, type) => daysOf(days, type).some(d => d.rows.some(r => r.time == null && r.guesses != null));

// The board's background: the holiday scene from 1 December to 6 January (the viewer's local date), the mansion
// the rest of the year. On 31 December and 1 January there's a party on the holiday scene (newYear: the year it
// welcomes, 0 on other days). sceneScripts: the published scripts to load, in order; the last one defines startLab.
const holidaySeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
function newYear(d = new Date()) {
  if (d.getMonth() === 11 && d.getDate() === 31) return d.getFullYear() + 1;
  return d.getMonth() === 0 && d.getDate() === 1 ? d.getFullYear() : 0;
}
const sceneScripts = (d = new Date()) => !holidaySeason(d) ? ["lab.js"] : newYear(d) ? ["newyear.js", "holiday.js"] : ["holiday.js"];
