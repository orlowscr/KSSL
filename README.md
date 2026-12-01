# KSSL League Hub

The managers' website for the KSSL Mario Super Sluggers fantasy league: team rosters, waivers (every character not on a team, with chemistry) and standings with results and tiebreaker rules.

The page reads the league's Google Sheet directly every minute, so whatever the commissioner enters in the sheet shows up here without republishing. The sheet must be shared as "Anyone with the link: Viewer" for this to work. If the sheet can't be reached, the page shows a built-in snapshot.

Everything is in `index.html`; GitHub Pages serves it from the `main` branch.
