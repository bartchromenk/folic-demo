// Live mode: the real Camp Manager server adds a marker to the page. Without it
// (the public demo) nothing here runs and the app uses made-up data.
export const LIVE = document.querySelector('meta[name="camp-manager"]')?.content === 'live';

export async function api(method, path, body) {
  const res = await fetch('/api/' + path, {
    method, credentials: 'same-origin', cache: 'no-store',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || 'Something went wrong. Try again.'), { status: res.status });
  return out;
}

// Saves a moment after typing stops. One timer per record, so notes never overwrite each other.
const waiting = new Map();
export function saveSoon(key, path, body, onDone) {
  clearTimeout(waiting.get(key)?.timer);
  const run = () => { waiting.delete(key); return api('POST', path, body).then(() => onDone(null), onDone); };
  waiting.set(key, { run, timer: setTimeout(run, 700) });
}
export const flushSaves = () => Promise.all([...waiting.values()].map((w) => { clearTimeout(w.timer); return w.run(); }));
export const isSaving = () => waiting.size > 0;
