import { RADAR_GROUPS, CHECK_BY_HAND } from '../config.js';
import { safeUrl } from '../logic.js';
import { h, button, pageHeading, empty, toast, field, trackChip } from '../ui.js';
import { DEFAULT_CENTER, RANGES, RINGS, SWEEP_SECONDS, SORTS, blips, placeLabels, ringRadius, selectJobs, spread } from '../radar.js';
const NS = 'http://www.w3.org/2000/svg', PAGE = 30, KEY = 'cn.radar.center';
const svg = (tag, attrs = {}, ...children) => {
  const el = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => v !== null && el.setAttribute(k, v));
  children.flat().forEach(c => c && el.append(c)); return el;
};
const defaults = () => ({ mode: 'radar', range: 60, group: 'all', place: 'local', sort: 'closest', search: '', town: null, limit: PAGE, showTied: false, easyOnly: false, noDegree: false, recent: false });
// The spot stays on this device only. It is never saved to GitHub.
function savedCenter() { try { const c = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(c?.at) && c.at.every(Number.isFinite) ? c : DEFAULT_CENTER; } catch (_) { return DEFAULT_CENTER; } }
const since = date => { const d = Math.floor((Date.now() - Date.parse(date)) / 86400000); return d <= 0 ? 'Posted today' : d === 1 ? 'Posted yesterday' : `Posted ${d} days ago`; };

