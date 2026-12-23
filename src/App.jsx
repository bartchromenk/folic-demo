import React, { useEffect, useMemo, useState } from 'react';
import { buildSampleData, sampleContacts, TODAY, fmtLong } from './data.js';
import Dashboard from './views/Dashboard.jsx';
import Bookings from './views/Bookings.jsx';
import CalendarView from './views/CalendarView.jsx';
import Members from './views/Members.jsx';
import Storage from './views/Storage.jsx';
import Money, { PayDrawer } from './views/Money.jsx';
import DaySheet from './views/DaySheet.jsx';
import { buildAccounts } from './money.js';
import Rates from './views/Rates.jsx';
import Forms from './views/Forms.jsx';
import Contacts from './views/Contacts.jsx';
import Help from './views/Help.jsx';
import Team from './views/Team.jsx';
import { LIVE, api, saveSoon, flushSaves, isSaving } from './live.js';
import { PRICE_DEFAULTS, loadPrices, savePrices } from './prices.js';
import { BookingDrawer, MemberDrawer } from './views/Drawers.jsx';
import Palette from './views/Palette.jsx';
import Login from './views/Login.jsx';
import { downloadCsv } from './views/ui.jsx';
import { SEASON, categoryOf, resourceById, STATUS_LABEL, PAY_LABEL } from './data.js';

const STORE_KEY = 'folic-crm-sample-v2';
const SESSION_KEY = 'folic-crm-demo-signed-in';
const viewFromHash = () => window.location.hash.slice(1);

