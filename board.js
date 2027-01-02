"use strict";

// The public board: fetches the encrypted results, decrypts them in the browser with the passphrase and shows
// them (Today, History, Elo, Stats). Checks for new results every few minutes.

const $ = id => document.getElementById(id);
const DATA_URL = "board.json.enc";
const PASS_KEY = "lgt-board-pass";
const REFRESH_MS = 5 * 60e3;

let passphrase = null;
let data = null;
let lastCt = null;
let lastDay = null;

const store = {
  get() { try { return localStorage.getItem(PASS_KEY); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem(PASS_KEY, v); } catch (e) { /* private window */ } },
  clear() { try { localStorage.removeItem(PASS_KEY); } catch (e) { /* ignore */ } }
};

// "no-cache": the browser asks GitHub Pages whether the file changed (ETag) and only downloads it when it did.
async function fetchFile() {
  const r = await fetch(DATA_URL, { cache: "no-cache" });
  if (r.status === 404) throw new Error("Nothing published yet.");
  if (!r.ok) throw new Error(`Couldn't load the results (HTTP ${r.status}).`);
  return r.json();
}

function route() {
  const [view, arg] = location.hash.slice(1).split("/");
  if (view === "leaderboard") return { view: "elo", type: null }; // the tab's name before 0.14.0
  return { view: ["history", "elo", "stats"].includes(view) ? view : "today", type: arg ? Number(arg) : null };
}

function render() {
  if (!data) return;
  const { view, type } = route();
  for (const v of ["today", "history", "elo", "stats"]) $(`tab-${v}`).classList.toggle("on", view === v);
  // On phones the word "Updated" gives way to a circular-arrow icon (CSS), so the time always fits next to the tabs.
  $("status").replaceChildren(el("span", { class: "upd-label" }, "Updated "), fmtClock(data.generatedAt));
  $("status").title = `Updated ${fmtClock(data.generatedAt)}`;
  const r = resetInfo();
  const time = r.local.replace(" ", " Uhr ");
  const resetText = () => ["Reset für die ",
    el("a", { href: "https://www.linkedin.com/games", target: "_blank", rel: "noreferrer" }, "LinkedIn Games"),
    ` ist 00:00 Uhr ${r.la}, das entspricht aktuell ${time}.`];
  $("reset").replaceChildren(...resetText());
  // Phones: the reset and language notes go into the info bubble behind the "i" in the title row.
  $("info-reset").replaceChildren(...resetText());
  $("info-lang").textContent = $("lang-note").textContent;
  $("reset").hidden = $("note").hidden = $("about").hidden = $("info").hidden = false;
  lastDay = puzzleDate();
  // Today's date of the shown results, so yesterday's results stay recognisable after LinkedIn's reset
  // (until the next upload); "8. November 2026".
  const shown = view === "today" ? latestDays(data.days || {}).map(x => x.date).sort().pop() : null;
  $("date").textContent = shown ? `${fmtDateDe(shown)} ` : "";
  // Phones show it in the title row instead, shortened ("30.11.2026") where the long form doesn't fit.
  $("title-date").replaceChildren(...(shown ? [el("span", { class: "long" }, `(${fmtDateDe(shown)})`),
    el("span", { class: "short" }, `(${shown.split("-").reverse().join(".")})`)] : []));
  // No "me" on the board: friends read it, so nobody's row is marked and the days show no "You" result.
  const d = { days: data.days || {}, people: data.people || {}, me: null, noPhotos: true };
  $("view").replaceChildren(view === "history" ? renderHistory(d, type, t => { location.hash = `history/${t}`; })
    : view === "elo" ? renderElo(d)
    : view === "stats" ? renderStats(d, type, t => { location.hash = `stats/${t}`; })
    : renderToday(d, t => { location.hash = `history/${t}`; }));
}

function showLocked(message) {
  data = null;
  $("tabs").hidden = true;
  $("lock").hidden = true;
  $("view").replaceChildren();
  $("status").textContent = "";
  $("reset").hidden = $("note").hidden = $("about").hidden = $("info").hidden = true;
  $("title-date").replaceChildren();
  $("unlock").hidden = false;
  $("unlock-error").hidden = !message;
  $("unlock-error").textContent = message || "";
  $("pass").focus();
}

// Loads the file and decrypts it if it changed. A wrong passphrase goes back to the lock screen.
async function refresh() {
  if (!passphrase) return;
  try {
    const file = await fetchFile();
    $("error").hidden = true;
    if (data && file.ct === lastCt) {
      if (puzzleDate() !== lastDay) render(); // LinkedIn's reset: the reset time and Today move on.
      return;
    }
    try {
      data = await decryptJson(file, passphrase);
    } catch (e) {
      passphrase = null;
      store.clear();
      showLocked("That passphrase doesn't open these results.");
      return;
    }
    lastCt = file.ct;
    $("unlock").hidden = true;
    $("tabs").hidden = false;
    $("lock").hidden = false;
    render();
  } catch (e) {
    $("error").hidden = false;
    $("error").textContent = data ? `${e.message} Showing the results from ${fmtClock(data.generatedAt)}.` : e.message;
  }
}

$("unlock").addEventListener("submit", async ev => {
  ev.preventDefault();
  passphrase = $("pass").value;
  $("unlock-btn").disabled = true;
  $("unlock-btn").textContent = "Unlocking…";
  try {
    await refresh();
    if (passphrase && $("remember").checked) store.set(passphrase);
  } finally {
    $("unlock-btn").disabled = false;
    $("unlock-btn").textContent = "Unlock";
    $("pass").value = "";
  }
});

$("lock").addEventListener("click", () => {
  passphrase = null;
  lastCt = null;
  store.clear();
  showLocked();
});

// The info bubble: opens on hover (CSS) and on tap; a tap anywhere else or Escape closes it.
const setInfo = open => { $("info").classList.toggle("open", open); $("info-btn").setAttribute("aria-expanded", String(open)); };
$("info-btn").addEventListener("click", ev => { ev.stopPropagation(); setInfo(!$("info").classList.contains("open")); });
document.addEventListener("click", ev => { if (!$("info").contains(ev.target)) setInfo(false); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape") setInfo(false); });

addEventListener("hashchange", render);
// Only while the page is visible; coming back to it checks at once.
setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

// The background of the day: only its scripts are loaded, in order; the last one defines startLab.
const scenes = sceneScripts();
scenes.forEach((src, i) => {
  const script = document.createElement("script");
  script.src = src;
  script.async = false;
  if (i === scenes.length - 1) script.onload = () => startLab($("lab"), $("crew"));
  document.body.append(script);
});
// A tab left open gets the next scene at midnight (only if the passphrase is remembered, so nobody has to unlock again).
setInterval(() => { if (!document.hidden && store.get() && sceneScripts().join() !== scenes.join()) location.reload(); }, 60e3);

passphrase = store.get();
if (passphrase) refresh(); else showLocked();