export function radar(store, viewState, rerender) {
  const ui = viewState.radar || (viewState.radar = { ...defaults(), center: savedCenter() });
  if (!store.state.careers) {
    if (!store.state.careersError) store.loadCareers();
    return h('div', { class: 'view radar-view' }, pageHeading('RADAR', 'Jobs around you', 'Straight from company career pages.'),
      store.state.careersError ? empty('◎', 'Radar is down', store.state.careersError) : h('p', { class: 'loading', role: 'status' }, 'Warming up the radar…'));
  }
  const { towns, generatedAt } = store.state.careers, jobs = store.visibleCareers();
  ui.groupTracks = RADAR_GROUPS.find(g => g.id === ui.group)?.tracks || null;
  const set = patch => { Object.assign(ui, { limit: PAGE }, patch); rerender(); };
  const setCenter = center => { try { localStorage.setItem(KEY, JSON.stringify(center)); } catch (_) { /* private browsing */ } set({ center, town: null }); };
  const counted = patch => selectJobs(jobs, towns, ui.center.at, { ...ui, town: null, ...patch }).length;

  const modes = h('div', { class: 'segmented', role: 'group', 'aria-label': 'View' }, ...[['radar', '◎ Radar'], ['list', '☰ List']].map(([id, label]) =>
    button(label, () => set(id === 'radar' ? { mode: id, place: 'local', sort: 'closest', town: null } : { mode: id }), ui.mode === id ? 'selected' : '', { 'aria-pressed': ui.mode === id })));
  const groups = h('div', { class: 'filter-chips', 'aria-label': 'Kind of job' }, ...[{ id: 'all', label: 'All', tracks: null }, ...RADAR_GROUPS].map(g => {
    const chip = button('', () => set({ group: g.id, town: null }), 'filter-chip ' + (ui.group === g.id ? 'selected' : ''), { 'aria-pressed': ui.group === g.id });
    chip.append(h('span', {}, g.label), h('span', { class: 'chip-count' }, counted({ groupTracks: g.tracks }).toLocaleString())); return chip;
  }));
  const places = h('div', { class: 'segmented place-tabs', role: 'group', 'aria-label': 'Where' }, ...[['local', `Within ${ui.range} mi`], ['remote', 'Remote'], ['away', 'Boats elsewhere'], ['all', 'Everything']].map(([id, label]) =>
    button(`${label} · ${counted({ place: id }).toLocaleString()}`, () => set({ place: id, town: null, mode: id === 'local' ? ui.mode : 'list', sort: id === 'local' ? 'closest' : ui.sort === 'closest' ? 'best' : ui.sort }), ui.place === id ? 'selected' : '', { 'aria-pressed': ui.place === id })));
  const townNames = Object.keys(towns).sort();
  const spot = h('select', { onChange: e => { if (towns[e.target.value]) setCenter({ name: e.target.value, at: towns[e.target.value] }); } },
    !towns[ui.center.name] && h('option', { value: '', selected: true }, ui.center.name), ...townNames.map(n => h('option', { value: n, selected: n === ui.center.name }, n)));
  const locate = button('⌖ Use my location', () => {
    if (!navigator.geolocation) { toast('This browser can’t share a location. Pick a town instead.'); return; }
    locate.disabled = true; locate.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(p => { toast('Radar centered on you.'); setCenter({ name: 'My location', at: [p.coords.latitude, p.coords.longitude] }); },
      () => { locate.disabled = false; locate.textContent = '⌖ Use my location'; toast('Couldn’t get your location. Pick a town instead.'); }, { timeout: 10000, maximumAge: 600000 });
  }, 'button secondary small-button');
  const range = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Range' }, ...RANGES.map(r => button(`${r} mi`, () => set({ range: r, town: null }), ui.range === r ? 'selected' : '', { 'aria-pressed': ui.range === r })));

  function scope() {
    const list = placeLabels(spread(blips(selectJobs(jobs, towns, ui.center.at, { ...ui, town: null, place: 'local' }), towns, ui.center.at, ui.range)));
    const colorOf = b => { const n = {}; b.jobs.forEach(j => { const g = RADAR_GROUPS.find(x => x.tracks.includes(j.track)); n[g.id] = (n[g.id] || 0) + 1; }); return RADAR_GROUPS.find(g => g.id === Object.entries(n).sort((a, c) => c[1] - a[1])[0][0]).color; };
    const pick = b => () => set({ town: ui.town === b.town ? null : b.town });
    const chart = svg('svg', { viewBox: '-112 -112 224 224', class: 'scope-chart', role: 'group', 'aria-label': `Radar: towns with jobs within ${ui.range} miles of ${ui.center.name}` },
      svg('circle', { r: 100, class: 'scope-face' }),
      RINGS[ui.range].map(m => [svg('circle', { r: ringRadius(m, ui.range), class: 'scope-ring' }), Object.assign(svg('text', { x: 0, y: ringRadius(m, ui.range) - 1.6, class: 'scope-miles', 'text-anchor': 'middle' }), { textContent: `${m} mi` })]).flat(),
      svg('path', { d: 'M0-100V100M-100 0H100', class: 'scope-cross' }),
      [['N', 0, -103.5], ['E', 106, 1.8], ['S', 0, 108.5], ['W', -106, 1.8]].map(([t, x, y]) => Object.assign(svg('text', { x, y, class: 'scope-compass', 'text-anchor': 'middle' }), { textContent: t })),
      list.map(b => {
        const g = svg('g', { class: 'blip' + (ui.town === b.town ? ' chosen' : '') + (b.distance < 1 ? ' here' : ''), tabindex: 0, role: 'button', 'aria-pressed': String(ui.town === b.town), 'aria-label': `${b.town}: ${b.count} ${b.count === 1 ? 'job' : 'jobs'}, ${Math.round(b.distance)} miles away`, style: `--blip:${colorOf(b)};--delay:${(b.angle / 360 * SWEEP_SECONDS - SWEEP_SECONDS).toFixed(2)}s` },
          svg('circle', { cx: b.x, cy: b.y, r: Math.max(7, b.size + 2), class: 'blip-hit' }), svg('circle', { cx: b.x, cy: b.y, r: b.size, class: 'blip-ping' }), svg('circle', { cx: b.x, cy: b.y, r: b.size, class: 'blip-dot' }),
          b.size > 4.4 && Object.assign(svg('text', { x: b.x, y: b.y + 1.5, class: 'blip-count', 'text-anchor': 'middle' }), { textContent: b.count }),
          b.label && Object.assign(svg('text', { x: b.label.x, y: b.y + 1.5, class: 'blip-name', 'text-anchor': b.label.anchor }), { textContent: b.label.text }));
        g.addEventListener('click', pick(b));
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(b)(); } });
        return g;
      }),
      !list.some(b => b.distance < 1) && svg('circle', { r: 1.8, class: 'scope-you' }));
    return h('div', { class: 'scope' }, h('div', { class: 'scope-sweep', 'aria-hidden': 'true', style: { 'animation-duration': SWEEP_SECONDS + 's', 'animation-delay': `-${(Date.now() / 1000 % SWEEP_SECONDS).toFixed(2)}s` } }), chart);
  }

  function card(job) {
    const link = safeUrl(job.url);
    const facts = [job.miles !== null ? job.miles < 1 ? job.town : `About ${Math.round(job.miles)} mi · ${job.town}` : job.remote ? (job.tied ? `Remote, but lists ${job.tied}` : 'Remote') : job.location, job.posted && since(job.posted)].filter(Boolean).join(' · ');
    const degree = job.degree ? `${job.degree[0]} (${job.degree[1]})` : 'None listed', years = job.years ? `${job.years}+ years` : 'No years listed';
    const more = h('div', { class: 'asks-more', hidden: true });
    const toggle = button('Read what they ask for', async () => {
      if (!more.hidden) { more.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.textContent = 'Read what they ask for'; return; }
      toggle.textContent = 'Loading…';
      try {
        const asks = (await store.loadAsks())[job.id] || { d: '', x: [] };
        more.replaceChildren(asks.d && h('p', {}, h('strong', {}, 'Degree: '), asks.d) || '', ...(asks.x.length ? [h('strong', {}, 'Experience:'), h('ul', {}, ...asks.x.map(x => h('li', {}, x)))] : []), !asks.d && !asks.x.length ? h('p', {}, 'The posting doesn’t spell it out. Open it to check.') : '');
        more.hidden = false; toggle.setAttribute('aria-expanded', 'true'); toggle.textContent = 'Hide';
      } catch (_) { toggle.textContent = 'Read what they ask for'; toast('Couldn’t load that. Try again.'); }
    }, 'button text-button small asks-toggle', { 'aria-expanded': 'false' });
    const save = stage => () => { store.saveFeedJob({ ...job, flags: [] }, stage); toast(stage === 'castoff' ? 'Applied. Counted toward this week.' : 'Saved to My Jobs.'); };
    return h('article', { class: 'job-card radar-card' }, h('div', { class: 'section-top card-top' }, trackChip(job.track), h('span', { class: 'card-badges' }, job.aboard && h('span', { class: 'new-badge' }, 'LIVE ABOARD'), job.easy && h('span', { class: 'new-badge' }, 'USUALLY NO ACCOUNT'))),
      h('h2', {}, link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, job.title, h('span', { class: 'external-arrow', 'aria-hidden': 'true' }, '↗')) : job.title), h('p', { class: 'job-company' }, job.company), h('p', { class: 'muted small' }, facts), job.pay && h('p', { class: 'job-pay' }, job.pay),
      h('dl', { class: 'asks' }, h('div', {}, h('dt', {}, 'Degree they want'), h('dd', {}, degree)), h('div', {}, h('dt', {}, 'Experience they want'), h('dd', {}, years))), toggle, more,
      h('div', { class: 'card-actions' }, store.state.desk && h('a', { class: 'button primary', href: `${store.state.desk.home}/#job=${encodeURIComponent(job.id)}`, target: '_blank', rel: 'noopener' }, 'Apply'),
        link && h('a', { class: `button ${store.state.desk ? 'secondary' : 'primary'}`, href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open'), button('I applied', save('castoff'), 'button secondary'), button('Save', save('dockside'), 'button secondary'),
        button('Not for me', () => { store.dismiss(job, 'not-interested'); toast('Job hidden.', { label: 'Undo', run: () => store.undoDismiss(job.id) }); }, 'button quiet')));
  }

  const found = selectJobs(jobs, towns, ui.center.at, ui);
  const check = (label, key) => h('label', { class: 'check-label new-toggle' }, h('input', { type: 'checkbox', checked: ui[key], onChange: e => set({ [key]: e.target.checked }) }), label);
  let typing;
  const search = h('input', { type: 'search', placeholder: 'Job, company or town…', value: ui.search, onInput: e => { ui.search = e.target.value; clearTimeout(typing); typing = setTimeout(() => set({}), 250); } });
  const sort = h('select', { onChange: e => set({ sort: e.target.value }) }, ...SORTS.map(([id, label]) => h('option', { value: id, selected: ui.sort === id }, label)));
  const where = ui.town ? `in ${ui.town}` : ui.place === 'local' ? `within ${ui.range} miles of ${ui.center.name === 'My location' ? 'you' : ui.center.name}` : ui.place === 'remote' ? 'you can do remotely' : ui.place === 'away' ? 'on boats elsewhere' : 'in total';
  const count = h('p', { class: 'results-count radar-count', role: 'status' }, `${found.length.toLocaleString()} ${found.length === 1 ? 'job' : 'jobs'} ${where}`, ui.town && button('Show all towns', () => set({ town: null }), 'button text-button small'));
  return h('div', { class: 'view radar-view' }, pageHeading('RADAR', 'Jobs around you', `Straight from company career pages. Updated ${new Date(generatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.`, modes),
    places, groups,
    ui.mode === 'radar' && h('section', { class: 'radar-panel', 'aria-label': 'Radar' }, h('div', { class: 'radar-controls' }, field('Center on', spot), locate, range), scope(), h('p', { class: 'muted small radar-hint' }, 'Tap a town to see its jobs. Bigger dot, more jobs. Remote jobs are in their own tab.')),
    h('div', { class: 'search-row' }, field('Search', search, 'search-field'), field('Sort by', sort), check('Posted in the last 3 days', 'recent'), check('Usually no account needed', 'easyOnly'), check('No firm degree requirement', 'noDegree'), check('Include remote jobs tied to another state', 'showTied')),
    count, h('div', { class: 'feed-grid' }, ...found.slice(0, ui.limit).map(card), !found.length && empty('◎', 'Nothing on this heading', 'Widen the range or clear a filter.')),
    found.length > ui.limit && button(`Show ${Math.min(PAGE, found.length - ui.limit)} more`, () => { ui.limit += PAGE; rerender(); }, 'button secondary show-more'),
    h('details', { class: 'by-hand' }, h('summary', {}, `Local places to check by hand (${CHECK_BY_HAND.reduce((n, g) => n + g.links.length, 0)})`), h('p', { class: 'muted small' }, 'Their sites don’t let a robot read the jobs, so open these yourself about once a week.'),
      h('div', { class: 'by-hand-groups' }, ...CHECK_BY_HAND.map(g => h('div', {}, h('h3', {}, g.group), h('ul', {}, ...g.links.map(([name, url]) => h('li', {}, h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, name)))))))));
}
