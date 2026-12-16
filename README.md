# KSSL League Hub

The managers' website for the KSSL Mario Super Sluggers fantasy league: team rosters, waivers (every character not on a team, with chemistry) and standings with results and tiebreaker rules.

The page reads the league's Google Sheet directly every minute, so whatever the commissioner enters in the sheet shows up here without republishing. The sheet must be shared as "Anyone with the link: Viewer" for this to work. If the sheet can't be reached, the page shows a built-in snapshot.

Everything is in `index.html`; GitHub Pages serves it from the `main` branch.

## Daily Draft (`daily.html`)

A once-a-day mini game: an 8-team snake draft against 7 CPU managers using the league's character pool, Super Sluggers ratings and the sheet's chemistry, then a lineup card, a simulated 14-game season and a 4-team tournament. Everyone gets the same draft slot on a given day.

Results post to a daily leaderboard through the same Apps Script web app as lineups (`apps-script/Lineups.gs`), which writes them to a "Daily Draft" tab it creates in the master sheet. The Lineup column holds a short `code:` string (pool number + position per hitter) that `daily.html` decodes when you open a leaderboard entry. After changing the script, redeploy it as a new version of the existing deployment so the URL stays the same.

Add `?dev=1` to the address to replay with a fresh random draft (dev runs are not posted).
