# Status — updated 2026-12-30

## Where it stands
- 2026-12-30: **Radar tab** built: jobs straight from company career pages (~9,800 a day's list), radar or sortable list, and the degree and
  experience each job wants. Receptionist jobs and Carahsoft are filtered out everywhere.
  Later that day the search was widened: year-old local postings, Adzuna's whole local list, federal jobs, boat wording fixes, check-by-hand list.
  **Next: Part 2, Apply.** Plan in docs/private/ (Mac mini only).
- 2026-11-22: weekly check done. SimplyHired re-saved from the Mac (72 jobs). Hand-picked **top5.html** page (linked from
  the header): NPS Deckhand (closes 11/23), ARS NMB lead generator, RoadRunner SDR, HGV Ocean 22 valet, Zodiac boat assembly.
  Every link checked live. Ferguson MB has expired; FedEx/Ingram Learn4Good links are dead (410). Redo top5.html each week.
- Feed runs 3x a day on GitHub Actions; site live at https://lukecode2.github.io/crows-nest/.
- 2026-11-16: weekly sweep done (SimplyHired; 7 finds in `data/sweep.json`). Marine is quiet off-season.
- 2026-11-16: **new source `simplyhired`** (carries Indeed's listings; 19 searches in `config/searches.json`).
  Trial run kept 26 jobs. Every sweep find was there and missing from the feed.
- 2026-11-16: site simplified: tabs are Home / Jobs / My Jobs / Places to Call / Certificates / Settings;
  plain track and stage names (stage ids unchanged); Jobs opens on "top 10"; cards have Save / Applied / Not for me.
- Filter fixes: "Lead Generator" isn't senior; an SDR selling to car dealers isn't an "automotive" career.
- Office & Gov Sales track + watchlist (2026-11-12). Luke applied to Carahsoft Gov Account Rep + Digital Media Coordinator.

## Next
- SimplyHired blocks GitHub (403), so the robot uses `data/simplyhired.json` saved from the Mac (`npm run simplyhired:save`,
  good for 3 days). Live 2026-11-16: 25 SimplyHired jobs on the site. Open: make it a daily launchd job on the Mac
  (needs Luke's OK + watch.json entry), or keep running it at each weekly sweep.
- Top-10 ranking puts Call of the Sea first although its deadline (Nov 15) passed; pagewatch deadlines aren't read.
- CHECKLIST.md sections 3, 4 (other sources) still open; Office Assistant/admin jobs (e.g. City of Myrtle Beach) are
  "off-track". Ask Luke if he wants plain office admin jobs.

## Open questions
- Can't watch: CDW (Cloudflare bot check), ThunderCat (Word docs + email to HR).
- Carahsoft job pages list no city; the robot marks them "ask if remote".

## Next idea: try JobSpy (Luke said to save it as a note, 2026-12-26. NOT installed, no OK to download yet)
- **JobSpy** (github.com/speedyapply/JobSpy, MIT, 5,176 stars, updated Dec 25, 2026): one Python call searches Indeed, LinkedIn,
  ZipRecruiter and Glassdoor. Might replace the SimplyHired Mac-save workaround (GitHub gets a 403) and add
  LinkedIn jobs. It's Python and this repo is Node, so it would run as a small side script that writes JSON.
- Luke has been told about it. **Ask him for a yes before downloading**, then: put it in a separate test folder on the Mac, run one
  Myrtle Beach search, show him the jobs. If they're bad or the sites block it, delete the folder.
- If the test is good: run it once from GitHub Actions to see whether Indeed blocks it there too.
