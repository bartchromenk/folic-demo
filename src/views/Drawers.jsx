import React from 'react';
import { LIVE } from '../live.js';
import { SEASON, categoryOf, CATEGORY_LABEL, STATUS_LABEL, fmtDate, money, resourceById } from '../data.js';
import { priceOf } from '../prices.js';
import { Drawer, Field, PayBadge, StatusBadge, downloadCsv } from './ui.jsx';

export function BookingDrawer({ booking: b, memberById, updateBooking, openMember, onClose }) {
  const m = memberById[b.memberId];
  const r = resourceById[b.resourceId];
  const approve = () => updateBooking(b.id, { status: 'approved', payStatus: b.method === 'card' ? 'paid' : 'awaiting_etransfer' });
  const cancel = () => updateBooking(b.id, { status: 'cancelled', payStatus: b.payStatus === 'paid' ? 'refunded' : 'void' });

  return (
    <Drawer title={'Booking #' + b.id} subtitle={r.name + (b.event ? ' · ' + b.event : '')} onClose={onClose}>
      <div className="badges"><StatusBadge status={b.status} /><PayBadge payStatus={b.payStatus} /></div>

      <div className="stay">
        <div><div className="field-label">Check-in</div><div className="stay-date">{fmtDate(b.start, { weekday: 'short' })}</div></div>
        <div className="stay-arrow">{b.nights} {b.nights === 1 ? 'night' : 'nights'}</div>
        <div><div className="field-label">Check-out</div><div className="stay-date">{fmtDate(b.end, { weekday: 'short' })}</div></div>
      </div>

      <h3>Guest</h3>
      <div className="fields">
        <Field label="Name"><button className="link strong" onClick={() => openMember(m.id)}>{m.name}</button></Field>
        <Field label="Member">{[m.number, categoryOf(m)].filter(Boolean).join(' · ')}</Field>
        <Field label="Email"><a className="link" href={'mailto:' + m.email}>{m.email}</a></Field>
        <Field label="Phone"><a className="link" href={'tel:' + m.phone.replace(/[^0-9+]/g, '')}>{m.phone}</a></Field>
        <Field label="Party size">{b.people || 'Not recorded'}</Field>
        <Field label="Booked on">{fmtDate(b.created, { year: 'numeric' })}</Field>
      </div>

      <h3>Charges</h3>
      <div className="charges">
        <div><span>{r.type === 'hall' ? 'Hall rental: ' + b.option : r.name + ', ' + b.nights + (b.nights === 1 ? ' night' : ' nights')}</span><span>{money(b.subtotal)}</span></div>
        <div><span>HST 13%</span><span>{money(b.hst)}</span></div>
        <div className="total"><span>Total</span><span>{money(b.total)}</span></div>
        <div className="muted">Paying by {{ card: 'credit card', etransfer: 'e-Transfer', other: 'a method that was not recorded' }[b.method] || b.method}</div>
      </div>

      {b.message && <><h3>Message from the guest</h3><p className="guest-message">{b.message}</p></>}

      <h3>Staff notes</h3>
      <textarea
        placeholder="Anything the office should remember about this stay"
        value={b.notes}
        onChange={(e) => updateBooking(b.id, { notes: e.target.value })}
      />

      {LIVE ? <p className="muted">To approve, cancel or take payment, use Booking Calendar in WordPress. The change shows here within about 5 minutes.</p> : <div className="drawer-actions">
        {b.status === 'pending' && <button className="btn" onClick={approve}>Approve booking</button>}
        {b.status === 'approved' && b.payStatus === 'awaiting_etransfer' && <button className="btn" onClick={() => updateBooking(b.id, { payStatus: 'paid' })}>Mark e-Transfer received</button>}
        {b.status !== 'cancelled' && <button className="btn danger" onClick={cancel}>Cancel booking</button>}
        {b.status === 'cancelled' && <button className="btn ghost" onClick={() => updateBooking(b.id, { status: 'pending', payStatus: b.method === 'card' ? 'card_on_file' : 'awaiting_etransfer' })}>Reopen as pending</button>}
      </div>}
    </Drawer>
  );
}