const ALL_NAV = [
  { key: 'dashboard', label: 'Today', short: 'Today', icon: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z' },
  { key: 'bookings', label: 'Bookings', short: 'Bookings', icon: 'M5 4h14v17H5zM8 8h8M8 12h8M8 16h5' },
  { key: 'calendar', label: 'Calendar', short: 'Calendar', icon: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5' },
  { key: 'members', label: 'Members', short: 'Members', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
  { key: 'money', label: 'Money', short: 'Money', icon: 'M3 6h18v12H3zM12 15a3 3 0 100-6 3 3 0 000 6zM6 9v.01M18 15v.01' },
  { key: 'sheet', label: 'Daily sheet', short: 'Daily sheet', icon: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3' },
  { key: 'storage', label: 'RV & boat storage', short: 'Storage', icon: 'M2 16V9h13l4 4h3v3M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z' },
  { key: 'forms', label: 'Forms', short: 'Forms', icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4' },
  { key: 'rates', label: 'Price list', short: 'Prices', icon: 'M12 3v18M16 7H10a3 3 0 000 6h4a3 3 0 010 6H7' },
  { key: 'contacts', label: 'Contact list', short: 'Contacts', icon: 'M4 5h16v14H4zM9 12a2 2 0 100-4 2 2 0 000 4zM6 16c0-2 1.5-2.5 3-2.5s3 .5 3 2.5M14.5 9.5H18M14.5 13H18' },
  { key: 'help', label: 'How to use', short: 'How to use', icon: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 113.5 2.300c-.7.4-1 .9-1 1.700M12 16.800v.1' },
];
const TEAM_NAV = { key: 'team', label: 'Staff accounts', short: 'Staff', icon: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M18 8v6M15 11h6' };
// Phones show the first four screens as tabs and the rest behind More.
const PHONE_TABS = 4;

function loadData(live) {
  if (live) return fromServer(live.data);
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && saved.bookings && saved.members && saved.storage && saved.contacts) return saved;
  } catch (e) { /* fall through to fresh sample data */ }
  return buildSampleData();
}

// Contacts start with the positions only, until staff fill them in.
const fromServer = ({ bookings, members, storage, dues, contacts, canChange, canPay }) => ({
  bookings, members, storage, dues: dues || [], canChange: !!canChange, canPay: !!canPay,
  contacts: contacts || sampleContacts().map((c) => ({ ...c, name: '', email: '', phone: '' })),
});

export default function App({ live }) {
  const NAV = live?.user.admin ? [...ALL_NAV, TEAM_NAV] : ALL_NAV;
  const [data, setData] = useState(() => loadData(live));
  const [syncInfo, setSyncInfo] = useState(live ? { at: live.data.syncedAt, error: live.data.syncError } : null);
  const [signedIn, setSignedIn] = useState(() => { if (live) return true; try { return localStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; } });
  const signIn = () => { try { localStorage.setItem(SESSION_KEY, '1'); } catch (e) { /* stay signed in for this visit only */ } setSignedIn(true); };
  const signOut = async () => {
    if (live) { await flushSaves(); await api('POST', 'logout', {}).catch(() => {}); window.location.replace('/'); return; }
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* nothing stored */ } setBookingId(null); setMemberId(null); setSignedIn(false); };

  const [view, setViewState] = useState(() => (NAV.some((n) => n.key === viewFromHash()) ? viewFromHash() : 'dashboard'));
  const [subView, setSubView] = useState(null); // the bookings view or form to open on
  const [moreOpen, setMoreOpen] = useState(false);
  const [prices, setPrices] = useState(loadPrices);
  useEffect(() => { savePrices(prices); }, [prices]);
  // Each screen change is a history entry, so the browser or phone Back button works.
  const setView = (key, sub) => {
    setSubView(sub || null);
    setMoreOpen(false);
    if (viewFromHash() !== key) window.location.hash = key;
    setViewState(key);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const onHash = () => setViewState(NAV.some((n) => n.key === viewFromHash()) ? viewFromHash() : 'dashboard');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { document.title = NAV.find((n) => n.key === view).label + ' · FOLIC Camp Manager'; }, [view]);

  const [toast, setToast] = useState(null);
  const notify = (text) => setToast({ text, id: Date.now() });
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  const [bookingId, setBookingId] = useState(null);
  const [memberId, setMemberId] = useState(null);
  const [payKey, setPayKey] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (live) return; // guest details are never kept in the browser
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* storage unavailable: keep working in memory */ }
  }, [data]);

  // Live: look for news every 5 minutes, without replacing a note someone is typing.
  const refresh = async (now) => {
    try {
      if (isSaving()) await flushSaves();
      const fresh = await api(now ? 'POST' : 'GET', now ? 'sync' : 'data', now ? {} : undefined);
      if (fresh.today !== TODAY || fresh.resources.length !== live.data.resources.length) { window.location.reload(); return; }
      if (!isSaving()) setData(fromServer(fresh));
      setSyncInfo({ at: fresh.syncedAt, error: fresh.syncError });
      if (now) notify(fresh.syncError || 'Up to date with folic.ca');
    } catch (e) {
      if (e.status === 401) window.location.reload();
      else setSyncInfo((s) => ({ ...s, error: e.message }));
    }
  };
  useEffect(() => {
    if (!live) return undefined;
    const timer = setInterval(() => refresh(false), 5 * 60e3);
    const warn = (e) => { if (isSaving()) { flushSaves(); e.preventDefault(); } };
    window.addEventListener('beforeunload', warn);
    return () => { clearInterval(timer); window.removeEventListener('beforeunload', warn); };
  }, []);
  const saved = (error) => { if (error) notify('Not saved: ' + error.message); };

  const memberById = useMemo(() => Object.fromEntries(data.members.map((m) => [m.id, m])), [data.members]);

  // Every change confirms itself with a short message, so staff can see it took.
  const updateBooking = (id, patch) => {
    setData((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
    if (live && 'notes' in patch) saveSoon('b' + id, 'notes', { kind: 'booking', id: String(id), text: patch.notes }, saved);
    if (patch.status === 'approved') notify('Booking #' + id + ' approved');
    else if (patch.status === 'cancelled') notify('Booking #' + id + ' cancelled');
    else if (patch.status === 'pending') notify('Booking #' + id + ' reopened as pending');
    else if (patch.payStatus === 'paid') notify('Payment received for booking #' + id);
  };
  // Live: approve, payment received, cancel, edit and delete run on folic.ca
  // itself, then every screen is redrawn from what folic.ca now says.
  const DONE = {
    approved_charged: 'approved and marked paid. The guest has been emailed.',
    approved_awaiting_payment: 'approved. The guest has been emailed that payment is due.',
    marked_paid: 'marked paid. The guest has been emailed.',
    updated: 'saved on folic.ca.',
    deleted: 'deleted from folic.ca.',
    payment_recorded: 'payment recorded. The rest is still owed.',
    payment_recorded_paid: 'payment recorded. It is now paid in full.',
    reminder_sent: 'reminder emailed to the guest.',
  };
  const STATUS_DONE = { pending: 'moved back to pending.', rejected: 'rejected.', cancelled: 'cancelled.' };
  const changeBooking = async (id, action, extra = {}) => {
    try {
      if (isSaving()) await flushSaves();
      const out = await api('POST', 'booking', { id, action, ...extra });
      setData(fromServer(out.data));
      setSyncInfo({ at: out.data.syncedAt, error: out.data.syncError });
      if (action === 'delete') setBookingId(null);
      notify(out.code === 'approved_charge_failed'
        ? 'Booking #' + id + ' approved, but the card was not charged: ' + out.error
        : 'Booking #' + id + ' ' + (DONE[out.code] || STATUS_DONE[action] || 'updated.'));
      return true;
    } catch (e) {
      if (e.status === 401) window.location.reload();
      notify(e.message);
      return false;
    }
  };
  // Record money that came in outside the website. Live: saved on folic.ca. Demo: kept in the sample data.
  const recordPayment = (account, entry) => {
    if (live) return changeBooking(account.id, 'record_payment', entry);
    const payments = [...account.payments, { amount: entry.amount, method: entry.method, date: entry.date, note: entry.note, by: 'You' }];
    const full = entry.amount >= account.balance - 0.005;
    if (account.stay) setData((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === account.id ? { ...b, payments, payStatus: full ? 'paid' : 'partial', paidOn: full ? entry.date : '' } : b)) }));
    else setData((d) => ({ ...d, storage: d.storage.map((s) => (s.id === account.id ? { ...s, payments, paid: full, paidOn: full ? entry.date : '' } : s)) }));
    notify(full ? 'Payment recorded. #' + account.id + ' is paid in full' : 'Payment recorded for #' + account.id);
    return Promise.resolve(true);
  };
  const sendReminder = (account) => {
    if (live) return changeBooking(account.id, 'remind');
    const patch = (r) => (r.id === account.id ? { ...r, reminded: TODAY } : r);
    setData((d) => (account.stay ? { ...d, bookings: d.bookings.map(patch) } : { ...d, storage: d.storage.map(patch) }));
    notify('Reminder emailed to ' + account.name + ' (demo: nothing is really sent)');
    return Promise.resolve(true);
  };
  const updateMember = (id, patch) => {
    setData((d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
    if (live && 'notes' in patch) saveSoon('m' + id, 'notes', { kind: 'member', id, text: patch.notes }, saved);
    if ('seasonPass' in patch) notify(patch.seasonPass ? SEASON + ' season pass added' : 'Season pass removed');
    else if ('category' in patch) notify('Membership category updated');
  };
  const updateStorage = (id, patch) => {
    setData((d) => ({ ...d, storage: d.storage.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
    if (patch.paid) notify('Storage unit ' + id + ' marked paid');
  };
  const setContacts = (change) => {
    const contacts = change(data.contacts);
    setData((d) => ({ ...d, contacts }));
    if (live) saveSoon('contacts', 'contacts', { contacts }, saved);
  };
  const resetData = () => { setBookingId(null); setMemberId(null); setData(buildSampleData()); setPrices({ ...PRICE_DEFAULTS }); notify('Sample data reset'); };

  const openBooking = (id) => { setMemberId(null); setPayKey(null); setBookingId(id); };
  const openMember = (id) => { setBookingId(null); setPayKey(null); setMemberId(id); };
  const openPay = (key) => { setBookingId(null); setMemberId(null); setPayKey(key); };
  const accounts = useMemo(() => buildAccounts(data, memberById), [data.bookings, data.storage, data.dues, memberById]);

  const ctx = { ...data, accounts, openPay, recordPayment, sendReminder, canPay: !!(live && data.canPay), members: data.members.filter((m) => m.category), memberById, openBooking, openMember, updateBooking, updateMember, updateStorage, setView, notify, refreshData: refresh, changeBooking, canChange: !!(live && data.canChange), isAdmin: !!live?.user.admin, prices, setPrices, setContacts };
  const exports = [
    ['All bookings (Excel)', () => downloadCsv('folic-all-bookings.csv',
      ['Booking #', 'Guest', 'Member #', 'Email', 'Phone', 'Resource', 'Check-in', 'Check-out', 'Nights', 'Subtotal', 'HST', 'Total', 'Status', 'Payment', 'Notes'],
      data.bookings.map((b) => { const m = memberById[b.memberId]; return [b.id, m.name, m.number, m.email, m.phone, resourceById[b.resourceId].name, b.start, b.end, b.nights, b.subtotal.toFixed(2), b.hst.toFixed(2), b.total.toFixed(2), STATUS_LABEL[b.status], PAY_LABEL[b.payStatus], b.notes]; }))],
    ['All members (Excel)', () => downloadCsv('folic-all-members.csv',
      ['Member #', 'First name', 'Last name', 'Category', 'Member since', 'Season pass', 'Email', 'Phone', 'City', 'Notes'],
      data.members.map((m) => [m.number, m.first, m.last, categoryOf(m), m.since, m.seasonPass ? 'Yes' : 'No', m.email, m.phone, m.city, m.notes]))],
    ['Money owed (Excel)', () => downloadCsv('folic-money-owed.csv',
      ['Booking #', 'Name', 'For', 'Starts', 'Status', 'Total', 'Received', 'Still owed', 'Days since booked'],
      accounts.filter((a) => a.balance > 0 && a.status !== 'cancelled').map((a) => [a.id, a.name, a.what, a.date, STATUS_LABEL[a.status], a.total.toFixed(2), a.paid.toFixed(2), a.balance.toFixed(2), a.age]))],
    ['Storage units (Excel)', () => downloadCsv('folic-storage.csv',
      ['ID', 'Owner', 'Member #', 'Type', 'Make', 'Length ft', 'Plate', 'From', 'Months', 'Monthly', 'Total with HST', 'Paid'],
      data.storage.map((s) => { const m = memberById[s.memberId]; return [s.id, m.name, m.number, s.type, s.make, s.lengthFt, s.plate, s.from, s.months, s.monthly.toFixed(2), s.total.toFixed(2), s.paid ? 'Yes' : 'No']; }))],
    ['Full backup (JSON)', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify({ ...data, prices }, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'folic-backup.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }],
  ];
  const pendingCount = data.bookings.filter((b) => b.status === 'pending').length;
  const booking = bookingId && data.bookings.find((b) => b.id === bookingId);
  const member = memberId && memberById[memberId];
  const payAccount = payKey && accounts.find((a) => a.key === payKey);

  if (!signedIn) return <Login onSignIn={signIn} />;

  const syncNote = live && (
    <div className="sample-note">
      Signed in as {live.user.name}.<br />{syncInfo.at ? 'Read from folic.ca at ' + new Date(syncInfo.at).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' }) : ''}
      {' '}<button className="link" onClick={() => refresh(true)}>Check now</button>
    </div>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <img className="logo" src="/folic-logo.png" alt="Friends of Long Island Centre" />
        <div className="product">Camp Manager</div>
        <nav>
          {NAV.map((n, i) => (
            <button key={n.key} className={'nav-item' + (view === n.key ? ' active' : '') + (i >= PHONE_TABS ? ' in-more' : '')} onClick={() => setView(n.key)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={n.icon} /></svg>
              <span className="nav-long">{n.label}</span>
              <span className="nav-short">{n.short}</span>
              {n.key === 'bookings' && pendingCount > 0 && <em className="count">{pendingCount}</em>}
            </button>
          ))}
          <button className={'nav-item more-tab' + (moreOpen || NAV.findIndex((n) => n.key === view) >= PHONE_TABS ? ' active' : '')} onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>
            <span className="nav-short">More</span>
          </button>
        </nav>
        <div className="sidebar-foot">
          {live ? syncNote : <>
            <div className="sample-note">Every name and booking here is made up for the demo.</div>
            <button className="link" onClick={resetData}>Reset sample data</button>
          </>}
          <button className="link sign-out" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="today">{fmtLong(TODAY)}</div>
            <div className="eyebrow">{live ? (data.canChange ? 'Live from folic.ca' : 'Live from folic.ca, view only') : 'Demo date · sample data'}</div>
          </div>
          <div className="top-right">
            <button className="jump-btn" onClick={() => setPaletteOpen(true)} aria-label="Search">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <span>Jump to anyone or anything</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="menu-wrap">
              <button className="season-pill as-btn" onClick={() => setExportOpen((o) => !o)} aria-expanded={exportOpen}><span>Export<span className="desk-only"> data</span> ▾</span></button>
              {exportOpen && <div className="menu-backdrop" onClick={() => setExportOpen(false)} />}
              {exportOpen && (
                <div className="menu">
                  {exports.map(([label, run]) => (
                    <button key={label} onClick={() => { run(); setExportOpen(false); notify(label.replace(/ \(.*/, '') + ' downloaded'); }}>{label}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="season-pill season-tag"><i />{SEASON} season</div>
          </div>
        </header>
        {syncInfo?.error && <div className="notice" role="alert"><div className="grow"><strong>Not up to date.</strong> {syncInfo.error} You are seeing the last copy that was read.</div></div>}
        {view === 'team' && live?.user.admin && <Team user={live.user} notify={notify} />}
        {view === 'dashboard' && <Dashboard {...ctx} />}
        {view === 'bookings' && <Bookings {...ctx} initialView={subView} />}
        {view === 'calendar' && <CalendarView {...ctx} />}
        {view === 'members' && <Members {...ctx} />}
        {view === 'money' && <Money {...ctx} initialView={subView} />}
        {view === 'sheet' && <DaySheet {...ctx} />}
        {view === 'storage' && <Storage {...ctx} />}
        {view === 'forms' && <Forms {...ctx} initialDoc={subView} />}
        {view === 'rates' && <Rates {...ctx} />}
        {view === 'contacts' && <Contacts {...ctx} />}
        {view === 'help' && <Help setView={setView} />}
        <div className="mobile-foot">
          {live ? syncNote : <>Every name and booking here is made up for the demo.<br /><button className="link" onClick={resetData}>Reset sample data</button></>} · <button className="link" onClick={signOut}>Sign out</button>
        </div>
      </main>

      {moreOpen && (
        <div className="more-wrap" onClick={() => setMoreOpen(false)}>
          <div className="more-sheet" role="menu" aria-label="More screens" onClick={(e) => e.stopPropagation()}>
            {NAV.slice(PHONE_TABS).map((n) => (
              <button key={n.key} role="menuitem" className={view === n.key ? 'on' : ''} onClick={() => setView(n.key)}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={n.icon} /></svg>
                {n.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {toast && <div key={toast.id} className="toast" role="status">{toast.text}</div>}
      {paletteOpen && <Palette nav={NAV} {...ctx} onClose={() => setPaletteOpen(false)} />}
      {booking && <BookingDrawer booking={booking} {...ctx} onClose={() => setBookingId(null)} />}
      {member && <MemberDrawer member={member} {...ctx} onClose={() => setMemberId(null)} />}
      {payAccount && <PayDrawer key={payAccount.key + payAccount.paid} account={payAccount} {...ctx} onClose={() => setPayKey(null)} />}
    </div>
  );
}
