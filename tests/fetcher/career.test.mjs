import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firstPass, finish, townFinder, remoteInfo, degreeWanted, experienceWanted, payOf, dedupe, isTooSenior, fromFeed, nearestTown } from '../../scripts/lib/career.mjs';
const towns = JSON.parse(readFileSync(new URL('../../config/towns.json', import.meta.url))), filters = JSON.parse(readFileSync(new URL('../../config/filters.json', import.meta.url)));
const findTown = townFinder(towns), now = '2026-12-30T16:00:00.000Z';
const pass = row => firstPass({ company: 'Acme', url: 'https://x.co/1', ...row }, { findTown, filters });
const full = (row, description) => { const r = { company: 'Acme', url: 'https://x.co/1', ats_type: 'lever', posted_at: '2026-12-29', ...row, description }; return finish(r, firstPass(r, { findTown, filters }), now); };

test('no receptionist jobs, near or remote', () => {
  assert.equal(pass({ title: 'Receptionist', location: 'Conway, SC' }).drop, 'receptionist');
  assert.equal(pass({ title: 'Front Desk Agent', location: 'Myrtle Beach, SC, US' }).drop, 'receptionist');
  assert.equal(fromFeed({ title: 'Receptionist', location: 'Murrells Inlet, SC' }, findTown), null);
  assert.ok(filters.excludeKeywords.includes('receptionist'));
});
test('towns need the right state', () => {
  assert.equal(findTown('North Myrtle Beach, SC, US').name, 'North Myrtle Beach, SC');
  assert.equal(findTown('Mt. Pleasant, SC, United States').name, 'Mount Pleasant, SC');
  assert.equal(findTown('North Conway, NH, United States; Conway, AR'), null);
  assert.equal(findTown('Marion, NC'), null);
  assert.equal(findTown('Wilmington, DE'), null);
});
test('near home any unlicensed job counts; licensed and senior ones do not', () => {
  assert.equal(pass({ title: 'Store Driver', location: 'Myrtle Beach, SC' }).kind, 'local');
  assert.equal(pass({ title: 'Registered Nurse', location: 'Myrtle Beach, SC' }).drop, 'needs-licence');
  assert.equal(pass({ title: 'Senior Account Manager', location: 'Myrtle Beach, SC' }).drop, 'senior');
  assert.equal(pass({ title: 'Store Driver', location: 'Dallas, TX' }).drop, 'off-track');
  assert.equal(isTooSenior('Lead Generation Specialist'), false);
});
test('remote jobs tied to another state are kept and labelled', () => {
  assert.deepEqual(remoteInfo({ title: 'Account Executive', location: 'Remote, Illinois' }), { remote: true, tied: 'Illinois' });
  assert.deepEqual(remoteInfo({ title: 'Account Executive', location: 'State College, PA or Remote' }), { remote: true, tied: '' });
  assert.deepEqual(remoteInfo({ title: 'Account Executive', location: 'Remote - US' }), { remote: true, tied: '' });
  assert.equal(remoteInfo({ title: 'Account Manager', location: 'Austin, TX', is_remote: true, workplace_type: 'hybrid' }).remote, false);
});
test('boat words in street and company names are not boat jobs', () => {
  assert.notEqual(pass({ title: 'Barista - Dobbs Ferry Rd', location: 'Dobbs Ferry, NY', company: 'Starbucks' }).kind, 'water');
  assert.notEqual(pass({ title: 'Houseperson - Maritime Beach Club Resort', location: 'North Myrtle Beach, SC' }).kind, 'water');
  assert.equal(pass({ title: 'Deckhand', location: 'Ketchikan, AK' }).kind, 'water');
  assert.equal(pass({ title: 'Deckhand', company: 'American Cruise Lines', location: 'Charleston, SC' }).drop, 'cruise');
});
test('a required degree never hides a job, and is shown', () => {
  const job = full({ title: 'Business Analyst', location: 'Remote, US' }, '<ul><li>Bachelor’s degree in Business required.</li><li>2+ years of experience in reporting.</li></ul>');
  assert.equal(job.drop, undefined);
  assert.deepEqual([job.degree.level, job.degree.need, job.years], ['Bachelor’s', 'asked for', 2]);
  assert.deepEqual(job.wants, ['2+ years of experience in reporting.']);
});
test('degree wording', () => {
  assert.deepEqual(degreeWanted(['High school diploma required; bachelor’s degree preferred']).level, 'High school');
  assert.equal(degreeWanted(['High school diploma required; bachelor’s degree preferred']).need, 'asked for');
  assert.equal(degreeWanted(['Bachelor’s degree or equivalent experience']).need, 'or experience');
  assert.equal(degreeWanted(['We offer tuition help toward your bachelor’s degree']), null);
});
test('company talk is not an experience requirement', () => {
  assert.deepEqual(experienceWanted(['At Acme, your experience is valued.', 'We have 40 years of experience in the field.']), []);
  assert.equal(experienceWanted(['Experience with Salesforce or another CRM']).length, 1);
});
test('pay', () => {
  assert.equal(payOf({ salary_min: 50000, salary_max: 70000 }, '').pay, '$50k–$70k/yr');
  assert.equal(payOf({}, 'Pay is $18 - $22 per hour').pay, '$18–$22/hr');
  assert.equal(payOf({}, 'Earn $50-$100 bonuses').pay, '');
});
test('the same job in the same place shows once', () => {
  const job = { score: 1, company: 'Acme', title: 'SDR', remote: true, town: null };
  assert.equal(dedupe([{ ...job, id: 1 }, { ...job, id: 2 }]).length, 1);
});

