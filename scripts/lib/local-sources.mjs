// Local jobs the big career-page file doesn't carry: Adzuna's whole Grand Strand list, federal jobs nearby,
// and boards run by local employers. Returns rows shaped like the career-page file, so the same rules apply.
import * as http from './http.mjs';
import { publicClient } from './source-utils.mjs';
import { fetchJobs as fetchDirect } from '../sources/direct.mjs';
import { cleanText } from './normalize.mjs';
import { nearestTown } from './career.mjs';
const AGENT = { 'User-Agent': 'JobSearchBot/1.0' };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const plain = html => cleanText(html, Infinity);
export const politeHttp = Object.fromEntries(['getJson', 'getText'].map(m => [m, (url, options = {}) => http[m](url, { ...options, headers: { ...AGENT, ...options.headers } })]));

export function adzunaRow(j, towns) {
  const area = j.location?.area || [], state = area[1] === 'South Carolina' ? 'SC' : area[1] === 'North Carolina' ? 'NC' : area[1] || '';
  const last = area.length > 2 ? area.at(-1) : '', known = towns[state]?.[last] ? `${last}, ${state}` : '';
  const guessed = String(j.salary_is_predicted) === '1';
  return { title: plain(j.title), company: j.company?.display_name || '', location: known || nearestTown(towns, j.latitude, j.longitude) || [last || j.location?.display_name, state].filter(Boolean).join(', '),
    posted_at: j.created || '', url: j.redirect_url, key: j.id ? `https://www.adzuna.com/ad/${j.id}` : '', description: j.description || '', ats_type: 'adzuna', viaBoard: true, salary_min: guessed ? 0 : j.salary_min, salary_max: guessed ? 0 : j.salary_max };
}
// The newest pages every day, plus a slice further down that moves along daily. The finder keeps Adzuna jobs for three weeks,
// so the whole list fills in over about a week without going past the free plan (about 2,500 calls a month, shared with the feed).
export function adzunaPages({ pages, deep = 0, depth = 0 }, env = {}, now = new Date()) {
  const slice = Number(env.ADZUNA_DEEP) && deep ? Number(env.ADZUNA_DEEP) : deep;
  const start = depth > pages && slice ? pages + (Math.floor(now.getTime() / 86400000) * slice) % (depth - pages) : 0;
  return [...Array.from({ length: pages }, (_, i) => i + 1), ...(start ? Array.from({ length: slice }, (_, i) => pages + 1 + (start - pages + i) % (depth - pages)) : [])];
}
async function adzuna({ config, env, towns, api, pause = 2600, log }) {
  if (!env.ADZUNA_APP_ID || !env.ADZUNA_APP_KEY) throw new Error('missing key');
  const rows = [];
  for (const search of config.adzuna || []) for (const page of adzunaPages(search, env)) {
    const params = new URLSearchParams({ app_id: env.ADZUNA_APP_ID, app_key: env.ADZUNA_APP_KEY, results_per_page: '50', max_days_old: '45', sort_by: 'date', ...(search.where ? { where: search.where, distance: String(search.distance) } : {}), ...(search.what_or ? { what_or: search.what_or } : {}), ...(search.what_exclude ? { what_exclude: search.what_exclude } : {}) });
    let data;
    // One failed page must not lose the rest.
    try { data = await api.getJson(`https://api.adzuna.com/v1/api/jobs/us/search/${page}?${params}`); } catch (error) { log(`adzuna ${search.where || 'US'} page ${page}: HTTP ${error.status || 'error'}`); break; }
    rows.push(...(data.results || []).map(j => adzunaRow(j, towns)));
    if (page === 1) log(`adzuna ${search.where || 'US'}: ${data.count} listed`);
    if (page <= search.pages && (data.results || []).length < 50) break;
    await wait(pause);
  }
  return rows;
}
async function usajobs({ config, env, api }) {
  if (!env.USAJOBS_API_KEY || !env.USAJOBS_EMAIL) throw new Error('missing key');
  const rows = [];
  for (const search of config.usajobs || []) {
    const params = new URLSearchParams({ LocationName: search.where, Radius: String(search.radius), WhoMayApply: 'public', ResultsPerPage: '250' });
    const data = await api.getJson(`https://data.usajobs.gov/api/search?${params}`, { headers: { Host: 'data.usajobs.gov', 'User-Agent': env.USAJOBS_EMAIL, 'Authorization-Key': env.USAJOBS_API_KEY } });
    for (const { MatchedObjectDescriptor: j } of data.SearchResult?.SearchResultItems || []) {
      const salary = j.PositionRemuneration?.[0] || {}, places = (j.PositionLocation || []).map(p => p.LocationName).filter(Boolean);
      const near = places.filter(p => /South Carolina|North Carolina/.test(p));
      rows.push({ title: j.PositionTitle, company: j.OrganizationName || j.DepartmentName || '', location: (near.length ? near : [j.PositionLocationDisplay]).slice(0, 12).join('; '), posted_at: j.PublicationStartDate || '', url: String(j.PositionURI || '').replace(':443', ''),
        description: [j.UserArea?.Details?.JobSummary, j.QualificationSummary, ...[j.UserArea?.Details?.Requirements].flat()].filter(Boolean).join('\n'), ats_type: 'usajobs',
        ...(/PA|PH|Year|Hour/i.test(salary.RateIntervalCode || '') ? { salary_min: salary.MinimumRange, salary_max: salary.MaximumRange } : {}) });
    }
  }
  return rows;
}
// Rows saved by scripts/indeed-save.py. Which application system a link belongs to is read from its address.
const SYSTEMS = [['greenhouse', /greenhouse\.io/], ['lever', /lever\.co/], ['ashby', /ashbyhq\.com/], ['workable', /workable\.com/], ['workday', /myworkdayjobs/], ['smartrecruiters', /smartrecruiters/], ['bamboohr', /bamboohr/], ['paycom', /paycomonline/], ['paylocity', /paylocity/], ['adp', /adp\.com/],
  ['ukg', /ultipro|ukg\./], ['icims', /icims/], ['jazzhr', /applytojob/], ['breezy', /breezy\.hr/], ['careerplug', /careerplug/], ['applicantpro', /applicantpro/], ['rippling', /rippling/], ['hireology', /hireology/], ['neogov', /governmentjobs/], ['oracle', /oraclecloud/], ['dayforce', /dayforce/]];
