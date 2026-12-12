import React, { useEffect, useMemo, useState } from 'react';
import { buildSampleData, TODAY, fmtLong } from './data.js';
import Dashboard from './views/Dashboard.jsx';
import Bookings from './views/Bookings.jsx';
import CalendarView from './views/CalendarView.jsx';
import Members from './views/Members.jsx';
import Storage from './views/Storage.jsx';
import Rates from './views/Rates.jsx';
import Forms from './views/Forms.jsx';
import { BookingDrawer, MemberDrawer } from './views/Drawers.jsx';
import Palette from './views/Palette.jsx';
import Login from './views/Login.jsx';
import { downloadCsv } from './views/ui.jsx';
import { resourceById, CATEGORY_LABEL, STATUS_LABEL, PAY_LABEL } from './data.js';

const STORE_KEY = 'folic-crm-sample-v1';
const SESSION_KEY = 'folic-crm-demo-signed-in';
const viewFromHash = () => window.location.hash.slice(1);

const NAV = [
  { key: 'dashboard', label: 'Today', short: 'Today', icon: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z' },
  { key: 'bookings', label: 'Bookings', short: 'Bookings', icon: 'M5 4h14v17H5zM8 8h8M8 12h8M8 16h5' },
  { key: 'calendar', label: 'Calendar', short: 'Calendar', icon: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5' },
  { key: 'members', label: 'Members', short: 'Members', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
  { key: 'storage', label: 'RV & boat storage', short: 'Storage', icon: 'M2 16V9h13l4 4h3v3M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z' },
  { key: 'forms', label: 'Forms', short: 'Forms', icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4' },
  { key: 'rates', label: 'Price list', short: 'Prices', icon: 'M12 3v18M16 7H10a3 3 0 000 6h4a3 3 0 010 6H7' },
];

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && saved.bookings && saved.members && saved.storage) return saved;
  } catch (e) { /* fall through to fresh sample data */ }
  return buildSampleData();
}

export default function App() {
  const [data, setData] = useState(loadData);
  const [signedIn, setSignedIn] = useState(() => { try { return localStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; } });
  const signIn = () => { try { localStorage.setItem(SESSION_KEY, '1'); } catch (e) { /* stay signed in for this visit only */ } setSignedIn(true); };
  const signOut = () => { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* nothing stored */ } setBookingId(null); setMemberId(null); setSignedIn(false); };

  const [view, setViewState] = useState(() => (NAV.some((n) => n.key === viewFromHash()) ? viewFromHash() : 'dashboard'));
  const [bookingsView, setBookingsView] = useState(null);
  // Each screen change is a history entry, so the browser or phone Back button works.
  const setView = (key, sub) => {
    setBookingsView(sub || null);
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
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* storage unavailable: keep working in memory */ }
  }, [data]);

  const memberById = useMemo(() => Object.fromEntries(data.members.map((m) => [m.id, m])), [data.members]);

  // Every change confirms itself with a short message, so staff can see it took.
  const updateBooking = (id, patch) => {
    setData((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
    if (patch.status === 'approved') notify('Booking #' + id + ' approved');
    else if (patch.status === 'cancelled') notify('Booking #' + id + ' cancelled');
    else if (patch.status === 'pending') notify('Booking #' + id + ' reopened as pending');
    else if (patch.payStatus === 'paid') notify('Payment received for booking #' + id);
  };
  const updateMember = (id, patch) => {
    setData((d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
    if ('seasonPass' in patch) notify(patch.seasonPass ? '2027 season pass added' : 'Season pass removed');
    else if ('category' in patch) notify('Membership category updated');
  };
  const updateStorage = (id, patch) => {
    setData((d) => ({ ...d, storage: d.storage.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
    if (patch.paid) notify('Storage unit ' + id + ' marked paid');
  };
  const resetData = () => { setBookingId(null); setMemberId(null); setData(buildSampleData()); notify('Sample data reset'); };

  const openBooking = (id) => { setMemberId(null); setBookingId(id); };
  const openMember = (id) => { setBookingId(null); setMemberId(id); };

  const ctx = { ...data, memberById, openBooking, openMember, updateBooking, updateMember, updateStorage, setView, notify };
  const exports = [
    ['All bookings (Excel)', () => downloadCsv('folic-all-bookings.csv',
      ['Booking #', 'Guest', 'Member #', 'Email', 'Phone', 'Resource', 'Check-in', 'Check-out', 'Nights', 'Subtotal', 'HST', 'Total', 'Status', 'Payment', 'Notes'],
      data.bookings.map((b) => { const m = memberById[b.memberId]; return [b.id, m.name, m.number, m.email, m.phone, resourceById[b.resourceId].name, b.start, b.end, b.nights, b.subtotal.toFixed(2), b.hst.toFixed(2), b.total.toFixed(2), STATUS_LABEL[b.status], PAY_LABEL[b.payStatus], b.notes]; }))],
    ['All members (Excel)', () => downloadCsv('folic-all-members.csv',
      ['Member #', 'First name', 'Last name', 'Category', 'Member since', 'Season pass', 'Email', 'Phone', 'City', 'Notes'],
      data.members.map((m) => [m.number, m.first, m.last, CATEGORY_LABEL[m.category], m.since, m.seasonPass ? 'Yes' : 'No', m.email, m.phone, m.city, m.notes]))],
    ['Storage units (Excel)', () => downloadCsv('folic-storage.csv',
      ['ID', 'Owner', 'Member #', 'Type', 'Make', 'Length ft', 'Plate', 'From', 'Months', 'Monthly', 'Total with HST', 'Paid'],
      data.storage.map((s) => { const m = memberById[s.memberId]; return [s.id, m.name, m.number, s.type, s.make, s.lengthFt, s.plate, s.from, s.months, s.monthly.toFixed(2), s.total.toFixed(2), s.paid ? 'Yes' : 'No']; }))],
    ['Full backup (JSON)', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'folic-backup.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }],
  ];
  const pendingCount = data.bookings.filter((b) => b.status === 'pending').length;
  const booking = bookingId && data.bookings.find((b) => b.id === bookingId);
  const member = memberId && memberById[memberId];

  if (!signedIn) return <Login onSignIn={signIn} />;

  return (
    <div className="app">
      <aside className="sidebar">
        <img className="logo" src="/folic-logo.png" alt="Friends of Long Island Centre" />
        <div className="product">Camp Manager</div>
        <nav>
          {NAV.map((n) => (
            <button key={n.key} className={'nav-item' + (view === n.key ? ' active' : '')} onClick={() => setView(n.key)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={n.icon} /></svg>
              <span className="nav-long">{n.label}</span>
              <span className="nav-short">{n.short}</span>
              {n.key === 'bookings' && pendingCount > 0 && <em className="count">{pendingCount}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="sample-note">Every name and booking here is made up for the demo.</div>
          <button className="link" onClick={resetData}>Reset sample data</button>
          <button className="link sign-out" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="today">{fmtLong(TODAY)}</div>
            <div className="eyebrow">Demo date · sample data</div>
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
            <div className="season-pill season-tag"><i />2027 season</div>
          </div>
        </header>
        {view === 'dashboard' && <Dashboard {...ctx} />}
        {view === 'bookings' && <Bookings {...ctx} initialView={bookingsView} />}
        {view === 'calendar' && <CalendarView {...ctx} />}
        {view === 'members' && <Members {...ctx} />}
        {view === 'storage' && <Storage {...ctx} />}
        {view === 'forms' && <Forms notify={notify} />}
        {view === 'rates' && <Rates />}
        <div className="mobile-foot">
          Every name and booking here is made up for the demo.<br /><button className="link" onClick={resetData}>Reset sample data</button> · <button className="link" onClick={signOut}>Sign out</button>
        </div>
      </main>

      {toast && <div key={toast.id} className="toast" role="status">{toast.text}</div>}
      {paletteOpen && <Palette nav={NAV} {...ctx} onClose={() => setPaletteOpen(false)} />}
      {booking && <BookingDrawer booking={booking} {...ctx} onClose={() => setBookingId(null)} />}
      {member && <MemberDrawer member={member} {...ctx} onClose={() => setMemberId(null)} />}
    </div>
  );
}
