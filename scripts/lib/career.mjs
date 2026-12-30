// Rules for the career-page finder: which jobs count, where they are, and what each one asks for.
// A degree requirement never hides a job (Luke, 2026-12-30). It is read out and shown instead.
import { cleanText, makeId } from './normalize.mjs';
import { statedPay, isLiveAboard, hasHousing } from './region.mjs';
import { isCruise, isMarineTitle, needsOtherLanguage, requiredYears } from './filter.mjs';
import { OTHER_CAREER, marineFit, needsLicence, needsCredentialHeLacks, commissionOnly, insuranceRecruiting, isJunk } from './fit.mjs';

// Same patterns run in DuckDB (RE2) and here, so keep them free of lookaheads.
export const TITLE = {
  sales: String.raw`sales development|business development (rep|associate|coordinator|specialist)|\b(sdr|bdr)\b|inside sales|outside sales|account (executive|manager|representative|coordinator|associate|specialist)|sales (rep|associate|consultant|coordinator|specialist|support|operations|assistant|advisor|trainee|manager)|customer success|partnerships? (manager|coordinator|associate|specialist)|brand ambassador|product demonstrat|product specialist|territory (?:manager|rep\w*)|business development (?:manager|executive|rep\w*)|sales (?:executive|professional|agent|lead|engineer)|account (?:rep|development|management)\b|client (?:success|services?|partner|support|relations)|relationship (?:manager|banker)|(?:personal|universal) banker|solutions consultant|field (?:marketer|marketing|representative)|brand (?:educator|specialist)|merchandis\w+|fundrais\w+|route sales|leasing (?:agent|professional)`,
  web: String.raw`web ?(site)? ?(designer|developer|master|content|producer|administrator|specialist)|front.?end (developer|engineer|web)|wordpress|shopify|\bui.?/.?ux\b|\b(ux|ui|product|graphic|visual|digital) designer|digital (marketing|content|media)|\bseo\b|email marketing|social media|content (creator|coordinator|specialist|writer|manager|strategist)|copywriter|\bcrm\b|marketing (?:associate|coordinator|specialist|assistant|manager|intern)|graphic design|creative (?:designer|operations|coordinator)|wix|squarespace|webflow`,
  business: String.raw`(business|operations|marketing|program|project|office|administrative|hr|human resources|recruiting|event|events|logistics|procurement|contracts?|proposal|real estate|property|finance|revenue|data) (analyst|associate|coordinator|assistant|specialist|administrator|manager)|administrative|executive assistant|accounts? (payable|receivable)|customer (service|support|experience|care)|management trainee|manager in training|leasing (agent|consultant)|recruiter|talent acquisition|buyer|purchasing|virtual assistant|data entry|office (?:clerk|assistant|manager)|scheduler|dispatcher|benefits (?:representative|specialist|coordinator)|payroll|implementation (?:specialist|coordinator|manager)|business (?:operations|analyst)|community (?:manager|coordinator)|membership|guest (?:services|relations)|claims (?:representative|specialist|associate)|product owner|onboarding (?:specialist|coordinator|manager)`,
  water: String.raw`deck ?hand|dock ?hand|dock ?master|dock (attendant|staff|crew)|\bmarina\b|\bboat|\byacht|\bvessel|\bferry (captain|crew|operator)|\btug(boat)?\b|\bbarge|able seaman|ordinary seaman|\bmariner\b|\bmaritime\b|first mate|\bbo.?s.?u?n\b|\bmarine (technician|service|operations|sales|coordinator|deck|mechanic|crew)|sailing|charter captain|jet ?ski|parasail|watersports|water sports|\bferry\b|\bmarine (?:mechanic|tech)|port captain|kayak|paddle ?board|\bboathouse|\bharbou?r ?master|aquatics? (?:manager|coordinator|director)|dive (?:shop|crew|instructor|boat)|fishing (?:charter|guide|boat)`
};
export const SENIOR = String.raw`\b(senior|sr|principal|staff engineer|staff designer|lead|director|vp|svp|avp|vice president|head of|chief|president|iii|iv|supervisor|general manager)\b`;
const rx = Object.fromEntries(Object.entries(TITLE).map(([k, v]) => [k, new RegExp(v, 'i')]));
const NOT_WATER = /boatwright|captain d'?s|\bferry (?:rd|road|ave|st)\b|reactor|pressure vessel|naval architect|marina (?:del rey|,? ca\b)|\bstore\s?#|barista|shift (?:leader|supervisor|manager)|hotel|hilton (?!head)|marriott|\b(?:bees|sneads|galivants|dobbs|harpers|martins|smiths) ferry\b|landfill|leadership team|physician|professionals needed|beach club|museum|clinical|closure|symposi|risk|forklift|material handler|\bcafe\b|architect|archaeolog|engineer(?!.{0,12}(?:trainee|helper))|program manager|project manager|defen[cs]e|software|coach|valet|commercial sales captain|store captain|support captain/i;
const NOT_WATER_COMPANY = /starbucks|domino|burger king|macy|captain d|orangetheory|checkers|hospital|health|gxo|aviation|remote mechanic jobs/i;
// Luke, 2026-12-30: no receptionist jobs.
const NO_THANKS = /\breception(?:ist)?\b|front desk|\bfront office\b|\bphone operator\b/i;
const LICENSED = /\b(?:technologist|radiolog\w*|sonograph\w*|paramedic|emt|phlebotom\w*|medication tech\w*|med tech|caregiver|resident care|patient care|personal care|pca|home health|behavior\w*|counselor|social worker|teacher|instructor|professor|faculty|attorney|paralegal|lawyer|cpa|electrician|plumber|hvac|welder|machinist|cdl|truck driver|class a|pilot|aircraft|notary|loan officer|mortgage loan|realtor|real estate (?:sales )?agent|underwriter|accountant|auditor|dent(?:al|ist)\w*|hygienist|surg\w*|therap\w*|pharmac\w*|psych\w*|rn|lpn|cna|registered nurse|nursing|hospitalist|midwife|doctor|cosmetolog\w*|nail tech\w*|esthetician|barber|stylist|massage|veterinar\w*|clinic\w*|medical|nurse|physician|engineers?|architect|scientist|surveyor|police|officer|chef|optometr\w*|optician|audiolog\w*|dietitian|chaplain|crna|apprn?|np|pa-c)\b/i;
// A pharma or dental SALES job needs no licence; a nurse does.
const FIELD_WORD = /\b(?:clinic\w*|medical|dent(?:al|ist)\w*|surg\w*|pharmac\w*|psych\w*|behavior\w*|therap\w*|veterinar\w*|home health|patient care|hvac|optometr\w*|optical|massage|aircraft|physician|nurse|nursing|officer|engineers?|architect|scientist)\b/gi;
const JUNK_COMPANY = /symmetry financial|\bao central|globe life|american income|family first life|meron financial|destination planners|aisles & abroad|path arc|nogigiddy|careers in travel|homexpress|hexa ?life|senior life|primerica|luxuria vacations|triptastic|\bAIL\b|lunaagencies|\btravels?\b(?! ?port)|travelnow|worldvia|adventures travel/i;
const JUNK_TITLE = /insurance (?:agent|sales|producer)|life insurance|travel (?:agent|advisor|consultant|planner)|travel (?:planning|support|booking|destination)|commission[ -]only|vacation ownership|timeshare|\b1099\b|talent (?:pool|community|network)|general application|future opening/i;

