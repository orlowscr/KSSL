/**
 * KSSL lineup submissions.
 * Receives lineups from the League Hub website and adds them to the
 * "Lineups" tab of the KSSL Season 4 Master Sheet.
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

function doGet() {
  return reply({ ok: true, message: 'KSSL lineup endpoint is running.' });
}

// Stop text that starts with = + - @ from being read as a formula.
function clean(v) {
  const s = String(v == null ? '' : v).slice(0, 80);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
