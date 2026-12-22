// Product events (team AN, task AN-3). No external services: events are buffered in this browser
// (ring buffer of 500 records) and can go to any "transport" plugged in later.
// Event dictionary and funnels — docs/tracking.md. No personal data: only event type and numbers.

export const BUFFER_KEY = 'zerde-events';
export const LIMIT = 500;

let storage = null, transports = [], session = '', version = '', debug = false;

export function initAnalytics(opts = {}) {
  storage = opts.storage || null;
  version = opts.version || '';
  debug = !!opts.debug;
  session = Math.random().toString(36).slice(2, 10);
  transports = [];
  if (debug) transports.push(e => console.info('[zerde]', e.name, e.p));
}
export const addTransport = f => { transports.push(f); };

export function readEvents() {
  if (!storage) return [];
  try { const a = JSON.parse(storage.getItem(BUFFER_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

// Allowed property values: numbers, booleans and short identifier strings
const clean = p => {
  const o = {};
  for (const k in p || {}) {
    const v = p[k];
    if (typeof v === 'number' && Number.isFinite(v)) o[k] = v;
    else if (typeof v === 'boolean') o[k] = v;
    else if (typeof v === 'string' && /^[\w.:+-]{0,40}$/.test(v)) o[k] = v;
  }
  return o;
};

export function track(name, p = {}) {
  const e = { name, t: Date.now(), s: session, v: version, p: clean(p) };
  if (storage) {
    try {
      const a = readEvents(); a.push(e);
      storage.setItem(BUFFER_KEY, JSON.stringify(a.length > LIMIT ? a.slice(a.length - LIMIT) : a));
    } catch (err) { /* out of space — the event is lost, the app keeps working */ }
  }
  for (const f of transports) { try { f(e); } catch (err) { /* a transport must never break the game */ } }
  return e;
}

// Funnel: how many sessions reached each step in order. steps — event names.
export function funnel(events, steps) {
  const by = new Map();
  for (const e of events) { if (!by.has(e.s)) by.set(e.s, []); by.get(e.s).push(e); }
  const counts = steps.map(() => 0);
  for (const list of by.values()) {
    list.sort((a, b) => a.t - b.t);
    let i = 0;
    for (const e of list) if (i < steps.length && e.name === steps[i]) { counts[i]++; i++; }
  }
  return steps.map((name, i) => ({ name, n: counts[i], rate: counts[0] ? counts[i] / counts[0] : 0 }));
}

// Time from the first event `from` of a session to the first event `to` (ms) — e.g. to the first game
export function timeTo(events, from, to) {
  const by = new Map();
  for (const e of events) { if (!by.has(e.s)) by.set(e.s, []); by.get(e.s).push(e); }
  const out = [];
  for (const list of by.values()) {
    const a = list.find(e => e.name === from), b = list.find(e => e.name === to && (!a || e.t >= a.t));
    if (a && b) out.push(b.t - a.t);
  }
  return out;
}