export function kindOf(title, company = '') {
  const t = String(title || '');
  if (rx.water.test(t) && !NOT_WATER.test(t) && !NOT_WATER_COMPANY.test(company)) return 'water';
  if (rx.sales.test(t)) return 'sales';
  if (rx.web.test(t)) return 'web';
  if (rx.business.test(t)) return 'business';
  return null;
}
const SENIOR_RX = new RegExp(SENIOR, 'i');
// Near home shift leads and supervisors are ordinary jobs; directors and general managers still are not.
const LOCAL_LEAD = /\b(?:lead|supervisor)\b/gi;
export function isTooSenior(title) {
  const t = String(title || '').replace(/\blead (?:generat\w*|brand ambassador)|\b(?:to|for) (?:the )?(?:ceo|vp|president|director)\b/gi, '');
  return SENIOR_RX.test(t) && !/\b(?:trainee|in training|assistant to|executive assistant|administrative assistant)\b/i.test(t);
}

const STATE_NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington DC', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const NAME_TO_CODE = Object.fromEntries(Object.entries(STATE_NAMES).map(([c, n]) => [n.toLowerCase(), c]));
const STATE_NAME_RX = new RegExp(`\\b(${Object.values(STATE_NAMES).sort((a, b) => b.length - a.length).join('|')})\\b`, 'gi');
const STATE_CODE_RX = new RegExp(`(?:^|[\\s,(\\-_|/])(${Object.keys(STATE_NAMES).join('|')})(?=$|[\\s,)\\-_|/;])`, 'g');
export function statesIn(text) {
  const value = String(text || '');
  const names = [...value.matchAll(STATE_NAME_RX)].map(m => NAME_TO_CODE[m[1].toLowerCase()]);
  const codes = [...value.replace(/\bOR\s+(?=remote|hybrid)/gi, '| ').matchAll(STATE_CODE_RX)].map(m => m[1]);
  return [...new Set([...names, ...codes])];
}
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Names found nowhere else in the US, for postings that leave the state off ("Myrtle Beach area").
const ONE_OF_A_KIND = /^(?:(?:North |N\.? )?Myrtle Beach|Surfside Beach|Murrells Inlet|Pawleys Island|Bald Head Island|Isle of Palms|Folly Beach|Kiawah Island|Moncks Corner|Holden Beach|Ocean Isle Beach|Carolina Forest)$/;
export function townFinder(towns) {
  const list = ['SC', 'NC'].flatMap(state => Object.entries(towns[state] || {}).map(([name, at]) => ({ name, state, at, rx: new RegExp(`(?<![A-Za-z])${escape(name)}(?![A-Za-z])`, 'i') })))
    .sort((a, b) => b.name.length - a.name.length);
  return location => {
    for (const part of String(location || '').replace(/\s+/g, ' ').split(/[;|]/)) {
      const states = statesIn(part.replace(/\b(?:sc|nc)\b/g, s => s.toUpperCase()));
      const hit = list.find(t => (states.length ? states.includes(t.state) : ONE_OF_A_KIND.test(t.name)) && t.rx.test(part));
      if (hit) return { name: `${hit.name.replace(/^Mt\.? /, 'Mount ').replace(/^N\.? /, 'North ').replace("Monck's", 'Moncks').replace(/^Ocean Isle$/, 'Ocean Isle Beach')}, ${hit.state}`, at: hit.at };
    }
    return null;
  };
}
const HOME = [33.689, -78.887];
export function miles([a, b], [c, d]) {
  const r = x => x * Math.PI / 180;
  return 3959 * 2 * Math.asin(Math.sqrt(Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2));
}
const REMOTE = /\bremote\b|work from home|\bwfh\b|telecommute|anywhere/i;
const US_WIDE = /^(?:(?:us|usa|u\.s\.a?\.?|united states(?: of america)?|remote|anywhere|nationwide|north america|only|work from home|job|home|office|based|all|locations?|any|state|the|in|or|global|worldwide|\W)+)$/i;
// Remote jobs often still want you in one state ("Remote, Illinois"). Those are kept, labelled, and ranked lower.
export function remoteInfo(row) {
  const type = String(row.workplace_type || '').toLowerCase(), location = String(row.location || '');
  const said = REMOTE.test(location) || REMOTE.test(row.title || '');
  if (/hybrid|onsite|on-site/.test(type) && type !== 'onsite_or_remote' && !said) return { remote: false, tied: '' };
  if (!(said || row.is_remote || /remote/.test(type))) return { remote: false, tied: '' };
  const parts = location.split(/[;|/]|\bor\b/).map(p => p.trim()).filter(Boolean);
  if (!location || parts.some(p => US_WIDE.test(p))) {
    const inTitle = statesIn(row.title);
    return { remote: true, tied: inTitle.length && !inTitle.includes('SC') ? inTitle.slice(0, 3).map(c => STATE_NAMES[c]).join(', ') : '' };
  }
  const states = statesIn(`${location} ${row.title || ''}`);
  if (states.includes('SC')) return { remote: true, tied: '' };
  return { remote: true, tied: states.length ? states.slice(0, 3).map(c => STATE_NAMES[c]).join(', ') : cleanText(location, 40) };
}