export function MemberDrawer({ member: m, bookings, storage, prices, updateMember, openBooking, onClose }) {
  const mine = bookings.filter((b) => b.memberId === m.id);
  const spend = mine.filter((b) => b.status !== 'cancelled' && b.start.startsWith(SEASON)).reduce((s, b) => s + b.total, 0);
  const units = storage.filter((s) => s.memberId === m.id);
  const seasonFee = priceOf(prices, ['full', 'family'].includes(m.category) ? 'app_full_season' : 'app_assoc_season');
  const exportMember = () =>
    downloadCsv('folic-member-' + (m.number || m.last).replace(/[^\w-]+/g, '-') + '.csv',
      ['Member #', 'Name', 'Category', 'Member since', SEASON + ' season pass', 'Email', 'Phone', 'City', 'Record', 'Resource', 'From', 'To', 'Total', 'Status'],
      [
        [m.number, m.name, categoryOf(m), m.since, m.seasonPass ? 'Yes' : 'No', m.email, m.phone, m.city, 'Member', '', '', '', '', ''],
        ...mine.map((b) => [m.number, m.name, '', '', '', '', '', '', 'Booking #' + b.id, resourceById[b.resourceId].name, b.start, b.end, b.total.toFixed(2), STATUS_LABEL[b.status]]),
        ...units.map((s) => [m.number, m.name, '', '', '', '', '', '', 'Storage ' + s.id, s.type + ' ' + s.make, s.from, '', s.total.toFixed(2), s.paid ? 'Paid' : 'Unpaid']),
      ]);

  return (
    <Drawer title={m.name} subtitle={[m.number, m.since ? categoryOf(m) + ' member since ' + m.since : categoryOf(m)].filter(Boolean).join(' · ')} onClose={onClose}>
      <div className="member-card">
        <div className="member-card-top">
          <span>FOLIC membership</span>
          <span>{m.number}</span>
        </div>
        <div className="member-card-name">{m.name}</div>
        <div className="member-card-row">
          <span><em>Category</em>{categoryOf(m)}</span>
          <span><em>{LIVE ? 'First membership on file' : 'Member since'}</em>{m.since || 'None'}</span>
          <span><em>{SEASON} season pass</em>{m.seasonPass ? 'Active' : 'Not purchased'}</span>
        </div>
      </div>
      <div className="member-actions">
        {!LIVE && <label className="inline">
          Category
          <select value={m.category} onChange={(e) => updateMember(m.id, { category: e.target.value })}>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>}
        {!LIVE && <button className="btn ghost small" onClick={() => updateMember(m.id, { seasonPass: !m.seasonPass })}>
          {m.seasonPass ? 'Remove season pass' : 'Add ' + SEASON + ' season pass (' + money(seasonFee) + ' + HST)'}
        </button>}
        <button className="btn ghost small" onClick={exportMember}>Export this member</button>
      </div>
      <div className="fields">
        <Field label="Email"><a className="link" href={'mailto:' + m.email}>{m.email}</a></Field>
        <Field label="Phone"><a className="link" href={'tel:' + m.phone.replace(/[^0-9+]/g, '')}>{m.phone}</a></Field>
        <Field label="City">{m.city}</Field>
        <Field label="Booked this season">{money(spend)}</Field>
      </div>

      <h3>Stays ({mine.length})</h3>
      {mine.length === 0 && <div className="muted">No bookings{LIVE ? ' on file' : ' this season'}.</div>}
      {mine.map((b) => (
        <button key={b.id} className="list-row" onClick={() => openBooking(b.id)}>
          <span className="grow"><strong>{resourceById[b.resourceId].name}</strong><span className="muted"> · {fmtDate(b.start)} to {fmtDate(b.end)}</span></span>
          <span className="amount">{money(b.total)}</span>
          <StatusBadge status={b.status} />
        </button>
      ))}

      {units.length > 0 && <h3>In storage</h3>}
      {units.map((s) => (
        <div key={s.id} className="list-row static">
          <span className="grow"><strong>{s.type}: {s.make}</strong><span className="muted"> · {s.lengthFt} ft · {s.months} months</span></span>
          <span className="amount">{money(s.total)}</span>
          <span className={'badge ' + (s.paid ? 'pay-paid' : 'pay-awaiting_etransfer')}>{s.paid ? 'Paid' : 'Unpaid'}</span>
        </div>
      ))}

      <h3>Staff notes</h3>
      <textarea placeholder="Notes about this member" value={m.notes} onChange={(e) => updateMember(m.id, { notes: e.target.value })} />
    </Drawer>
  );
}