export function systemOf(url) {
  let host = ''; try { host = new URL(url).hostname; } catch { return ''; }
  return SYSTEMS.find(([, rx]) => rx.test(host))?.[0] || '';
}
export function indeedRow(j) {
  return { title: j.title, company: j.company, location: String(j.location || '').replace(/, USA?$/, ''), posted_at: j.posted, url: j.url, key: `${j.site}:${j.id}`, description: j.description, is_remote: j.remote && !/,\s*(?:SC|NC)\b/.test(j.location),
    salary_min: j.min, salary_max: j.max, ats_type: j.direct && systemOf(j.url) || j.site, viaBoard: true };
}
export const parsers = {
  atom: (xml, board) => [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const tag = t => e.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || '';
    return { title: plain(tag('title')), company: board.name, location: board.location, posted_at: tag('published'), url: e.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1] || tag('id'), description: tag('content') };
  }),
  chamber: (html, board) => [...html.matchAll(/<a[^>]*class="title"[^>]*href="(\/jobs\/\d+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=<a[^>]*class="title"|Items per page|$)/g)].map(([, href, title, rest]) => {
    const span = c => plain(rest.match(new RegExp(`class="${c}"[^>]*>([\\s\\S]*?)</span>`))?.[1] || ''), posted = Date.parse(`${plain(rest).match(/Posted:\s*(\w+ \d+, \d{4})/)?.[1]} UTC`);
    return { title: plain(title), company: span('employer'), location: span('location').replace(/^\s*-\s*/, '').replace(/\s+,/g, ','), posted_at: posted ? new Date(posted).toISOString() : '', url: new URL(href, board.url).href, description: plain(rest).match(/Salary:[^A-Z]*(?:Hourly|Annually)?/)?.[0] || '' };
  }),
  elliott: (html, board) => [...html.matchAll(/<th class="course-title"><a href="([^"]+)">([^<]+)<\/a><\/th><th class="course-category"><a[^>]*>([^<]+)<\/a>/g)].map(([, url, title, place]) => ({ title: plain(title), company: board.name, location: plain(place), posted_at: '', url: new URL(url, board.url).href, description: '' }))
};
async function board(entry, api, log) {
  if (entry.type === 'icims') return (await fetchDirect({ companies: [{ ...entry, ats: 'icims' }], http: politeHttp, log })).map(j => ({ title: j.title, company: entry.name, location: j.location, posted_at: j.postedAt || '', url: j.url, description: `${j.pay}\n${j.snippet}`, ats_type: 'icims' }));
  const rows = parsers[entry.type](await api.getText(entry.url), entry).filter(r => r.title && r.url);
  return rows.map(r => ({ ...r, ats_type: entry.type === 'chamber' ? 'chamber' : 'employer site' }));
}
// Every source runs on its own: one that is down is reported and skipped.
export async function localRows({ config, towns, env = process.env, log = () => {} }) {
  const api = publicClient({ http: politeHttp });
  const tasks = [['adzuna', () => adzuna({ config, env, towns, api: politeHttp, log })], ['usajobs', () => usajobs({ config, env, api: politeHttp })], ...(config.boards || []).map(b => [b.name, () => board(b, api, log)])];
  const done = await Promise.all(tasks.map(async ([name, run]) => {
    try { const rows = await run(); log(`${name}: ${rows.length}`); return rows; }
    catch (error) { log(`${name}: skipped (${String(error.message).slice(0, 90)})`); return []; }
  }));
  return done.flat();
}
