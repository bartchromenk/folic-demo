import React, { useEffect, useRef, useState } from 'react';
import { LIVE } from '../live.js';
import { SEASON, categoryOf, CATEGORY_LABEL, STATUS_LABEL, fmtDate, money, resourceById, RESOURCES, addDays } from '../data.js';
import { priceOf } from '../prices.js';
import { Drawer, Field, PayBadge, StatusBadge, downloadCsv } from './ui.jsx';

export function BookingDrawer({ booking: b, memberById, updateBooking, openMember, onClose, canChange, changeBooking, isAdmin, accounts, openPay, canPay }) {
  const m = memberById[b.memberId];
  const r = resourceById[b.resourceId];
  const acct = accounts.find((a) => a.key === 'b' + b.id);
  const canRecord = acct && acct.balance > 0 && b.status !== 'cancelled' && (!LIVE || canPay);
  const payButton = canRecord && <button className="btn ghost" onClick={() => openPay(acct.key)}>Record a payment</button>;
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
        {acct && acct.payments.length > 0 && <div><span>Received ({acct.payments.length} {acct.payments.length === 1 ? 'payment' : 'payments'})</span><span>{money(acct.paid)}</span></div>}
        {acct && acct.payments.length > 0 && acct.balance > 0 && <div><span><strong>Still owed</strong></span><span><strong>{money(acct.balance)}</strong></span></div>}
        <div className="muted">Paying by {{ card: 'credit card', etransfer: 'e-Transfer', other: 'a method that was not recorded' }[b.method] || b.method}</div>
      </div>

      {b.message && <><h3>Message from the guest</h3><p className="guest-message">{b.message}</p></>}

      <h3>Staff notes</h3>
      <textarea
        placeholder="Anything the office should remember about this stay"
        value={b.notes}
        onChange={(e) => updateBooking(b.id, { notes: e.target.value })}
      />

      {LIVE && canChange ? <LiveActions b={b} m={m} changeBooking={changeBooking} isAdmin={isAdmin} payButton={payButton} partPaid={!!acct && acct.payments.length > 0} />
        : LIVE ? <p className="muted">To approve, cancel or take payment, use Booking Calendar in WordPress. The change shows here within about 5 minutes. An administrator can let Camp Manager make these changes in WordPress under Booking Calendar, Camp Manager.</p> : <div className="drawer-actions">
        {b.status === 'pending' && <button className="btn" onClick={approve}>Approve booking</button>}
        {b.status === 'approved' && b.payStatus === 'awaiting_etransfer' && <button className="btn" onClick={() => updateBooking(b.id, { payStatus: 'paid' })}>Mark e-Transfer received</button>}
        {payButton}
        {b.status !== 'cancelled' && <button className="btn danger" onClick={cancel}>Cancel booking</button>}
        {b.status === 'cancelled' && <button className="btn ghost" onClick={() => updateBooking(b.id, { status: 'pending', payStatus: b.method === 'card' ? 'card_on_file' : 'awaiting_etransfer' })}>Reopen as pending</button>}
      </div>}
    </Drawer>
  );
}

// The question or the edit form opens below the fold, so bring it into view.
function Shown({ className, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);
  return <div ref={ref} className={className}>{children}</div>;
}

