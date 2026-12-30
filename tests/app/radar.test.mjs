import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_CENTER, bearing, blips, miles, placeLabels, ringRadius, selectJobs, spread } from '../../js/radar.js';
import { RADAR_GROUPS, TRACKS } from '../../js/config.js';
import { createStore } from '../../js/store.js';
const data = JSON.parse(readFileSync(new URL('./fixtures/careers.sample.json', import.meta.url))), home = DEFAULT_CENTER.at;
const base = { place: 'all', range: 50, sort: 'best' };
test('distance and direction', () => {
  assert.ok(Math.abs(miles(home, data.towns['Charleston, SC']) - 87) < 3);
  const b = bearing(home, data.towns['Conway, SC']); assert.ok(b > 300 && b < 330, `Conway is north-west, got ${b}`);
  assert.equal(ringRadius(50, 50), 100);
});
test('blips stay in range and labels never overlap', () => {
  const list = blips(data.jobs, data.towns, home, 50);
  assert.deepEqual(list.map(b => b.town), ['Conway, SC']);
  assert.ok(list[0].x < 0 && list[0].y < 0);
  assert.equal(placeLabels(list)[0].label.text, 'Conway');
});
test('crowded towns are pushed apart and the centre town stays put', () => {
  const at = (x, y, distance) => ({ town: 'T, SC', x, y, size: 5, distance });
  const out = spread([at(0, 0, 0), at(2, 0, 5), at(3, 1, 6), at(98, 0, 49)]);
  assert.deepEqual([out[0].x, out[0].y], [0, 0]);
  out.forEach((a, i) => out.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 9.9)));
});
test('filters and sorting', () => {
  assert.deepEqual(selectJobs(data.jobs, data.towns, home, { ...base, place: 'remote' }).map(j => j.id), ['s2']);
  assert.deepEqual(selectJobs(data.jobs, data.towns, home, { ...base, place: 'local' }).map(j => j.id), ['s1']);
  assert.deepEqual(selectJobs(data.jobs, data.towns, home, { ...base, sort: 'pay' }).map(j => j.id), ['s2', 's1']);
  assert.deepEqual(selectJobs(data.jobs, data.towns, home, { ...base, sort: 'closest' }).map(j => j.id), ['s1', 's2']);
  assert.equal(selectJobs([{ ...data.jobs[1], tied: 'Ohio' }], data.towns, home, base).length, 0);
});
test('every track belongs to one radar group', () => {
  assert.deepEqual(RADAR_GROUPS.flatMap(g => g.tracks).sort(), TRACKS.map(t => t.id).sort());
});
test('a role he applied to is hidden even under another link', async () => {
  const store = createStore({ storage: { getItem: () => null, setItem() {} }, fetcher: async () => ({ ok: true, json: async () => data }) });
  await store.loadCareers();
  assert.equal(store.visibleCareers().length, 2);
  store.addJob({ company: 'Sample Marina', role: 'Deckhand', stage: 'castoff', feedId: 'other-link' });
  assert.deepEqual(store.visibleCareers().map(j => j.id), ['s2']);
  store.dispose();
});
test('every range has rings, and the page opens on one of them', async () => {
  const { RANGES, RINGS } = await import('../../js/radar.js'), { readFileSync } = await import('node:fs');
  const opens = Number(readFileSync(new URL('../../js/views/radar.js', import.meta.url), 'utf8').match(/range: (\d+)/)[1]);
  assert.ok(RANGES.includes(opens)); for (const r of RANGES) assert.equal(RINGS[r].at(-1), r);
});
test('Apply Desk can only be a private address', async () => {
  const { readFileSync } = await import('node:fs'), source = readFileSync(new URL('../../js/store.js', import.meta.url), 'utf8');
  const rx = new RegExp(source.match(/!\/(\^\(\?:127.*?\$)\/\.test\(home\.hostname\)/)[1]);
  assert.ok(rx.test('100.92.1.2') && rx.test('127.0.0.1')); assert.ok(!rx.test('evil.com') && !rx.test('100.evil.com'));
});
