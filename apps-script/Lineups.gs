/**
 * KSSL lineup submissions + Daily Draft leaderboard.
 * Receives lineups from the League Hub website and adds them to the
 * "Lineups" tab of the KSSL Season 4 Master Sheet. Also stores Daily Draft
 * results in a "Daily Draft" tab (created automatically).
 *
 * Updating an existing deployment: paste this file into Code.gs, save, then
 * Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy.
 * That keeps the same /exec URL, so index.html and daily.html need no change.
 *
 * Setup (one time):
 *  1. Open the master sheet > Extensions > Apps Script.
 *  2. Replace the contents of Code.gs with this file and save.
 *  3. Optional: give each team a PIN in TEAM_PINS below. Leave a team out
 *     (or leave the object empty) to accept lineups for it without a PIN.
 *     Team names must match the Setup tab exactly.
 *  4. Deploy > New deployment > type "Web app".
 *     Execute as: Me. Who has access: Anyone. Deploy and authorize.
 *  5. Copy the web app URL (ends in /exec) and send it to whoever maintains
 *     the site, or paste it into LINEUP_ENDPOINT in index.html.
 *
 * PINs live only in this script, not in the sheet, so people who can view
 * the sheet cannot see them.
 */
const SHEET_ID = '1tJvRc-p20Pv9I-n5BDxyaeKBmYZR_iqJLs-0D4bZiUU';
const TAB = 'Lineups';
const TEAM_PINS = {
  // 'Team 1': '1234',
};
const POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.kind === 'daily') return saveDaily(d);
    const team = String(d.team || '').trim();
    const week = String(d.week || '').trim();
    if (!team || !week) return reply({ ok: false, error: 'Pick a team and a week.' });

    const pin = TEAM_PINS[team];
    if (pin && String(d.pin || '').trim() !== String(pin)) {
      return reply({ ok: false, error: 'That PIN does not match ' + team + '.' });
    }

    const order = Array.isArray(d.order) ? d.order : [];
    if (order.length !== 9) return reply({ ok: false, error: 'A lineup needs exactly 9 batters.' });
    const used = order.map(function (o) { return String(o.pos || ''); });
    const missing = POSITIONS.filter(function (p) { return used.indexOf(p) < 0; });
    if (missing.length) return reply({ ok: false, error: 'Fill every position once. Missing: ' + missing.join(', ') });

    const row = [new Date(), week, clean(team), clean(d.by || '')]
      .concat(order.map(function (o) { return clean(o.name) + ' (' + o.pos + ')'; }))
      .concat([(Array.isArray(d.bench) ? d.bench : []).map(clean).join(', ')]);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB).appendRow(row);
    } finally {
      lock.releaseLock();
    }
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: 'Could not save the lineup: ' + err });
  }
}

function doGet(e) {
  const day = e && e.parameter && e.parameter.daily;
  if (day) return reply(readDaily(day));
  return reply({ ok: true, message: 'KSSL lineup endpoint is running.' });
}

/* ------------------------------------------------------------------
 * Daily Draft leaderboard (daily.html)
 * Results go to the "Daily Draft" tab, which is created on first use.
 * One entry per manager name per day; later tries are ignored.
 * ------------------------------------------------------------------ */
const DAILY_TAB = 'Daily Draft';
const DAILY_HEAD = ['Submitted', 'Date', 'Manager', 'Team', 'Pick', 'Captain', 'W', 'L', 'RD', 'Place', 'Finish', 'Finish rank', 'Lineup'];

function dailySheet() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(DAILY_TAB);
  if (!sh) {
    sh = ss.insertSheet(DAILY_TAB);
    sh.appendRow(DAILY_HEAD);
    sh.setFrozenRows(1);
  }
  return sh;
}

function validDay(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }

function saveDaily(d) {
  const day = String(d.date || '');
  const manager = String(d.manager || '').trim().slice(0, 24);
  if (!validDay(day)) return reply({ ok: false, error: 'Bad date.' });
  if (!manager) return reply({ ok: false, error: 'Enter your name to join the leaderboard.' });
  // Only accept results for today or yesterday (allows for time zones).
  const p = day.split('-');
  const ok = Math.abs(Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.now()) < 2 * 864e5;
  if (!ok) return reply({ ok: false, error: 'That draft day is closed.' });

  const num = function (v, lo, hi) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
  const w = num(d.w, 0, 14), l = num(d.l, 0, 14);
  if (w + l !== 14) return reply({ ok: false, error: 'Bad record.' });
  const rank = num(d.rank, 1, 4);
  const finish = ['Missed playoffs', 'Semifinalist', 'Runner-up', 'Champion'][rank - 1];

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = dailySheet();
    const rows = sh.getLastRow() > 1 ? sh.getRange(2, 2, sh.getLastRow() - 1, 2).getDisplayValues() : [];
    const key = manager.toLowerCase();
    if (rows.some(function (r) { return r[0] === day && String(r[1]).toLowerCase() === key; })) {
      return reply({ ok: true, duplicate: true });
    }
    const row = [new Date(), day, clean(manager), clean(String(d.team || '').slice(0, 28)), num(d.pick, 1, 8),
      clean(d.captain), w, l, num(d.rd, -999, 999), num(d.place, 1, 8), finish, rank,
      clean(String(d.lineup || '').slice(0, 300))];
    // Keep the date as plain text so the sheet doesn't reformat it.
    sh.appendRow(row);
    sh.getRange(sh.getLastRow(), 2).setNumberFormat('@').setValue(day);
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true });
}

function readDaily(day) {
  if (!validDay(day)) return { ok: false, error: 'Bad date.' };
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(DAILY_TAB);
  if (!sh || sh.getLastRow() < 2) return { ok: true, entries: [] };
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, DAILY_HEAD.length).getDisplayValues();
  const entries = rows.filter(function (r) { return r[1] === day; }).map(function (r) {
    return { manager: r[2], team: r[3], pick: +r[4], captain: r[5], w: +r[6], l: +r[7], rd: +r[8],
             place: +r[9], finish: r[10], rank: +r[11], lineup: r[12], at: r[0] };
  });
  return { ok: true, entries: entries };
}

// Stop text that starts with = + - @ from being read as a formula.
function clean(v) {
  const s = String(v == null ? '' : v).slice(0, 80);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