// Live: each button runs the same step as in WordPress, after saying plainly
// what will happen (card charges, emails) and waiting for a yes.
function LiveActions({ b, m, changeBooking, isAdmin, payButton, partPaid }) {
  const [ask, setAsk] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (action, extra) => {
    setBusy(true);
    const ok = await changeBooking(b.id, action, extra);
    setBusy(false);
    if (ok) { setAsk(null); setEditing(false); }
  };
  const card = b.method === 'card';
  const paid = b.payStatus === 'paid';
  const zero = b.total <= 0 ? ' The total is $0.00, so nothing will be charged. If that is wrong, use Edit booking to set the total first.' : '';
  const takes = paid ? 'It is already paid, so nothing more is charged.'
    : partPaid ? 'This marks the rest as received. No card is charged, because a payment was already recorded by hand.'
    : card ? 'This charges ' + money(b.total) + ' to the card on file.' + zero
    : 'This records the ' + money(b.total) + ' as received. No card is charged.';
  const ASK = {
    approve_received: { label: 'Approve, payment received', action: 'approve', extra: { payment: 'received' },
      text: 'Approves booking #' + b.id + ' and emails ' + m.name + ' that it is confirmed and paid. ' + takes },
    approve_later: { label: 'Approve, payment later', action: 'approve', extra: { payment: 'later' },
      text: paid ? 'Approves booking #' + b.id + ' and emails ' + m.name + ' that it is confirmed. It is already paid.'
        : 'Approves booking #' + b.id + ' and emails ' + m.name + ' that ' + money(b.total) + ' is still owed. No card is charged.' },
    mark_paid: { label: card && !partPaid ? 'Payment received, charge card' : 'Payment received', action: 'mark_paid',
      text: 'Marks booking #' + b.id + ' paid and emails ' + m.name + ' that it is confirmed and paid. ' + takes },
    rejected: { label: 'Reject', action: 'rejected', danger: true, text: 'Marks booking #' + b.id + ' rejected on folic.ca and frees the dates. No email is sent.' },
    cancelled: { label: 'Cancel booking', action: 'cancelled', danger: true,
      text: 'Marks booking #' + b.id + ' cancelled on folic.ca and frees the dates. No email is sent.' + (paid ? ' Nothing is refunded: refund the payment in Stripe or by e-Transfer.' : '') },
    pending: { label: 'Reopen as pending', action: 'pending', text: 'Moves booking #' + b.id + ' back to pending on folic.ca. No email is sent.' },
    delete: { label: 'Delete', action: 'delete', danger: true, text: 'Deletes booking #' + b.id + ' from folic.ca for good. This cannot be undone. Cancel keeps a record; Delete does not.' },
  };
  const show = [
    b.status === 'pending' && 'approve_received',
    b.status === 'pending' && 'approve_later',
    b.status === 'approved' && !paid && 'mark_paid',
    b.status === 'pending' && 'rejected',
    b.status === 'approved' && 'cancelled',
    b.status === 'cancelled' && 'pending',
  ].filter(Boolean);

  if (editing) return <EditBooking b={b} m={m} busy={busy} onSave={(fields) => run('edit', { fields })} onBack={() => setEditing(false)} />;
  if (ask) {
    const a = ASK[ask];
    return (
      <Shown key={ask} className="confirm-box">
        <strong>{a.label}?</strong>
        <p>{a.text}</p>
        <div className="drawer-actions">
          <button className={'btn' + (a.danger ? ' danger' : '')} disabled={busy} onClick={() => run(a.action, a.extra)}>{busy ? 'Working on folic.ca…' : 'Yes, ' + a.label.toLowerCase()}</button>
          <button className="btn ghost" disabled={busy} onClick={() => setAsk(null)}>Go back</button>
        </div>
      </Shown>
    );
  }
  return (
    <>
      <div className="drawer-actions">
        {show.map((k) => <button key={k} className={'btn' + (ASK[k].danger ? ' danger' : '')} onClick={() => setAsk(k)}>{ASK[k].label}</button>)}
        {payButton}
        <button className="btn ghost" onClick={() => setEditing(true)}>Edit booking</button>
        {isAdmin && <button className="btn ghost danger" onClick={() => setAsk('delete')}>Delete</button>}
      </div>
      <p className="muted small-print">Changes are made on folic.ca straight away, exactly as if done in WordPress.</p>
    </>
  );
}

function EditBooking({ b, m, busy, onSave, onBack }) {
  const start0 = { start: b.start, end: b.end, unit: String(b.resourceId), name: m.name, email: m.email, phone: m.phone, total: b.total.toFixed(2) };
  const [f, setF] = useState(start0);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const units = RESOURCES.filter((r) => r.type !== 'group');
  const problem = !f.start || !f.end ? 'Pick both dates.'
    : f.end <= f.start ? 'Check-out must be after check-in.'
    : !f.name.trim() ? 'The guest needs a name.'
    : !(Number(f.total) >= 0) || f.total.trim() === '' ? 'The total must be a number.' : '';
  // Only what changed is sent. folic.ca stores the last night slept, not the check-out day.
  const fields = {};
  if (f.start !== start0.start) fields.start_date = f.start;
  if (f.end !== start0.end) fields.end_date = addDays(f.end, -1);
  if (f.unit !== start0.unit) fields.resource_id = Number(f.unit);
  if (f.name.trim() !== start0.name) fields.full_name = f.name.trim();
  if (f.email.trim() !== start0.email) fields.email = f.email.trim();
  if (f.phone.trim() !== start0.phone) fields.phone = f.phone.trim();
  if (Number(f.total) !== b.total) fields.total_cost = Number(f.total);
  const none = Object.keys(fields).length === 0;
  return (
    <Shown className="confirm-box edit-box">
      <strong>Edit booking #{b.id}</strong>
      <div className="edit-grid">
        <label>Check-in<input type="date" value={f.start} onChange={set('start')} /></label>
        <label>Check-out<input type="date" value={f.end} onChange={set('end')} /></label>
        <label className="wide">Unit<select value={f.unit} onChange={set('unit')}>{units.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label className="wide">Guest name<input value={f.name} onChange={set('name')} /></label>
        <label>Email<input type="email" value={f.email} onChange={set('email')} /></label>
        <label>Phone<input type="tel" value={f.phone} onChange={set('phone')} /></label>
        <label>Total with HST ($)<input inputMode="decimal" value={f.total} onChange={set('total')} /></label>
      </div>
      <p className="muted">Saves on folic.ca like Save on the booking screen. No email is sent and no card is charged. Changing the total does not charge anything; use Payment received for that.</p>
      {problem && <p className="form-error">{problem}</p>}
      <div className="drawer-actions">
        <button className="btn" disabled={busy || !!problem || none} onClick={() => onSave(fields)}>{busy ? 'Saving on folic.ca…' : 'Save changes'}</button>
        <button className="btn ghost" disabled={busy} onClick={onBack}>Go back</button>
      </div>
    </Shown>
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
