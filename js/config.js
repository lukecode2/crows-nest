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
// Local places whose job pages a robot can't read (they refuse robots or build the page by script). Shown on the Radar page to open by hand.
export const CHECK_BY_HAND = [
  { group: 'Boats & water', links: [
    ['Morningstar Marinas', 'https://www.morningstarmarinas.com/careers/'],
    ['Safe Harbor Marinas', 'https://safeharbor.com/careers'],
    ['SC boatbuilders (Boating & Fishing Alliance)', 'https://www.scbfa.com/careers/'],
    ['SkyWheel Myrtle Beach', 'https://skywheelmb.com/employment/']] },
  { group: 'Local job boards', links: [
    ['SC Works (state job bank)', 'https://jobs.scworks.org/'],
    ['Craigslist Myrtle Beach', 'https://myrtlebeach.craigslist.org/search/jjj'],
    ['Myrtle Beach Chamber job board', 'https://myrtlebeachareachamber.mcjobboard.net/jobs']] },
  { group: 'Big local employers', links: [
    ['Coastal Carolina University', 'https://jobs.coastal.edu/postings/search'],
    ['Horry County Schools', 'https://www.horrycountyschools.net/careers'],
    ['Conway Medical Center', 'https://www.conwaymedicalcenter.com/careers/'],
    ['HTC (Horry Telephone)', 'https://www.htcinc.net/careers/'],
    ['Lowes Foods', 'https://www.lowesfoods.com/careers'],
    ['Santee Cooper', 'https://www.santeecooper.com/careers/'],
    ['Anderson Brothers Bank', 'https://www.abbank.com/about-abb/careers'],
    ['Conway National Bank', 'https://conwaynationalbank.com/about-us/employment-opportunities/'],
    ['Coastal Carolina National Bank', 'https://www.myccnb.com/about-us/careers/'],
    ['South Atlantic Bank', 'https://southatlantic.bank/careers/'],
    ['Burroughs & Chapin (Broadway at the Beach)', 'https://legacy.burroughschapin.com/career-opportunities/'],
    ['Founders golf courses', 'https://foundersgroupinternational.com/myrtle-beach-golf-jobs/'],
    ['Vacation Myrtle Beach', 'https://www.vacationmyrtlebeach.com/jobs/'],
    ['The Carolina Opry', 'https://thecarolinaopry.com/careers/'],
    ['WonderWorks', 'https://www.wonderworksonline.com/myrtle-beach/employment/'],
    ['Coast RTA', 'https://coastrta.com/career-opportunities/']] }
];
export const BOAT_SHOW = { name: 'Fort Lauderdale International Boat Show', start: '2026-10-28', end: '2026-11-01' };
export const DISMISS_REASONS = [
  { id: 'not-interested', label: 'Not interested' }, { id: 'too-far', label: 'Too far' },
  { id: 'pay-too-low', label: 'Pay too low' }, { id: 'needs-experience', label: 'Needs more experience' },
  { id: 'cruise', label: 'Cruise ship' }, { id: 'company', label: 'Hide this company' }, { id: 'other', label: 'Other' }
];
export const DISMISSED_ABOUT = 'Jobs Luke dismissed. Fetcher never re-shows these; AIs read this to tune filters.';
