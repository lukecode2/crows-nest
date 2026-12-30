export const REPO = { owner: 'lukecode2', repo: 'crows-nest', branch: 'master', workflow: 'feed.yml' };
export const TRACKS = [
  { id: 'marine-local', label: 'Boats near home', short: 'Boats', color: '#0C655C' },
  { id: 'marine-chs', label: 'Boats Charleston', short: 'Charleston', color: '#1D4ED8' },
  { id: 'marine-national', label: 'Boats travel / live-aboard', short: 'Travel', color: '#5940A5' },
  { id: 'ai-web', label: 'AI & Web', short: 'AI & Web', color: '#962C7C' },
  { id: 'tech-sales', label: 'Sales', short: 'Sales', color: '#805A00' },
  { id: 'office', label: 'Office & Gov Sales', short: 'Office', color: '#36597A' },
  { id: 'quick-cash', label: 'Quick Cash', short: 'Quick Cash', color: '#A33B16' }
];
export const STAGES = [
  { id: 'dockside', label: 'Saved', hint: 'Not applied yet' },
  { id: 'castoff', label: 'Applied', hint: 'Applied' },
  { id: 'hailed', label: 'Followed up', hint: 'Followed up' },
  { id: 'boarding', label: 'Interview', hint: 'Interview' },
  { id: 'hired', label: 'Hired', hint: 'Got the job' },
  { id: 'lost', label: 'No luck', hint: 'Rejected' }
];
// The Radar page's groups. Each one covers one or more of the tracks above.
export const RADAR_GROUPS = [
  { id: 'boats', label: 'Boats & water', color: '#0C655C', tracks: ['marine-local', 'marine-chs', 'marine-national'] },
  { id: 'sales', label: 'Sales', color: '#805A00', tracks: ['tech-sales'] },
  { id: 'business', label: 'Business & office', color: '#36597A', tracks: ['office'] },
  { id: 'web', label: 'Web & design', color: '#962C7C', tracks: ['ai-web'] },
  { id: 'local', label: 'Other local', color: '#A33B16', tracks: ['quick-cash'] }
];
export const BOAT_SHOW = { name: 'Fort Lauderdale International Boat Show', start: '2026-10-28', end: '2026-11-01' };
export const DISMISS_REASONS = [
  { id: 'not-interested', label: 'Not interested' }, { id: 'too-far', label: 'Too far' },
  { id: 'pay-too-low', label: 'Pay too low' }, { id: 'needs-experience', label: 'Needs more experience' },
  { id: 'cruise', label: 'Cruise ship' }, { id: 'company', label: 'Hide this company' }, { id: 'other', label: 'Other' }
];
export const DISMISSED_ABOUT = 'Jobs Luke dismissed. Fetcher never re-shows these; AIs read this to tune filters.';
