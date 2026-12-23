// Camp Manager server: staff sign-in, the read-only link to folic.ca, and the
// few things staff write here (notes and the contact list).
//
// Guest records are held in memory only and fetched again after a restart.
// The disk holds staff accounts, notes and contacts, nothing else.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import { mapSnapshot } from './map.mjs';
import { summaryEnabled, writeSummary } from './summary.mjs';

const scrypt = promisify(scryptCb);
const { PORT = 10000, FOLIC_URL = 'https://folic.ca', FOLIC_KEY = '', SETUP_CODE = '', CAMP_USERNAME = 'campmanager', CAMP_PASSWORD = '', DATA_DIR = './data', INSECURE_LOCAL = '' } = process.env;
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const STORE = path.join(DATA_DIR, 'store.json');
const SYNC_EVERY = 5 * 60e3, SYNC_STALE = 60e3, SESSION_MS = 12 * 3600e3, INVITE_MS = 7 * 864e5, MIN_PASSWORD = 12;
const local = INSECURE_LOCAL === '1'; // plain http on this computer, for testing only

const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const cleanEmail = (s) => String(s || '').trim().toLowerCase();
const str = (s, max) => String(s ?? '').slice(0, max);

// ── Saved on disk ──────────────────────────────────────────────────────────
fs.mkdirSync(DATA_DIR, { recursive: true });
const EMPTY = { users: [], sessions: {}, invites: {}, bookingNotes: {}, memberNotes: {}, contacts: null };
// A damaged file must stop the server. Starting empty would reopen first-time setup.
const store = fs.existsSync(STORE) ? { ...EMPTY, ...JSON.parse(fs.readFileSync(STORE, 'utf8')) } : EMPTY;
function save() {
  const tmp = STORE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store), { mode: 0o600 });
  fs.renameSync(tmp, STORE);
}

// ── folic.ca, read only ────────────────────────────────────────────────────
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
let snapshot = null, syncedAt = 0, syncError = FOLIC_KEY ? '' : 'The connection key has not been added yet.', running = null;