test('boat jobs near home are not lost to wording, islands or a hotel filter', () => {
  assert.equal(pass({ title: 'Ferry Mate - FT', location: 'Southport, NC' }).kind, 'water');
  assert.equal(pass({ title: 'Assistant Dockmaster - Deep Point Marina FT', location: 'Bald Head Island, NC' }).town.name, 'Bald Head Island, NC');
  const hiltonHead = pass({ title: 'Freedom Boat Club - Dock Hand at Hilton Head Skull Creek, SC', location: 'Hilton Head Island, SC' });
  assert.deepEqual([hiltonHead.kind, hiltonHead.town, hiltonHead.coast], ['water', null, true]);
  assert.equal(pass({ title: 'Sales Associate', location: 'Hilton Head Island, SC' }).drop, 'too-far');
  assert.notEqual(pass({ title: 'Convenience Center Site Attendant - Bees Ferry', location: 'Charleston, SC' }).kind, 'water');
});
test('one-of-a-kind towns work without a state, but not in the wrong one', () => {
  assert.equal(findTown('Myrtle Beach area | Grand Palms').name, 'Myrtle Beach, SC');
  assert.equal(findTown('North Myrtle  Beach, SC, US').name, 'North Myrtle Beach, SC');
  assert.equal(findTown('Myrtle Beach, Texas, United States'), null);
  assert.equal(findTown('Charleston, United States'), null);
});
test('shift leads near home stay, directors go; dental sales is sales, dental hygiene is not', () => {
  assert.equal(pass({ title: 'Shift Supervisor', location: 'Conway, SC' }).kind, 'local');
  assert.equal(pass({ title: 'Director of Sales', location: 'Conway, SC' }).drop, 'senior');
  assert.equal(pass({ title: 'Dental Sales Representative', location: 'Remote, US' }).kind, 'sales');
  assert.equal(pass({ title: 'Dental Hygienist', location: 'Conway, SC' }).drop, 'needs-licence');
});
test('holiday help from last season is dropped', () => {
  assert.equal(full({ title: 'Seasonal Sales Associate', location: 'Conway, SC', posted_at: '2026-10-10' }, '').drop, 'season-over');
  assert.equal(full({ title: 'Seasonal Sales Associate', location: 'Conway, SC', posted_at: '2026-12-20' }, '').drop, undefined);
});
test('a point on the map finds its town', () => {
  assert.equal(nearestTown(towns, 33.70, -78.89), 'Myrtle Beach, SC');
  assert.equal(nearestTown(towns, 40.7, -74), '');
});
