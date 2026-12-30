import * as github from './github.js';
import { DISMISSED_ABOUT, STAGES, TRACKS } from './config.js';
import { feedJobToTracker, localToday, mergeTrackers, safeUrl } from './logic.js';
import { DIRECTORY_REGIONS, DIRECTORY_STATUSES } from './directory.js';
const blankTracker = () => ({ version: 1, updatedAt: '', settings: { weeklyGoal: 10, followUpDays: 7 }, jobs: [], reqs: [], directory: {} });
const blankDismissed = () => ({ about: DISMISSED_ABOUT, items: [] });
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const dateOnly = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + 'T12:00:00Z')) && new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value;
const timestamp = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && dateOnly(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
const optional = (value, key, check) => value[key] === undefined || check(value[key]);
const strings = (value, keys) => keys.every(key => optional(value, key, v => typeof v === 'string'));
const uniqueIds = items => items.every(item => object(item) && typeof item.id === 'string' && item.id.trim()) && new Set(items.map(item => item.id)).size === items.length;
export function validateTracker(value) {
  return Boolean(object(value) && value.version === 1 && Array.isArray(value.jobs) && Array.isArray(value.reqs) &&
    optional(value, 'updatedAt', at => at === '' || timestamp(at)) &&
    optional(value, 'settings', settings => object(settings) && Number.isInteger(settings.weeklyGoal) && settings.weeklyGoal >= 1 && settings.weeklyGoal <= 100 && Number.isInteger(settings.followUpDays) && settings.followUpDays > 0) &&
    uniqueIds(value.jobs) && uniqueIds(value.reqs) &&
    value.jobs.every(j => typeof j.company === 'string' && typeof j.role === 'string' &&
      STAGES.some(s => s.id === j.stage) && TRACKS.some(t => t.id === j.track) && Array.isArray(j.history) && Array.isArray(j.reqs) && j.reqs.every(id => typeof id === 'string') &&
      j.history.every(h => object(h) && STAGES.some(s => s.id === h.stage) && timestamp(h.at)) &&
      strings(j, ['location', 'link', 'pay', 'notes', 'nextAction', 'directoryId']) && optional(j, 'feedId', id => id === null || typeof id === 'string') &&
      ['dateApplied', 'lastFollowUp', 'nextDue'].every(key => optional(j, key, date => date === null || dateOnly(date))) &&
      ['createdAt', 'updatedAt'].every(key => optional(j, key, timestamp)) &&
      optional(j, 'contact', contact => object(contact) && strings(contact, ['name', 'email', 'phone']))) &&
    value.reqs.every(r => typeof r.label === 'string' && strings(r, ['note', 'unlocks', 'url']) && optional(r, 'done', done => typeof done === 'boolean') &&
      optional(r, 'updatedAt', timestamp) && optional(r, 'guidanceVersion', v => Number.isInteger(v) && v > 0)) &&
    optional(value, 'deletedJobs', deleted => object(deleted) && Object.values(deleted).every(timestamp)) &&
    optional(value, 'directory', directory => object(directory) && Object.values(directory).every(entry => object(entry) && DIRECTORY_STATUSES.some(s => s.id === entry.status) && typeof entry.note === 'string' && timestamp(entry.updatedAt))));
}
const invalidTracker = () => new Error('This tracker contains invalid fields; nothing was imported.');
function mergeDismissed(local, remote) {
  const removed = { ...remote.removed, ...local.removed };
  Object.entries(remote.removed || {}).forEach(([id, at]) => { if (at > (removed[id] || '')) removed[id] = at; });
  const items = new Map((remote.items || []).map(j => [j.id, j]));
  (local.items || []).forEach(j => { if (!items.has(j.id) || j.dismissedAt >= items.get(j.id).dismissedAt) items.set(j.id, j); });
  return { about: DISMISSED_ABOUT, items: [...items.values()].filter(j => !removed[j.id] || j.dismissedAt > removed[j.id]), ...(Object.keys(removed).length ? { removed } : {}) };
}
export function createStore(options = {}) {
  let storage = options.storage;
  if (!storage) { try { storage = globalThis.localStorage; } catch (_) { /* Private browsing can block storage. */ } }
  const sample = options.sample || false;
  const prefix = sample ? 'cn.sample.' : 'cn.';
  const read = key => { try { return storage && storage.getItem(prefix + key); } catch (_) { return null; } };
  const write = (key, value) => { try { if (!storage) throw new Error('Storage unavailable'); storage.setItem(prefix + key, value); return true; } catch (_) { state.storageError = true; return false; } };
  const parse = (text, fallback) => { try { return JSON.parse(text) || fallback; } catch (_) { return fallback; } };
  const api = options.api || github;
  const fetcher = options.fetcher || ((...args) => fetch(...args));
  let token = sample ? '' : read('token') || '';
  const state = { tracker: blankTracker(), dismissed: blankDismissed(), feed: { generatedAt: null, sources: [], jobs: [] }, directory: null, sweep: null, sync: 'local', lastVisit: read('lastVisit'), sample, loaded: false, lastSaved: null, error: '', storageError: !storage };
  try { if (!storage) throw new Error('Storage unavailable'); storage.setItem(prefix + 'probe', '1'); if (storage.removeItem) storage.removeItem(prefix + 'probe'); } catch (_) { state.storageError = true; }
  const listeners = new Set();
  const dirty = { tracker: false, dismissed: false };
  const revisions = { tracker: 0, dismissed: 0 };
  const shas = { tracker: undefined, dismissed: undefined };
  let feedPoll, pollTimer, releasePoll;
  const pause = options.pause || (ms => new Promise(resolve => { releasePoll = resolve; pollTimer = setTimeout(resolve, ms); }));
  let timer, saving = false, loading = false, disposed = false;
  const emit = () => listeners.forEach(fn => fn(state));
  const persist = () => { write('tracker', JSON.stringify(state.tracker)); write('dismissed', JSON.stringify(state.dismissed)); };
  function stamp() {
    return new Date(Math.max(Date.now(), Date.parse(state.tracker.updatedAt || '') + 1 || 0)).toISOString();
  }
  function save() {
    persist();
    clearTimeout(timer);
    if (token) { state.sync = 'saving'; timer = setTimeout(flush, 1500); }
    else state.sync = 'local';
    emit();
  }
  function changed(key) { dirty[key] = true; revisions[key]++; state.error = ''; save(); }
  async function jsonFile(path) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetcher(path, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Could not load ' + path.split('?')[0]);
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  function failed(error) {
    state.sync = !error.status || [401, 403].includes(error.status) ? 'local' : 'error';
    state.error = [401, 403].includes(error.status) ? 'Token unavailable or expired. Your changes are saved on this device.' : 'Could not sync. Your changes are saved on this device; retry in Settings.';
    persist();
    if (state.storageError) state.error = 'Could not sync. Changes are in memory only. Export before closing.';
    emit();
  }
  function mergeRemote(local, remote) { if (!validateTracker(remote)) throw invalidTracker(); return mergeTrackers(local, remote); }
  async function pull() {
    for (const key of ['tracker', 'dismissed']) {
      const file = await api.getFile(`data/${key}.json`, token);
      shas[key] = file ? file.sha : null;
      if (file) {
        const merged = key === 'tracker' ? mergeRemote(state.tracker, file.json) : mergeDismissed(state.dismissed, file.json);
        state[key] = merged;
        if (JSON.stringify(merged) !== JSON.stringify(file.json)) { dirty[key] = true; revisions[key]++; }
      } else { dirty[key] = true; revisions[key]++; }
    }
    state.sync = 'synced'; state.error = '';
    persist(); emit();
    if (dirty.tracker || dirty.dismissed) save();
  }
  async function reloadFeed() {
    try {
      const feed = await jsonFile(sample ? 'tests/app/fixtures/feed.sample.json' : 'data/feed.json?t=' + Date.now());
      if (!Array.isArray(feed.jobs) || !Array.isArray(feed.sources)) throw new Error('Invalid feed');
      if (disposed) return false;
      const newer = Date.parse(feed.generatedAt) > (Date.parse(state.feed.generatedAt) || 0);
      state.feed = feed; state.feedError = ''; if (newer && state.feedRefresh === 'waiting') state.feedRefresh = 'ready'; emit(); return newer;
    } catch (_) { state.feedError = 'Can’t reach the job list right now. Your saved jobs are still here.'; emit(); return false; }
  }
  async function refreshFeed() {
    if (feedPoll) return feedPoll;
    feedPoll = (async () => {
      await api.dispatchFeed(token);
      if (disposed) return;
      state.feedRefresh = 'waiting'; emit();
      const deadline = Date.now() + 6 * 60000;
      for (let attempt = 0; attempt < 12 && Date.now() < deadline; attempt++) {
        await pause(Math.min(30000, deadline - Date.now()));
        if (disposed) return;
        if (await reloadFeed() || state.feedRefresh === 'ready') { state.feedRefresh = 'ready'; emit(); return; }
      }
      state.feedRefresh = 'timeout'; emit();
    })();
    try { await feedPoll; } finally { feedPoll = null; }
  }
  async function load() {
    loading = true;
    let cached = parse(read('tracker'), null);
    if (!validateTracker(cached)) cached = null;
    if (cached) state.tracker = mergeTrackers(cached, blankTracker());
    const dismissed = parse(read('dismissed'), null);
    if (dismissed && Array.isArray(dismissed.items)) state.dismissed = dismissed;
    emit();
    await Promise.all([
      reloadFeed(),
      jsonFile('data/directory.json?t=' + Date.now())
        .then(directory => {
          if (!Array.isArray(directory?.employers) || !directory.employers.every(e => e &&
            ['id', 'name', 'town', 'type', 'hiringMethod', 'phone', 'email', 'url', 'tip'].every(key => typeof e[key] === 'string') &&
            DIRECTORY_REGIONS.some(r => r.id === e.region) && ['top', 'more'].includes(e.tier))) throw new Error('Invalid directory');
          state.directory = directory; state.directoryError = ''; emit();
        }).catch(() => { state.directory = null; state.directoryError = 'Your saved jobs and notes are safe. Reload to try again.'; emit(); }),
      jsonFile('data/sweep.json?t=' + Date.now())
        .then(sweep => {
          if (!Array.isArray(sweep?.items) || !(sweep.sweptAt === null || (typeof sweep.sweptAt === 'string' && Number.isFinite(Date.parse(sweep.sweptAt))))) throw new Error('Invalid sweep');
          state.sweep = sweep; emit();
        }).catch(() => { state.sweep = null; emit(); }),
      jsonFile('data/tracker.json').then(seed => {
        if (!validateTracker(seed)) throw invalidTracker();
        if (!cached) state.tracker = mergeTrackers(state.tracker, seed);
        else {
          // Ship new guidance to cached logbooks without changing personal notes or completion.
          const reqs = seed.reqs.map(req => {
            const previous = state.tracker.reqs.find(r => r.id === req.id);
            return previous && (req.guidanceVersion || 0) > (previous.guidanceVersion || 0)
              ? { ...req, done: previous.done, note: previous.note, updatedAt: stamp() } : req;
          });
          state.tracker.reqs = mergeTrackers({ reqs: state.tracker.reqs }, { reqs }).reqs;
        }
        emit();
      }).catch(() => {}),
      !token ? jsonFile('data/dismissed.json').then(publicData => { state.dismissed = mergeDismissed(state.dismissed, publicData); }).catch(() => {}) : Promise.resolve()
    ]);
    if (token) { try { await pull(); } catch (error) { failed(error); } }
    state.loaded = true; loading = false;
    write('lastVisit', new Date().toISOString());
    persist(); emit();
    if (token && (dirty.tracker || dirty.dismissed) && state.sync !== 'local' && state.sync !== 'error') save();
  }
  async function flush() {
    clearTimeout(timer);
    if (!token || disposed) { state.sync = 'local'; emit(); return; }
    if (saving || loading) { timer = setTimeout(flush, 1500); return; }
    saving = true; state.sync = 'saving'; emit();
    const activeToken = token;
    try {
      for (const key of ['tracker', 'dismissed']) {
        if (!dirty[key]) continue;
        if (shas[key] === undefined) {
          const file = await api.getFile(`data/${key}.json`, activeToken);
          shas[key] = file ? file.sha : null;
          if (file) state[key] = key === 'tracker' ? mergeRemote(state[key], file.json) : mergeDismissed(state[key], file.json);
        }
        let revision;
        for (let attempt = 0; attempt < 2; attempt++) {
          revision = revisions[key];
          const snapshot = JSON.parse(JSON.stringify(state[key]));
          try {
            shas[key] = await api.putFile(`data/${key}.json`, snapshot, shas[key], activeToken, `tracker: save ${key}`);
            if (revisions[key] === revision) dirty[key] = false;
            break;
          } catch (error) {
            if (attempt || ![409, 422].includes(error.status)) throw error;
            const remote = await api.getFile(`data/${key}.json`, activeToken);
            shas[key] = remote ? remote.sha : null;
            if (remote) state[key] = key === 'tracker' ? mergeRemote(state[key], remote.json) : mergeDismissed(state[key], remote.json);
            persist(); emit();
          }
        }
      }
      state.sync = token ? 'synced' : 'local'; state.lastSaved = new Date().toISOString(); state.error = '';
      persist(); emit();
    } catch (error) { failed(error); }
    finally { saving = false; }
    if (token && state.sync === 'synced' && (dirty.tracker || dirty.dismissed)) save();
  }
  function updateJob(id, patch) {
    const job = state.tracker.jobs.find(j => j.id === id);
    if (!job) return;
    const now = stamp();
    const previousStage = job.stage;
    Object.assign(job, patch, { id, updatedAt: now });
    if (job.stage !== previousStage) {
      job.history = [...(job.history || []), { stage: job.stage, at: now }];
      if (job.stage === 'castoff' && !job.dateApplied) job.dateApplied = localToday();
    }
    state.tracker.updatedAt = now; changed('tracker');
  }
  function addJob(fields = {}) {
    const base = feedJobToTracker({}, fields.stage || 'dockside', localToday());
    const now = stamp();
    const job = { ...base, ...fields, id: base.id, createdAt: now, updatedAt: now, history: [{ stage: fields.stage || 'dockside', at: now }] };
    if (job.stage === 'castoff' && !job.dateApplied) job.dateApplied = localToday();
    state.tracker.jobs.push(job); state.tracker.updatedAt = now; changed('tracker'); return job;
  }
  function unseen() {
    const saved = new Set(state.tracker.jobs.map(j => j.feedId).filter(Boolean));
    const dismissed = new Set(state.dismissed.items.map(j => j.id));
    const urls = new Set(state.dismissed.items.map(j => j.url).filter(Boolean));
    const companies = new Set(state.dismissed.items.filter(j => j.reason === 'company').map(j => j.company.toLowerCase()));
    return j => !saved.has(j.id) && !dismissed.has(j.id) && !urls.has(j.url) && !companies.has((j.company || '').toLowerCase());
  }
  function visibleFeed() { return state.feed.jobs.filter(unseen()); }
  // Career-page jobs: also hide a role he already applied to when it is posted under another link.
  function visibleCareers() {
    const role = (company, title) => `${company}|${title}`.toLowerCase().replace(/[^a-z0-9|]+/g, ' ').trim();
    const applied = new Set(state.tracker.jobs.filter(j => j.stage !== 'dockside').map(j => role(j.company, j.role)));
    const isUnseen = unseen();
    return (state.careers?.jobs || []).filter(j => isUnseen(j) && !state.desk?.sent.has(j.id) && !applied.has(role(j.company, j.title)));
  }
  let careersLoad, asksLoad;
  // Luke's private Apply Desk, announced by its Chrome extension. Held in memory only: this repo is public, so what he sent never goes in the tracker by itself.
  function connectDesk({ desk, applied } = {}) {
    let home; try { home = new URL(desk); } catch { return; }
    if (home.protocol !== 'http:' || !/^(?:127\.0\.0\.1|100\.\d+\.\d+\.\d+)$/.test(home.hostname)) return;
    state.desk = { home: home.origin, sent: new Set((Array.isArray(applied) ? applied : []).map(a => String(a?.id))) }; emit();
  }
  function loadCareers() {
    if (!careersLoad) careersLoad = jsonFile(sample ? 'tests/app/fixtures/careers.sample.json' : 'data/career-jobs.json').then(data => {
      if (!Array.isArray(data?.jobs) || !data.towns) throw new Error('Invalid career list');
      state.careers = data; state.careersError = ''; emit();
    }).catch(() => { careersLoad = null; state.careersError = 'Can’t load the career-page jobs right now. Reload to try again.'; emit(); });
    return careersLoad;
  }
  // What each posting asks for is a big file, so it loads the first time a card is opened.
  function loadAsks() {
    if (!asksLoad) asksLoad = jsonFile(sample ? 'tests/app/fixtures/asks.sample.json' : 'data/career-asks.json').catch(error => { asksLoad = null; throw error; });
    return asksLoad;
  }
  function directoryJob(employer) {
    return state.tracker.jobs.find(job => job.directoryId === employer.id ||
      job.company.toLowerCase() === employer.name.toLowerCase() ||
      (safeUrl(employer.url) && job.link === employer.url));
  }
  return {
    state, load, reloadFeed, refreshFeed, save, flush, updateJob, addJob, visibleFeed, visibleCareers, loadCareers, loadAsks, connectDesk, directoryJob,
    updateDirectory(id, patch) {
      const previous = state.tracker.directory[id] || { status: 'not-yet', note: '' };
      const status = patch.status === undefined ? previous.status : patch.status;
      const note = patch.note === undefined ? previous.note : patch.note;
      if (!DIRECTORY_STATUSES.some(s => s.id === status) || typeof note !== 'string') throw new Error('Invalid directory entry');
      const now = stamp();
      state.tracker.directory = { ...state.tracker.directory, [id]: { status, note, updatedAt: now } };
      state.tracker.updatedAt = now; changed('tracker');
    },
    addDirectoryJob(employer) {
      const existing = directoryJob(employer);
      if (existing) return existing;
      return addJob({ directoryId: employer.id, company: employer.name, role: employer.suggestedRole || 'Ask about deckhand / dock crew',
        track: DIRECTORY_REGIONS.find(r => r.id === employer.region).track, location: employer.town,
        link: employer.url, contact: { name: '', phone: employer.phone, email: employer.email } });
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getToken: () => token,
    async setToken(value) {
      token = sample ? '' : value.trim(); write('token', token); clearTimeout(timer);
      if (!token) { state.sync = 'local'; state.error = ''; emit(); return; }
      state.sync = 'saving'; emit();
      try { await pull(); } catch (error) { failed(error); }
    },
    async retry() { if (!token) return; try { await pull(); await flush(); } catch (error) { failed(error); } },
    markFollowedUp(id) { updateJob(id, { stage: 'hailed', lastFollowUp: localToday() }); },
    saveFeedJob(feedJob, stage) {
      if (state.tracker.jobs.some(j => j.feedId === feedJob.id)) return;
      return addJob(feedJobToTracker(feedJob, stage, localToday()));
    },
    deleteJob(id) {
      const now = stamp(); state.tracker.jobs = state.tracker.jobs.filter(j => j.id !== id);
      state.tracker.deletedJobs = { ...state.tracker.deletedJobs, [id]: now }; state.tracker.updatedAt = now; changed('tracker');
    },
    dismiss(job, reason, note = '') {
      const item = { id: job.id, title: job.title, company: job.company, location: job.location, url: job.url, source: job.source, track: job.track, reason, note, dismissedAt: new Date().toISOString() };
      state.dismissed.items = [...state.dismissed.items.filter(j => j.id !== job.id), item]; changed('dismissed');
    },
    undoDismiss(id) {
      state.dismissed.items = state.dismissed.items.filter(j => j.id !== id);
      state.dismissed.removed = { ...state.dismissed.removed, [id]: new Date().toISOString() }; changed('dismissed');
    },
    updateRequirement(id, patch) {
      const req = state.tracker.reqs.find(r => r.id === id); if (!req) return;
      const now = stamp(); Object.assign(req, patch, { id, updatedAt: now }); state.tracker.updatedAt = now; changed('tracker');
    },
    updateSettings(patch) { Object.assign(state.tracker.settings, patch); state.tracker.updatedAt = stamp(); changed('tracker'); },
    importTracker(value) {
      if (!validateTracker(value)) throw invalidTracker();
      state.tracker = mergeTrackers(state.tracker, value); state.tracker.updatedAt = stamp(); changed('tracker');
    },
    dispose() { disposed = true; clearTimeout(timer); clearTimeout(pollTimer); if (releasePoll) releasePoll(); listeners.clear(); }
  };
}
