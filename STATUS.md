# Status — updated 2026-12-30

## Where it stands
- 2026-12-30: **Radar tab** is live: radar or sortable list, with the degree and experience each job wants. Last run: **15,292 jobs, 5,482 local**, 4,770 remote,
  about 200 boat jobs. `careers.yml` refreshes it once a day on GitHub, no Mac needed.
  Sources: the career-page file, Indeed + Glassdoor (JobSpy), Adzuna's whole local list, federal jobs, Chamber and Elliott boards, and the older feed.
  Local postings count for a year. No receptionist jobs, no Carahsoft (already applied). 23 local places robots can't read are linked at the bottom of the Radar page.
- 2026-12-30: **applying happens in a separate private project, `../apply-desk`** (own CLAUDE.md, AGENTS.md, STATUS.md). This repo is public: nothing about what Luke
  sent, his degrees or his answers goes in here.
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
- Radar: HTC and Lowes Foods (icims.com) did not answer on 2026-12-30; they retry on every run. Sorting by highest pay still brings up senior-level sales jobs.
- SimplyHired blocks GitHub (403), so the robot uses `data/simplyhired.json` saved from the Mac (`npm run simplyhired:save`,
  good for 3 days). Live 2026-11-16: 25 SimplyHired jobs on the site. Open: make it a daily launchd job on the Mac
  (needs Luke's OK + watch.json entry), or keep running it at each weekly sweep.
- Top-10 ranking puts Call of the Sea first although its deadline (Nov 15) passed; pagewatch deadlines aren't read.
- CHECKLIST.md sections 3, 4 (other sources) still open; Office Assistant/admin jobs (e.g. City of Myrtle Beach) are
  "off-track". Ask Luke if he wants plain office admin jobs.

## Open questions
- Can't watch: CDW (Cloudflare bot check), ThunderCat (Word docs + email to HR).
- Carahsoft job pages list no city; the robot marks them "ask if remote".

## JobSpy: done 2026-12-30
- Luke said yes. Works from GitHub too: Indeed + Glassdoor, ~2,400 local jobs in a minute. LinkedIn (429) and ZipRecruiter (307) block it, so they are off.