async function pull() {
  const res = await fetch(FOLIC_URL.replace(/\/$/, '') + '/wp-json/pdm-crm/v1/snapshot?t=' + Date.now(), {
    headers: { 'X-FOLIC-Key': FOLIC_KEY, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(45e3),
  });
  if (res.status === 401) throw new Error('folic.ca refused the connection key.');
  if (res.status === 404) throw new Error('folic.ca does not have the Camp Manager connection installed.');
  if (!res.ok) throw new Error('folic.ca answered with error ' + res.status + '.');
  const body = await res.json().catch(() => null);
  if (!body?.ok || !Array.isArray(body.bookings) || !Array.isArray(body.resources)) throw new Error('folic.ca sent an answer that could not be read.');
  mapSnapshot(body, today()); // must be usable before it replaces the last good copy
  snapshot = body; syncedAt = Date.now(); syncError = '';
}
function sync() {
  if (!FOLIC_KEY) return Promise.resolve();
  running ||= pull()
    .catch((e) => { syncError = /^folic\.ca/.test(e.message) ? e.message : 'folic.ca could not be reached.'; console.error('sync failed:', e.message); })
    .finally(() => { running = null; });
  return running;
}

// ── Changes sent to folic.ca ─────────────────────────────────────────────
// Each one runs the plugin's own code on folic.ca (same emails, same card
// charges), then Camp Manager reads the bookings again so every screen agrees.
const ACTIONS = new Set(['approve', 'mark_paid', 'pending', 'rejected', 'cancelled', 'edit', 'delete', 'record_payment', 'remind']);
const PAY_METHODS = new Set(['etransfer', 'card_terminal', 'cheque', 'cash', 'other']);
const busy = new Set(); // one change at a time per booking: a double tap must not charge twice
async function change(body, me) {
  const id = Number(body.id), action = String(body.action || '');
  if (!Number.isInteger(id) || id <= 0 || !ACTIONS.has(action)) throw new Stop(400, 'That change is not possible.');
  if (action === 'delete' && !me.admin) throw new Stop(403, 'Only an administrator can delete a booking.');
  if (!FOLIC_KEY) throw new Stop(503, 'The connection key has not been added yet.');
  if (busy.has(id)) throw new Stop(409, 'Booking #' + id + ' is already being changed. Wait a moment.');
  busy.add(id);
  try {
    const send = { id, action, by: me.name };
    if (action === 'approve') send.payment = body.payment === 'received' ? 'received' : 'later';
    if (action === 'edit') send.fields = body.fields && typeof body.fields === 'object' ? body.fields : {};
    if (action === 'record_payment') {
      const amount = Math.round(Number(body.amount) * 100) / 100;
      if (!(amount > 0) || amount > 1e6) throw new Stop(400, 'Enter the amount that was received.');
      Object.assign(send, {
        amount, method: PAY_METHODS.has(body.method) ? body.method : 'other',
        date: /^\d{4}-\d\d-\d\d$/.test(body.date || '') ? body.date : today(), note: str(body.note, 200), notify: body.notify !== false,
      });
    }
    let res;
    try {
      res = await fetch(FOLIC_URL.replace(/\/$/, '') + '/wp-json/pdm-crm/v1/booking', {
        method: 'POST', headers: { 'X-FOLIC-Key': FOLIC_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(send), redirect: 'error', signal: AbortSignal.timeout(60e3),
      });
    } catch (e) {
      // It may still have gone through: read folic.ca again before anyone tries twice.
      await fresh();
      throw new Stop(502, 'folic.ca did not answer. Check the booking before trying again.');
    }
    const out = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Stop(502, 'folic.ca refused the connection key.');
    if (res.status === 403) throw new Stop(403, 'Changes from Camp Manager are turned off on folic.ca. An administrator can turn them on in WordPress under Booking Calendar, Camp Manager.');
    if (res.status === 404 && out.code === 'rest_no_route') throw new Stop(502, 'folic.ca needs Booking Calendar 1.78.0 or later to take changes from Camp Manager.');
    if (res.status === 400 && out.error === 'Unknown change.') throw new Stop(502, 'folic.ca needs Booking Calendar 1.80.0 or later to record payments and send reminders.');
    if (!res.ok) { await fresh(); throw new Stop(res.status === 404 ? 404 : 400, out.error || out.message || 'folic.ca did not make the change.'); }
    console.log(`change by ${me.email}: #${id} ${action} -> ${out.code}`);
    await fresh();
    return { ok: out.ok !== false, code: out.code, error: out.error || '', data: dataNow() };
  } finally { busy.delete(id); }
}
// A read already under way may have started before the change, so wait for it and read again.
async function fresh() { if (running) await running; await sync(); }

// ── Sign-in ────────────────────────────────────────────────────────────────
const hashPassword = async (password, salt = randomBytes(16).toString('hex')) =>
  salt + ':' + (await scrypt(password, salt, 64, { N: 16384, r: 8, p: 5 })).toString('hex');
const checkPassword = async (password, saved) => same(await hashPassword(password, saved.split(':')[0]), saved);
const DUMMY = await hashPassword(randomBytes(16).toString('hex'));

// The shared staff sign-in. The password lives only in the server settings (CAMP_PASSWORD),
// never in this public code. While it is set, the account is kept in place at every start,
// so there is no first-time setup.
const SHARED_ID = 'shared-login';
if (CAMP_PASSWORD) {
  const name = cleanEmail(CAMP_USERNAME) || 'campmanager';
  let shared = store.users.find((u) => u.id === SHARED_ID);
  if (!shared) { shared = { id: SHARED_ID, name: 'Camp Manager', email: name, admin: true, password: null }; store.users.push(shared); }
  if (shared.email !== name || !shared.password || !(await checkPassword(CAMP_PASSWORD, shared.password))) {
    shared.email = name; shared.admin = true; shared.password = await hashPassword(CAMP_PASSWORD);
    for (const [k, v] of Object.entries(store.sessions)) if (v.user === SHARED_ID) delete store.sessions[k];
  }
  save();
}

const fails = new Map(); // too many wrong passwords: wait 15 minutes
const blocked = (key) => { const f = fails.get(key); if (f && f.until < Date.now()) { fails.delete(key); return false; } return !!f && f.n >= (key.startsWith('ip:') ? 30 : key.startsWith('account:') ? 60 : 8); };
const fail = (key) => { const f = fails.get(key) || { n: 0 }; fails.set(key, { n: f.n + 1, until: Date.now() + 15 * 60e3 }); };
// Render puts the real visitor address first in this header.
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();

const COOKIE = local ? 'cm_session' : '__Host-cm_session';
const cookie = (value, age) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${local ? '' : '; Secure'}`;
const tokenOf = (req) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || '';
function userOf(req) {
  const token = tokenOf(req);
  const s = token && store.sessions[sha(token)];
  if (!s || s.until < Date.now()) return null;
  return store.users.find((u) => u.id === s.user) || null;
}
function startSession(user) {
  const token = randomBytes(32).toString('base64url');
  for (const [k, s] of Object.entries(store.sessions)) if (s.until < Date.now()) delete store.sessions[k];
  store.sessions[sha(token)] = { user: user.id, until: Date.now() + SESSION_MS };
  save();
  return { 'Set-Cookie': cookie(token, SESSION_MS / 1000) };
}
const endSessions = (id) => { for (const [k, s] of Object.entries(store.sessions)) if (s.user === id) delete store.sessions[k]; };
function makeInvite(user) {
  const token = randomBytes(32).toString('base64url');
  for (const [k, i] of Object.entries(store.invites)) if (i.user === user.id || i.until < Date.now()) delete store.invites[k];
  store.invites[sha(token)] = { user: user.id, until: Date.now() + INVITE_MS };
  return token;
}

// ── Web requests ───────────────────────────────────────────────────────────
class Stop extends Error { constructor(status, message) { super(message); this.status = status; } }
const PUBLIC = {
  'GET /api/me': (req) => {
    const u = userOf(req);
    return { user: u && { name: u.name, email: u.email, admin: u.admin }, needsSetup: store.users.length === 0 };
  },
  'POST /api/setup': async (req, body) => {
    const ip = 'ip:' + ipOf(req);
    if (store.users.length) throw new Stop(403, 'Setup is already finished.');
    if (blocked(ip)) throw new Stop(429, 'Too many tries. Wait 15 minutes.');
    if (SETUP_CODE.length < 12 || !same(body.code || '', SETUP_CODE)) { fail(ip); throw new Stop(403, 'That setup code is not right.'); }
    const password = await hashPassword(needPassword(body.password));
    if (store.users.length) throw new Stop(403, 'Setup is already finished.');
    const user = { id: randomBytes(8).toString('hex'), name: needName(body.name), email: needEmail(body.email), admin: true, password };
    store.users.push(user);
    return { headers: startSession(user), body: { ok: true } };
  },
  'POST /api/login': async (req, body) => {
    const email = cleanEmail(body.email), ip = 'ip:' + ipOf(req), key = 'user:' + email + '|' + ip, account = 'account:' + email;
    if (blocked(ip) || blocked(key) || blocked(account)) throw new Stop(429, 'Too many tries. Wait 15 minutes, then try again.');
    const user = store.users.find((u) => u.email === email && u.password);
    const ok = await checkPassword(str(body.password, 200), user?.password || DUMMY);
    if (!user || !ok) { fail(ip); fail(key); fail(account); throw new Stop(401, 'That username and password do not match.'); }
    fails.delete(key);
    return { headers: startSession(user), body: { ok: true } };
  },
  'POST /api/accept': async (req, body) => {
    const key = sha(body.token || '');
    const find = () => { const i = store.invites[key]; return i && i.until > Date.now() && store.users.find((u) => u.id === i.user); };
    if (!find()) throw new Stop(403, 'This link has expired or was already used. Ask for a new one.');
    const password = await hashPassword(needPassword(body.password));
    const user = find();
    if (!user) throw new Stop(403, 'This link has expired or was already used. Ask for a new one.');
    user.password = password;
    delete store.invites[key];
    endSessions(user.id);
    return { headers: startSession(user), body: { ok: true } };
  },
  'POST /api/logout': (req) => {
    delete store.sessions[sha(tokenOf(req))]; save();
    return { headers: { 'Set-Cookie': cookie('', 0) }, body: { ok: true } };
  },
};
async function summary(force) {
  if (!summaryEnabled()) return { off: true };
  try {
    return await writeSummary(dataNow(), { force });
  } catch (e) {
    if (e instanceof Stop) throw e;
    console.error('summary failed:', e.message);
    const why = e instanceof Anthropic.AuthenticationError ? 'The Claude key on the server is not working.'
      : e instanceof Anthropic.RateLimitError ? 'Claude is busy. Try again in a minute.'
      : e instanceof Anthropic.APIError ? 'Claude could not be reached.'
      : e.message;
    throw new Stop(503, why);
  }
}
const PRIVATE = {
  'GET /api/data': async () => {
    if (!snapshot || Date.now() - syncedAt > SYNC_EVERY) await sync();
    return dataNow();
  },
  'POST /api/sync': async () => { if (Date.now() - syncedAt > SYNC_STALE / 4) await sync(); return dataNow(); },
  'GET /api/summary': (req) => summary(false),
  // The Refresh button: read folic.ca again, then have Claude write a new one.
  'POST /api/summary': async () => {
    if (summaryEnabled() && Date.now() - syncedAt > SYNC_STALE / 4) await sync();
    return summary(true);
  },
  'POST /api/booking': (req, body, me) => change(body, me),
  'POST /api/notes': (req, body) => {
    const notes = { booking: store.bookingNotes, member: store.memberNotes }[body.kind];
    const id = str(body.id, 40);
    const known = snapshot && (body.kind === 'booking' ? snapshot.bookings.some((b) => String(b.id) === id) : /^[0-9a-f]{16}$/.test(id));
    if (!notes || !known) throw new Stop(400, 'That record was not found.');
    const note = str(body.text, 4000);
    if (note.trim()) notes[id] = note; else delete notes[id];
    save();
    return { ok: true };
  },
  'POST /api/contacts': (req, body) => {
    if (!Array.isArray(body.contacts) || body.contacts.length > 10) throw new Stop(400, 'The contact list could not be saved.');
    store.contacts = body.contacts.map((c, i) => ({ id: Number(c.id) || i + 1, role: str(c.role, 60), name: str(c.name, 60), email: str(c.email, 60), phone: str(c.phone, 60) }));
    save();
    return { ok: true };
  },
};
const ADMIN = {
  'GET /api/team': () => ({ team: store.users.map((u) => ({ id: u.id, name: u.name, email: u.email, admin: u.admin, ready: !!u.password })) }),
  'POST /api/team/add': (req, body) => {
    const email = needEmail(body.email);
    if (store.users.some((u) => u.email === email)) throw new Stop(400, 'That person already has an account.');
    const user = { id: randomBytes(8).toString('hex'), name: needName(body.name), email, admin: body.admin === true, password: null };
    store.users.push(user);
    const token = makeInvite(user); save();
    return { token };
  },
  'POST /api/team/link': (req, body) => { const token = makeInvite(needUser(body.id)); save(); return { token }; },
  'POST /api/team/remove': (req, body, me) => {
    const user = needUser(body.id);
    if (user.id === me.id) throw new Stop(400, 'You cannot remove your own account.');
    store.users = store.users.filter((u) => u !== user);
    for (const [k, i] of Object.entries(store.invites)) if (i.user === user.id) delete store.invites[k];
    endSessions(user.id); save();
    return { ok: true };
  },
};
function needUser(id) { const u = store.users.find((x) => x.id === id); if (!u) throw new Stop(400, 'That account was not found.'); return u; }
function needName(v) { const s = str(v, 80).trim(); if (!s) throw new Stop(400, 'Type a name.'); return s; }
function needEmail(v) { const s = cleanEmail(v); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 120) throw new Stop(400, 'Type a full email address.'); return s; }
function needPassword(v) { const s = String(v || ''); if (s.length < MIN_PASSWORD || s.length > 200) throw new Stop(400, 'Use a password of at least ' + MIN_PASSWORD + ' characters.'); return s; }

function dataNow() {
  if (!snapshot) throw new Stop(503, syncError || 'Still loading from folic.ca.');
  const day = today();
  const d = mapSnapshot(snapshot, day);
  for (const b of d.bookings) b.notes = store.bookingNotes[b.id] || '';
  for (const m of d.members) m.notes = store.memberNotes[m.id] || '';
  return { ...d, contacts: store.contacts, today: day, syncedAt, syncError };
}

const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow',
  ...(local ? {} : { 'Strict-Transport-Security': 'max-age=31536000' }),
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.ico': 'image/x-icon' };
const send = (res, status, body, headers = {}) => { res.writeHead(status, { ...HEADERS, 'Cache-Control': 'no-store', 'Content-Type': 'application/json', ...headers }); res.end(body); };

async function readBody(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Stop(415, 'Not accepted.');
  let size = 0; const parts = [];
  for await (const part of req) { size += part.length; if (size > 100e3) throw new Stop(413, 'Too large.'); parts.push(part); }
  let body; try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch (e) { throw new Stop(400, 'Not readable.'); }
  if (!body || typeof body !== 'object') throw new Stop(400, 'Not readable.');
  return body;
}

// The same pages as the public demo, told here to use the real sign-in and data.
const index = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8').replace('<head>', '<head>\n    <meta name="camp-manager" content="live" />');

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') return send(res, 200, '{"ok":true}');
    if (url.pathname.startsWith('/api/')) {
      const name = req.method + ' ' + url.pathname;
      const run = PUBLIC[name] || PRIVATE[name] || ADMIN[name];
      if (!run) throw new Stop(404, 'Not found.');
      if (req.method === 'POST' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new Stop(403, 'Not allowed.');
      const me = userOf(req);
      if (!PUBLIC[name] && !me) throw new Stop(401, 'Please sign in.');
      if (ADMIN[name] && !me.admin) throw new Stop(403, 'Only an administrator can do that.');
      const out = await run(req, req.method === 'POST' ? await readBody(req) : null, me);
      return out.headers ? send(res, 200, JSON.stringify(out.body), out.headers) : send(res, 200, JSON.stringify(out));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Stop(405, 'Not accepted.');
    const file = path.join(DIST, path.normalize(decodeURIComponent(url.pathname)));
    if (file.startsWith(DIST + path.sep) && path.basename(file) !== 'index.html' && fs.existsSync(file) && fs.statSync(file).isFile()) {
      const forever = url.pathname.startsWith('/assets/');
      res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': forever ? 'public, max-age=31536000, immutable' : 'public, max-age=300' });
      return fs.createReadStream(file).pipe(res);
    }
    return send(res, 200, index, { 'Content-Type': TYPES['.html'] });
  } catch (e) {
    if (!(e instanceof Stop)) console.error(e);
    if (!res.headersSent) send(res, e.status || 500, JSON.stringify({ error: e instanceof Stop ? e.message : 'Something went wrong. Try again.' }));
  }
});
server.listen(PORT, local ? '127.0.0.1' : '0.0.0.0', () => console.log('Camp Manager is running on port ' + PORT));
sync();
setInterval(sync, SYNC_EVERY).unref();
