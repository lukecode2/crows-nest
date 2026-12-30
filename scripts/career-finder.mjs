// Pulls jobs straight from company career pages through the free daily file from kalil0321/ats-scrapers
// (MIT; Stapply's rights in the data are CC0; posting text belongs to the employers, so only short excerpts are kept).
// Writes data/career-jobs.json for the Radar page. Run: npm run careers
import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DuckDBInstance } from '@duckdb/node-api';
import { localRows, indeedRow } from './lib/local-sources.mjs';
import { TITLE, firstPass, finish, townFinder, dedupe, fromFeed } from './lib/career.mjs';
const SOURCE = process.env.CAREER_SOURCE || 'https://storage.stapply.ai/jobs/v1/all.parquet';
const root = new URL('../', import.meta.url), json = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));
// Local and coastal postings stay up for months (the Bald Head Island ferry mate job was 50 days old), so an open one counts for a year.
const MAX_AGE_DAYS = 45, LOCAL_AGE_DAYS = 365, started = Date.now(), nowIso = new Date().toISOString();
const log = message => console.log(`[${Math.round((Date.now() - started) / 1000)}s] ${message}`);
const quote = s => `'${s.replace(/'/g, "''")}'`;

const [towns, filters, boards] = await Promise.all([json('config/towns.json'), json('config/filters.json'), json('config/local-boards.json')]);
const localJobs = localRows({ config: boards, towns, log });
const previous = await json('data/career-jobs.json').catch(() => ({ jobs: [] }));
const names = [...new Set(['SC', 'NC'].flatMap(s => Object.keys(towns[s])))].map(n => n.toLowerCase().replace(/\./g, '\\.')).join('|');
const instance = await DuckDBInstance.create(':memory:'), db = await instance.connect();
await db.run('INSTALL httpfs; LOAD httpfs; SET enable_progress_bar=false; SET http_retries=6');
const rows = async sql => (await db.runAndReadAll(sql)).getRowObjectsJS();

const all = `(${Object.values(TITLE).join('|')})`, since = days => { const day = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10); return `(posted_at is null or posted_at='' or posted_at >= ${quote(day)})`; };
const loc = "lower(coalesce(location,''))", title = 'lower(title)';
const candidates = await rows(`select title, company, location, is_remote, workplace_type, posted_at, ats_type, url, salary_min, salary_max
  from ${quote(SOURCE)} where coalesce(is_stale,false)=false and (country_iso='US' or country_iso is null) and url is not null and title is not null
  and ( (${since(LOCAL_AGE_DAYS)} and regexp_matches(${loc}, ${quote(`(${names})`)}) and (regexp_matches(${loc}, ${quote('\\b(sc|nc|south carolina|north carolina)\\b')}) or country_iso='US' and regexp_matches(${loc}, ${quote('myrtle +beach|murrells|pawleys|bald head|surfside beach|moncks corner|holden beach|carolina forest')})))
     or (${since(90)} and country_iso='US' and regexp_matches(${title}, ${quote(TITLE.water)}))
     or (${since(MAX_AGE_DAYS)} and country_iso='US' and regexp_matches(${title}, ${quote(all)}) and (is_remote or lower(coalesce(workplace_type,'')) like '%remote%' or ${loc} like '%remote%' or ${title} like '%remote%')))`);
log(`${candidates.length} candidates`);
if (candidates.length < 2000) throw new Error('Far fewer candidates than normal; keeping the old list.');

