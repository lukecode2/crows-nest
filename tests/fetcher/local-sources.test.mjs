import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indeedRow, systemOf, adzunaPages, adzunaRow, parsers, localRows } from '../../scripts/lib/local-sources.mjs';
const towns = { SC: { 'Myrtle Beach': [33.689, -78.887] }, NC: {} };
test('Adzuna rows get a town with a state, and guessed pay is left out', () => {
  const job = { title: 'Dock <strong>Hand</strong>', company: { display_name: 'Marina' }, redirect_url: 'https://a.co/1', created: '2026-12-29T00:00:00Z', salary_min: 30000, salary_max: 30000, salary_is_predicted: '1', location: { display_name: 'Conway, Horry County', area: ['US', 'South Carolina', 'Horry County', 'Conway'] } };
  const row = adzunaRow(job, towns);
  assert.deepEqual([row.title, row.location, row.salary_min, row.viaBoard], ['Dock Hand', 'Conway, SC', 0, true]);
  assert.equal(adzunaRow({ ...job, latitude: 33.69, longitude: -78.88, location: { area: ['US', 'South Carolina', 'Horry County'] } }, towns).location, 'Myrtle Beach, SC');
});
test('chamber and Elliott boards', () => {
  const [job] = parsers.chamber('<a class="title" href="/jobs/7">Marketing &amp; Promotions Coordinator</a><span class="employer">Visit Myrtle Beach</span><span class="location"> - Myrtle Beach , SC</span> Posted: Dec 16, 2026 Items per page', { url: 'https://b.co/jobs' });
  assert.deepEqual([job.title, job.company, job.location, job.posted_at.slice(0, 10), job.url], ['Marketing & Promotions Coordinator', 'Visit Myrtle Beach', 'Myrtle Beach, SC', '2026-12-16', 'https://b.co/jobs/7']);
  const [e] = parsers.elliott('<th class="course-title"><a href="https://e.co/job.php?id=6">Customer Service Representative</a></th><th class="course-category"><a href="#">North Myrtle Beach, SC</a>', { name: 'Elliott', url: 'https://e.co/' });
  assert.deepEqual([e.title, e.location], ['Customer Service Representative', 'North Myrtle Beach, SC']);
});
test('a source with no key is skipped, not fatal', async () => {
  assert.deepEqual(await localRows({ config: { boards: [] }, towns, env: {} }), []);
});
test('Adzuna reads the newest pages daily and a moving slice of the rest', () => {
  const day = n => adzunaPages({ pages: 2, deep: 3, depth: 11 }, {}, new Date(n * 86400000));
  assert.deepEqual(day(0).slice(0, 2), [1, 2]);
  assert.deepEqual([...new Set([0, 1, 2].flatMap(day))].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(adzunaPages({ pages: 2 }), [1, 2]);
});
test('Indeed rows keep the company link and know its application system', () => {
  const row = indeedRow({ id: 'in-1', site: 'indeed', direct: true, title: 'Dockhand', company: 'X', location: 'Beaufort, SC, USA', url: 'https://boards.greenhouse.io/x/jobs/1', remote: true, min: 0, max: 0, posted: '2026-12-15' });
  assert.deepEqual([row.location, row.ats_type, row.is_remote, row.key], ['Beaufort, SC', 'greenhouse', false, 'indeed:in-1']);
  assert.equal(systemOf('https://click.appcast.io/a'), '');
});
