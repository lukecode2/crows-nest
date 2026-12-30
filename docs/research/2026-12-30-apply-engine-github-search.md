# Apply engine: what already exists (searched 2026-12-30)

## Finding jobs
- **kalil0321/ats-scrapers** (MIT, ~260 stars, updated daily): USE. Free file of 9.1M jobs taken from company career pages
  (Workday, Greenhouse, Lever, Ashby, iCIMS and more): https://storage.stapply.ai/jobs/v1/all.parquet . No key. Stapply's rights are CC0,
  but the text of the postings belongs to the employers, so don't republish descriptions.
  Measured with DuckDB: 11 s per query. US titles in sales/business/web/water = 287,806. Remote or near home (plus water
  anywhere), junk and duplicates removed, posted since Nov 15 or undated = ~7,700. Median 311 new per weekday, against ~14/day
  from the current feed. Spot check: 46 of 48 links opened (HTTP status and page wording only; no application was tried).
  Carahsoft had no rows under that name, so keep our own Carahsoft source. The water filter still lets junk in ("Support Captain", "Marina del Rey").
- mrvishal2k2/ats-job-hunter (Apache-2.0, 3 stars): says it lists 182k career boards. Backup only. Not tested.
- career-ops-hq/career-ops (MIT, ~91.7k stars): job evaluation, tailored CVs, drafted answers; the user presses Submit. Built for
  "apply better to fewer" and used through an AI CLI. Not tested.
- JobSpy (MIT, ~5.2k stars): Indeed/LinkedIn boards. Not needed for career pages.

## Filling the form
- **MIt9/job-form-filler** (MIT, 0 stars, Chrome extension, last commit 2026-12-22): fills Ashby, Greenhouse, Lever, Workable in the user's own Chrome. Optional
  submit that refuses on a CAPTCHA or an empty required field. Best shape for us. Code read only in part, not run.
- summitsingh/ai-job-pilot (MIT, 6 stars, Python): README reports verified live fills on Greenhouse, Ashby, Lever. Good field-matching rules to copy. Not run.
- AbhishekMandapmalvi/AutoApply (MIT, 23 stars): Greenhouse filler read. It fills name, email, phone, LinkedIn, resume, cover letter, but not
  screening questions, and reports success when it sees no error. Skip.
- vaibhavarora14/job-application-agent (MIT, 193 stars): careful Workday code, but its own notes say live Workday submit is untested. Look here for Workday later.

## Codex second opinion (2026-12-30)
Same two picks (ats-scrapers, job-form-filler). Extension over Playwright because Chrome 136+ restricts debugging of the everyday profile. Expects repeated
screening questions to be the bottleneck, so build a bank of saved answers. Found our filters too strict.