// Everything that can be decided before the description is downloaded.
export function firstPass(row, { findTown, filters = {} }) {
  const { title = '', company = '' } = row;
  if (NO_THANKS.test(title)) return { drop: 'receptionist' };
  if (JUNK_COMPANY.test(company) || JUNK_TITLE.test(title) || isJunk({ title, company, url: row.url }, filters)) return { drop: 'junk' };
  if (isCruise({ title, company }, filters)) return { drop: 'cruise' };
  if ((filters.skipCompanies || []).some(c => company.toLowerCase().includes(c.name.toLowerCase()))) return { drop: 'skip-company' };
  if (needsOtherLanguage(title)) return { drop: 'language' };
  let kind = kindOf(title, company);
  const town = findTown(row.location), away = town ? miles(HOME, town.at) : Infinity;
  if (isTooSenior(away <= 45 ? title.replace(LOCAL_LEAD, '') : title)) return { drop: 'senior' };
  const { remote, tied } = town ? { remote: false, tied: '' } : remoteInfo(row);
  const fields = kind && kind !== 'water' ? title.replace(FIELD_WORD, '') : title;
  if (kind !== 'water' && LICENSED.test(fields)) return { drop: 'needs-licence' };
  // Near home Luke wants any job without a licence; elsewhere the other-careers list applies.
  if (kind !== 'water' && away > 45 && OTHER_CAREER.test(fields.replace(/accounts? (?:payable|receivable)|accounting/gi, ''))) return { drop: 'other-career' };
  if (kind === 'water' && needsLicence({ title }, filters.profile)) return { drop: 'needs-licence' };
  // Near home, any job counts.
  if (!kind && away <= 45) kind = 'local';
  if (!kind) return { drop: 'off-track' };
  // Down the coast past the radar, only boat jobs are worth it.
  if (town && away > 110) return kind === 'water' ? { kind, town: null, remote: false, tied: '', far: true, coast: true } : { drop: 'too-far' };
  if (town) return { kind, town, remote: false, tied: '' };
  if (remote) return { kind, town: null, remote: true, tied };
  if (kind === 'water') return { kind, town: null, remote: false, tied: '', far: true };
  return { drop: 'too-far' };
}

