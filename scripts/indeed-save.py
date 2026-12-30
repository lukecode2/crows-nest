"""Local and boat jobs from Indeed and Glassdoor through JobSpy (MIT, github.com/speedyapply/JobSpy).
Writes one JSON file the career finder reads (INDEED_FILE). LinkedIn and ZipRecruiter block robots, so they are left out.
Usage: python scripts/indeed-save.py out.json"""
import json, sys, time
from jobspy import scrape_jobs

BOATS = '(deckhand OR dockhand OR "dock hand" OR dockmaster OR marina OR "first mate" OR "boat captain" OR yacht OR ferry OR "marine technician")'
WORK = '(sales OR marketing OR "account manager" OR coordinator OR "web designer" OR administrative OR "customer success")'
# site, words, place, miles, how many, hours old
SEARCHES = [
    ('indeed', '', 'Myrtle Beach, SC', 50, 1000, 24 * 14),
    ('indeed', '', 'Conway, SC', 25, 500, 24 * 30),
    ('indeed', '', 'Murrells Inlet, SC', 25, 500, 24 * 30),
    ('indeed', '', 'Shallotte, NC', 25, 500, 24 * 30),
    ('indeed', WORK, 'Myrtle Beach, SC', 50, 500, 24 * 45),
    ('indeed', BOATS, 'Myrtle Beach, SC', 75, 200, 24 * 60),
    ('indeed', BOATS, 'Charleston, SC', 50, 200, 24 * 60),
    ('indeed', BOATS, 'Wilmington, NC', 50, 200, 24 * 60),
    ('indeed', 'deckhand', '', None, 200, 24 * 21),
    ('indeed', WORK, 'Charleston, SC', 25, 300, 24 * 14),
    ('indeed', WORK, 'Wilmington, NC', 25, 300, 24 * 14),
    ('glassdoor', '', 'Myrtle Beach, SC', 50, 300, 24 * 14),
]
clean = lambda v: '' if v is None or v != v else str(v)
rows = {}
for site, words, place, miles, wanted, hours in SEARCHES:
    started = time.time()
    try:
        found = scrape_jobs(site_name=[site], search_term=words, location=place or None, distance=miles, results_wanted=wanted, hours_old=hours, country_indeed='USA', verbose=0)
    except Exception as error:  # one failed search must not lose the rest
        print(f'{site} {place or "US"}: failed ({type(error).__name__} {str(error)[:90]})'); continue
    for r in found.to_dict('records'):
        pay = clean(r.get('interval')) in ('hourly', 'yearly')
        url = clean(r.get('job_url_direct')) or clean(r.get('job_url'))
        rows[clean(r.get('id'))] = dict(id=clean(r.get('id')), title=clean(r.get('title')), company=clean(r.get('company')), location=clean(r.get('location')), url=url, direct=bool(clean(r.get('job_url_direct'))),
            site=site, posted=clean(r.get('date_posted'))[:10], remote=r.get('is_remote') is True, min=float(r['min_amount']) if pay and r.get('min_amount') == r.get('min_amount') and r.get('min_amount') else 0,
            max=float(r['max_amount']) if pay and r.get('max_amount') == r.get('max_amount') and r.get('max_amount') else 0, description=clean(r.get('description'))[:12000])
    print(f'{site} {place or "US"} {words[:20]}: {len(found)} in {time.time() - started:.0f}s, {len(rows)} so far', flush=True)
    time.sleep(3)
json.dump(list(rows.values()), open(sys.argv[1], 'w'))
print(len(rows), 'saved;', sum(r['direct'] for r in rows.values()), 'with the company\'s own link')