const findTown = townFinder(towns), drops = {}, drop = reason => { drops[reason] = (drops[reason] || 0) + 1; };
const picked = new Map();
for (const row of candidates) {
  const first = firstPass(row, { findTown, filters });
  if (first.drop) drop(first.drop); else picked.set(row.url, { row, first });
}
log(`${picked.size} after the title and place rules`);
await db.run('create temp table keep(url varchar)');
const urls = [...picked.keys()];
for (let i = 0; i < urls.length; i += 2000) await db.run(`insert into keep values ${urls.slice(i, i + 2000).map(u => `(${quote(u)})`).join(',')}`);
const jobs = [];
for (const { url, description } of await rows(`select p.url, left(p.description, 20000) description from ${quote(SOURCE)} p semi join keep on p.url = keep.url`)) {
  const entry = picked.get(url);
  if (!entry || entry.done) continue;
  entry.done = true;
  const job = finish({ ...entry.row, description }, entry.first, nowIso);
  if (job.drop) drop(job.drop); else jobs.push(job);
}
// Same rules for the local boards. all-jobs.json holds local listings the older, stricter feed turned down.
const older = await json('data/all-jobs.json').catch(() => ({ jobs: [] }));
const indeed = process.env.INDEED_FILE ? JSON.parse(await readFile(process.env.INDEED_FILE, 'utf8').catch(() => '[]')).filter(j => j.title && j.company && j.url).map(indeedRow) : [];
log(`Indeed and Glassdoor: ${indeed.length}`);
const extra = [...await localJobs, ...indeed, ...older.jobs.filter(j => !j.kept && ['off-track', 'generic-retail', 'not-marine', 'senior'].includes(j.dropReason)).map(j => ({ title: j.title, company: j.company, location: j.location, posted_at: j.postedAt || '', url: j.url, description: `${j.pay || ''}\n${j.snippet || ''}`, ats_type: j.source, viaBoard: true }))];
const added = {};
for (const row of extra) {
  const first = firstPass(row, { findTown, filters });
  if (first.drop) { drop(first.drop); continue; }
  const job = finish(row, first, nowIso);
  if (job.drop) drop(job.drop); else { jobs.push(job); added[row.ats_type] = (added[row.ats_type] || 0) + 1; }
}
console.log('From local sources, before duplicates', added);
// Adzuna is read a slice at a time, so its jobs from the last three weeks carry over. Indeed's do too, in case it blocks a run.
const oldAsks = await json('data/career-asks.json').catch(() => ({})), keepFrom = new Date(Date.now() - 21 * 86400000).toISOString().slice(0, 10);
const have = new Set(jobs.map(j => j.id));
const carried = previous.jobs.filter(j => (j.system === 'adzuna' || j.board) && !have.has(j.id) && j.firstSeen >= keepFrom && !firstPass({ ...j, location: j.town || j.location }, { findTown, filters }).drop)
  .map(j => ({ ...j, degree: j.degree ? { level: j.degree[0], need: j.degree[1], text: oldAsks[j.id]?.d || '' } : null, wants: oldAsks[j.id]?.x || [] }));
jobs.push(...carried);
log(`${carried.length} job-board jobs carried over`);
const feed = await json('data/feed.json').catch(() => ({ jobs: [] }));
jobs.push(...feed.jobs.map(j => fromFeed(j, findTown)).filter(Boolean));
const firstSeen = new Map(previous.jobs.map(j => [j.id, j.firstSeen]));
const list = dedupe(jobs).map(j => ({ ...j, firstSeen: firstSeen.get(j.id) || nowIso.slice(0, 10) }));
log(`${list.length} jobs kept`);
if (previous.jobs.length > 1000 && list.length < previous.jobs.length * 0.4) throw new Error(`Only ${list.length} jobs against ${previous.jobs.length} last time; keeping the old list.`);
const used = new Set(list.map(j => j.town).filter(Boolean));
const places = Object.fromEntries(['SC', 'NC'].flatMap(s => Object.entries(towns[s]).map(([n, at]) => [`${n}, ${s}`, at])).filter(([n]) => used.has(n) || !/^(?:Mt|N)\.? |Monck's/.test(n)));
const count = key => list.reduce((c, j) => ({ ...c, [key(j)]: (c[key(j)] || 0) + 1 }), {});
console.log('By track', count(j => j.track)); console.log('By place', count(j => j.town ? 'local' : j.remote ? (j.tied ? 'remote, tied to a state' : 'remote') : 'far boat'));
console.log('Dropped', drops);
if (!process.argv.includes('--dry')) {
  // One job per line keeps the daily git diff small. What each job asks for loads only when a card needs it.
  const save = async (name, head, lines) => {
    const path = fileURLToPath(new URL(`data/${name}`, root));
    await writeFile(`${path}.tmp`, `${head}\n${lines.join(',\n')}\n`);
    await rename(`${path}.tmp`, path);
  };
  list.sort((a, b) => a.id < b.id ? -1 : 1);
  const slim = list.map(({ degree, wants, ...j }) => ({ ...j, degree: degree ? [degree.level, degree.need] : null }));
  await save('career-jobs.json', `{"generatedAt":${JSON.stringify(nowIso)},"towns":${JSON.stringify(places)},"jobs":[`, [...slim.slice(0, -1).map(j => JSON.stringify(j)), `${JSON.stringify(slim.at(-1))}]}`]);
  const asks = list.filter(j => j.degree || j.wants.length).map(j => `${JSON.stringify(j.id)}:${JSON.stringify({ d: j.degree?.text || '', x: j.wants })}`);
  await save('career-asks.json', '{', [...asks.slice(0, -1), `${asks.at(-1)}}`]);
}
db.closeSync();