function sentences(html) {
  const raw = String(html || '').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/<\/?(?:li|p|br|div|ul|ol|h\d|tr)\b[^>]*>/gi, '\n');
  return raw.split(/\n+|[•·▪●]|(?<=[a-z)%][.;!?])\s+(?=[A-Z])/).map(s => cleanText(s, Infinity).replace(/\*{2,}|__/g, '').replace(/^[\s\-–—*•:]+/, '')).filter(s => s.length > 7);
}
const clip = (s, n = 150) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;
const LEVELS = [
  ['High school', /\bhigh[- ]school\b|\bGED\b|\bHS diploma\b/i],
  ['Associate', /\bassociate[’']?s?(?:[’'])? degree|\bassociate of\b|\b(?:two|2)[- ]year degree/i],
  ['Bachelor’s', /\bbachelor[’']?s?\b|\bB\.?S\.?\s?(?:\/|or)\s?B\.?A\b|\bB\.?A\.?\s?(?:\/|or)\s?B\.?S\b|\b(?:BA|BS|B\.A\.|B\.S\.) (?:degree|in)\b|\b(?:four|4)[- ]year degree|\bundergraduate degree/i],
  ['Master’s', /\bmaster[’']?s (?:degree|in|preferred|or)\b|\bMBA\b/i],
  ['College degree', /\b(?:college|university|post-secondary) degree|\bdegree (?:in|or|required|preferred)\b/i]
];
export function degreeWanted(list) {
  const hits = list.filter(s => s.length < 420 && !/tuition|reimburse|scholarship|degree of|degrees? (?:celsius|fahrenheit)/i.test(s)).map(s => ({ s, level: LEVELS.find(([, r]) => r.test(s))?.[0] })).filter(h => h.level);
  if (!hits.length) return null;
  // Lowest level named first: "High school diploma required, bachelor's preferred" means high school is enough.
  const { s, level } = hits.sort((a, b) => LEVELS.findIndex(l => l[0] === a.level) - LEVELS.findIndex(l => l[0] === b.level))[0];
  const need = level === 'High school' ? (/(?:high[- ]school|\bGED)[^;.,]*(?:prefer|a plus)/i.test(s) && !/bachelor/i.test(s) ? 'preferred' : 'asked for') : /equivalent|in lieu|or (?:\w+ ){0,3}experience|combination of/i.test(s) ? 'or experience' : /prefer|a plus|nice to have|desired|ideal|bonus|not required/i.test(s) ? 'preferred' : 'asked for';
  return { level, need, text: clip(s) };
}
export function experienceWanted(list) {
  const fluff = s => s.length > 420 || /\byour (?:\w+ )?experience\b|\bwe(?:[’']re|[’']ve| are| have| offer| believe| seek to)\b|\bour (?:team|company|customers|clients|mission)\b|equal opportunity|diverse|compensation|salary|new hires?|\bexperiences\b|\$\d|depending on experience|next level/i.test(s);
  const years = s => /\byears?\b/i.test(s) && /experience/i.test(s) && !/\b(?:over|for) \d+ years\b|years of (?:history|service)/i.test(s);
  const skill = s => /\bexperience (?:in|with|as|using|working|managing|leading|selling|supporting|handling)\b|\b(?:sales|prior|previous|proven|relevant|related|retail|service|work|hands-on|boating|customer-facing) experience\b|proficien|working knowledge|knowledge of|familiar(?:ity)? with/i.test(s);
  const good = list.filter(s => !fluff(s));
  return [...new Set([...good.filter(years), ...good.filter(s => !years(s) && skill(s))])].slice(0, 3).map(s => clip(s));
}
const money = n => n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${Number(n.toFixed(2)).toString().replace(/\.(\d)$/, '.$10')}`;
export function payOf(row, text) {
  let lo = Number(row.salary_min) || 0, hi = Number(row.salary_max) || 0;
  if (!lo && !hi) {
    const m = text.match(/\$\s?(\d{2,3}(?:,\d{3}|(?:\.\d+)?k)?(?:\.\d{2})?)\s*(?:\/?\s*(?:yr|year|hr|hour)\w*)?\s*(?:-|–|—|to)\s*(?:USD\s*)?\$?\s?(\d{2,3}(?:,\d{3}|(?:\.\d+)?k)?(?:\.\d{2})?)(?![\d,]*\s*(?:million|M\b|B\b|%))/i);
    const n = v => /k$/i.test(v) ? parseFloat(v) * 1000 : Number(v.replace(/,/g, ''));
    if (m) { lo = n(m[1]); hi = n(m[2]); }
    if (hi && hi < 200 && !/hour|\/ ?hr|hourly/i.test(text.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40))) lo = hi = 0;
    if (lo > hi || (lo < 1000) !== (hi < 1000)) lo = hi = 0;
    if (!lo) { const stated = statedPay({ snippet: text }); const rates = (stated.match(/\d+(?:\.\d+)?/g) || []).map(Number); lo = Math.min(...rates); hi = Math.max(...rates); if (!rates.length || hi >= 200) return { pay: '', yearly: 0 }; }
  }
  const top = Math.max(lo, hi), low = Math.min(lo || hi, hi || lo);
  const unit = top < 200 ? 'hr' : top >= 12000 ? 'yr' : '';
  if (!unit || top > 600000 || unit === 'hr' && low < 7) return { pay: '', yearly: 0 };
  return { pay: `${low === top ? money(top) : `${money(low)}–${money(top)}`}/${unit}`, yearly: Math.round((low + top) / 2 * (unit === 'hr' ? 2080 : 1)) };
}

// Application systems that usually let you apply without making an account.
export const EASY = new Set(['greenhouse', 'lever', 'ashby', 'workable', 'jazzhr', 'breezy', 'teamtailor', 'careerplug', 'rippling', 'smartrecruiters', 'comeet', 'recruitee', 'pinpoint', 'bamboohr', 'recruiterbox', 'applicantpro', 'gusto', 'hireology']);
const TRACK = { sales: 'tech-sales', web: 'ai-web', business: 'office', local: 'quick-cash' };
export function finish(row, first, nowIso) {
  const list = sentences(row.description), text = list.join('. ');
  const probe = { title: row.title, company: row.company, snippet: text };
  if (commissionOnly(probe)) return { drop: 'commission-only' };
  if (insuranceRecruiting({ ...probe, snippet: text.slice(0, 1500) })) return { drop: 'commission-insurance' };
  if (first.kind === 'water' && !marineFit({ ...probe, location: row.location }, t => isMarineTitle(t) || kindOf(t) === 'water')) return { drop: 'not-marine' };
  if (first.kind === 'water' && needsCredentialHeLacks({ ...probe }, {})) return { drop: 'needs-licence' };
  let { pay, yearly } = payOf(row, text);
  // "$100/hr" on a shop or restaurant job is a misread bonus.
  if (first.kind === 'local' && /\/hr$/.test(pay) && yearly > 75 * 2080) { pay = ''; yearly = 0; }
  if (yearly && yearly < 7.25 * 2080) return { drop: 'pay-too-low' };
  const aboard = first.kind === 'water' && (isLiveAboard(row.title) || hasHousing(probe));
  // Far boat jobs must be live-aboard, housed, or pay $24/hr or more (his distance rule).
  const onBoats = /deck|dock|captain|\bmate\b|crew|boat (?:operator|driver)|yacht|mariner|seaman|vessel operator|sailing|tug|barge/i.test(row.title);
  if (first.far && !first.coast && !aboard && !(onBoats && yearly >= 24 * 2080)) return { drop: 'far-shore-job' };
  const years = requiredYears(text), posted = /^\d{4}-\d\d-\d\d/.test(row.posted_at || '') ? row.posted_at.slice(0, 10) : null;
  // A remote job pinned to another state that also wants years he doesn't have isn't worth his click.
  if (first.tied && years >= 5) return { drop: 'other-state-and-senior' };
  // Last season's holiday help is over even when the ad is still up.
  if (posted && /\b(?:seasonal|holiday)\b/i.test(row.title) && first.kind !== 'water' && Date.parse(nowIso) - Date.parse(posted) > 30 * 86400000) return { drop: 'season-over' };
  const age = posted ? (Date.parse(nowIso) - Date.parse(posted)) / 86400000 : 30;
  const easy = EASY.has(row.ats_type), away = first.town ? miles(HOME, first.town.at) : null;
  let score = first.kind === 'local' ? 40 : 55;
  if (away !== null) score += away < 25 ? 15 : away < 50 ? 8 : 0;
  if (first.remote) score += first.tied ? -20 : 10;
  if (first.kind === 'water') score += 10;
  score += age <= 3 ? 10 : age <= 7 ? 5 : age > 30 ? -10 : 0;
  score += years >= 8 ? -30 : years >= 5 ? -20 : years >= 3 ? -5 : 8;
  if (/\b(?:entry|junior|trainee|no experience|will train|associate|coordinator|assistant|development rep\w*|sdr|bdr)\b/i.test(row.title)) score += 7;
  if (/\b(?:enterprise|strategic|global|national|key account|regional|principal|manager)\b/i.test(row.title) && !/customer success|account manager/i.test(row.title)) score -= 10;
  if (pay) score += 3;
  if (row.viaBoard) score -= 6; // the employer's own page wins over a job-board copy
  const track = first.kind === 'water' ? (!first.town ? 'marine-national' : away <= 45 ? 'marine-local' : 'marine-chs') : TRACK[first.kind];
  return { id: makeId({ url: row.key || row.url }), title: cleanText(row.title, 110), company: cleanText(row.company, 60), location: cleanText(row.location, 70), track,
    town: first.town?.name || null, remote: first.remote, tied: first.tied, aboard, system: row.ats_type, easy, url: row.url, pay, yearly, posted, years, degree: degreeWanted(list), wants: experienceWanted(list), score: Math.max(0, Math.min(100, score)), ...(/^(?:indeed|glassdoor):/.test(row.key || '') ? { board: row.key.split(':')[0] } : {}) };
}
// Jobs the older feed already vetted (boat companies, local boards) join the radar with the same shape.
export function fromFeed(job, findTown) {
  if (NO_THANKS.test(job.title)) return null;
  const town = findTown(job.location), list = sentences(job.snippet), { pay, yearly } = payOf({}, String(job.pay || '') || String(job.snippet || ''));
  return { id: job.id, title: cleanText(job.title, 110), company: cleanText(job.company, 60), location: cleanText(job.location, 70), track: job.track, town: town?.name || null, remote: !town && Boolean(job.remote), tied: '',
    aboard: (job.flags || []).includes('live-aboard'), system: job.source, easy: false, url: job.url, pay: job.pay ? cleanText(job.pay, 40) : pay, yearly, posted: job.postedAt?.slice(0, 10) || null, years: requiredYears(job.snippet), degree: degreeWanted(list), wants: experienceWanted(list), score: job.score || 50 };
}
const plain = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function dedupe(jobs) {
  const seen = new Map();
  for (const job of [...jobs].sort((a, b) => b.score - a.score || (b.posted || '').localeCompare(a.posted || ''))) {
    const key = `${plain(job.company)}|${plain(job.title)}|${job.town || (job.remote ? 'remote' : 'far')}`;
    if (!seen.has(key)) seen.set(key, job);
  }
  return [...seen.values()];
}

// Nearest town on the radar for sources that give a point on the map instead of a clean town name.
export function nearestTown(towns, lat, lon, within = 12) {
  if (lat == null || lon == null) return '';
  let best = null;
  for (const state of ['SC', 'NC']) for (const [name, at] of Object.entries(towns[state] || {})) {
    const away = miles(at, [Number(lat), Number(lon)]);
    if (away <= within && (!best || away < best.away)) best = { away, name: `${name}, ${state}` };
  }
  return best?.name || '';
}
