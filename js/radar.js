// Radar maths, kept apart from the page so it can be tested without a browser.
const rad = d => d * Math.PI / 180;
export const DEFAULT_CENTER = { name: 'Myrtle Beach, SC', at: [33.689, -78.887] };
export const RANGES = [10, 25, 50, 100];
export const RINGS = { 10: [2, 5, 10], 25: [5, 10, 25], 50: [5, 15, 30, 50], 100: [10, 25, 50, 100] };
export const SWEEP_SECONDS = 8;
export function miles([a, b], [c, d]) {
  return 3959 * 2 * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));
}
export function bearing([a, b], [c, d]) {
  const y = Math.sin(rad(d - b)) * Math.cos(rad(c)), x = Math.cos(rad(a)) * Math.sin(rad(c)) - Math.sin(rad(a)) * Math.cos(rad(c)) * Math.cos(rad(d - b));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
// Square-root scale: nearby towns get more room, so they don't pile up in the middle.
export const ringRadius = (distance, range) => 100 * Math.sqrt(Math.min(distance, range) / range);
export function blips(jobs, towns, center, range) {
  const groups = new Map();
  for (const job of jobs) {
    const at = towns[job.town];
    if (!at) continue;
    if (!groups.has(job.town)) groups.set(job.town, { town: job.town, at, jobs: [] });
    groups.get(job.town).jobs.push(job);
  }
  return [...groups.values()].map(g => {
    const distance = miles(center, g.at), angle = bearing(center, g.at), r = distance < 1 ? 0 : Math.max(9, ringRadius(distance, range));
    return { ...g, distance, angle, count: g.jobs.length, x: r * Math.sin(rad(angle)), y: -r * Math.cos(rad(angle)), size: Math.min(9, 2.2 + 0.85 * Math.log2(g.jobs.length + 1)) };
  }).filter(g => g.distance <= range).sort((a, b) => b.count - a.count);
}
// Nudges crowded towns apart so every blip can be read and tapped. The centre town stays put.
export function spread(list) {
  const out = list.map(b => ({ ...b }));
  for (let pass = 0; pass < 120; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let k = i + 1; k < out.length; k++) {
      const a = out[i], b = out[k], need = a.size + b.size + 0.8;
      let dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy);
      if (gap >= need) continue;
      if (gap < 0.01) { dx = 0.7; dy = 0.7; gap = 1; }
      const push = (need - gap) / 2 + 0.02, fixedA = a.distance < 1, fixedB = b.distance < 1;
      if (!fixedA) { a.x -= dx / gap * push * (fixedB ? 2 : 1); a.y -= dy / gap * push * (fixedB ? 2 : 1); }
      if (!fixedB) { b.x += dx / gap * push * (fixedA ? 2 : 1); b.y += dy / gap * push * (fixedA ? 2 : 1); }
      moved = true;
    }
    for (const b of out) { const r = Math.hypot(b.x, b.y), max = 100 - b.size * 0.3; if (r > max) { b.x *= max / r; b.y *= max / r; } }
    if (!moved) break;
  }
  return out;
}
// Labels go to the biggest towns first; a label that would cover another one is left off (the blip still works).
export function placeLabels(list) {
  const placed = [];
  return list.map(b => {
    const name = b.town.split(',')[0], w = name.length * 2.35, right = b.x + b.size + 1.5 + w < 108;
    const box = { x1: right ? b.x + b.size + 1.5 : b.x - b.size - 1.5 - w, y1: b.y - 2.8, y2: b.y + 2.8 };
    box.x2 = box.x1 + w;
    const clash = placed.some(p => p.x1 < box.x2 && p.x2 > box.x1 && p.y1 < box.y2 && p.y2 > box.y1) ||
      list.some(o => o !== b && o.x + o.size > box.x1 && o.x - o.size < box.x2 && o.y + o.size > box.y1 && o.y - o.size < box.y2);
    if (!clash) placed.push(box);
    return { ...b, label: clash ? null : { text: name, x: right ? box.x1 : box.x2, anchor: right ? 'start' : 'end' } };
  });
}
export const SORTS = [['closest', 'Closest'], ['best', 'Best match'], ['newest', 'Newest'], ['pay', 'Highest pay'], ['easy', 'Easiest to apply'], ['company', 'Company A–Z']];
export function selectJobs(jobs, towns, center, ui) {
  const query = (ui.search || '').toLowerCase().trim();
  const withMiles = jobs.map(j => ({ ...j, miles: towns[j.town] ? miles(center, towns[j.town]) : null }));
  const matches = withMiles.filter(j => (!ui.groupTracks || ui.groupTracks.includes(j.track)) &&
    (ui.place === 'all' || ui.place === 'local' && j.miles !== null && j.miles <= ui.range || ui.place === 'remote' && j.remote || ui.place === 'away' && !j.remote && j.miles === null) &&
    (!ui.town || j.town === ui.town) && (ui.showTied || !j.tied) && (!ui.easyOnly || j.easy) && (!ui.noDegree || !j.degree || j.degree[0] === 'High school' || j.degree[1] !== 'asked for') &&
    (!ui.recent || j.posted && Date.now() - Date.parse(j.posted) < 3 * 86400000) &&
    (!query || `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(query)));
  const best = (a, b) => b.score - a.score || (b.posted || '').localeCompare(a.posted || '');
  const by = {
    closest: (a, b) => (a.miles ?? 9999) - (b.miles ?? 9999) || best(a, b), best, newest: (a, b) => (b.posted || '').localeCompare(a.posted || '') || best(a, b),
    pay: (a, b) => (b.yearly || 0) - (a.yearly || 0) || best(a, b), easy: (a, b) => b.easy - a.easy || best(a, b), company: (a, b) => a.company.localeCompare(b.company) || best(a, b)
  };
  return matches.sort(by[ui.sort] || best);
}
