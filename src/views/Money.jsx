import React, { useState } from 'react';
import { LIVE } from '../live.js';
import { TODAY, addDays, fmtDate, money, STATUS_LABEL, PAY_LABEL } from '../data.js';
import { METHOD_LABEL, HAND_METHODS, paymentRows } from '../money.js';
import { Card, Chips, Drawer, Empty, Field, PayBadge, Who, SortTh, SortSelect, useSort, downloadCsv } from './ui.jsx';

const SOON = addDays(TODAY, 14);
const owedNow = (a) => a.status === 'approved' && a.balance > 0;
const VIEWS = [
  { key: 'owed', label: 'Owed on approved bookings', test: owedNow },
  { key: 'overdue', label: 'Overdue: already started', test: (a) => owedNow(a) && a.overdue },
  { key: 'soon', label: 'Starts in the next 14 days', test: (a) => owedNow(a) && a.date > TODAY && a.date <= SOON },
  { key: 'pending', label: 'Not approved yet', test: (a) => a.status === 'pending' && a.balance > 0 },
  { key: 'noprice', label: 'Needs a price', test: (a) => a.status !== 'cancelled' && a.total <= 0 && a.stay && a.end >= TODAY },
];
const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);
const ageText = (d) => (d === 0 ? 'Today' : d === 1 ? '1 day' : d + ' days');

export default function Money({ accounts, openPay, openBooking, initialView }) {
  const [tab, setTab] = useState(initialView === 'received' ? 'received' : 'owed');
  return (
    <div className="page">
      <div className="page-head">
        <h1>Money</h1>
        <Chips value={tab} onChange={setTab} options={[{ value: 'owed', label: 'Money owed' }, { value: 'received', label: 'Payments received' }]} />
      </div>
      {tab === 'owed' ? <Owed accounts={accounts} openPay={openPay} openBooking={openBooking} /> : <Received accounts={accounts} openPay={openPay} />}
    </div>
  );
}

function Owed({ accounts, openPay, openBooking }) {
  const [viewKey, setViewKey] = useState('owed');
  const [q, setQ] = useState('');
  const view = VIEWS.find((v) => v.key === viewKey);
  const noPrice = viewKey === 'noprice';
  const filtered = accounts.filter((a) => view.test(a) && (!q || (a.name + ' ' + a.what + ' #' + a.id).toLowerCase().includes(q.toLowerCase())));
  const { sorted: rows, sort, toggle, setSort } = useSort(filtered, {
    guest: (a) => a.name, what: (a) => a.what, date: (a) => a.date, total: (a) => a.total, paid: (a) => a.paid, balance: (a) => a.balance, age: (a) => a.age,
  }, noPrice ? 'date' : 'age', noPrice ? 'asc' : 'desc');
  const th = { sort, toggle };
  const owed = accounts.filter(owedNow);
  const overdue = owed.filter((a) => a.overdue);
  const monthStart = TODAY.slice(0, 8) + '01';
  const thisMonth = paymentRows(accounts).filter((p) => p.date >= monthStart && p.date <= TODAY);

  const exportCsv = () => downloadCsv('folic-money-owed-' + TODAY + '.csv',
    ['Booking #', 'Name', 'For', 'Starts', 'Status', 'Total', 'Received', 'Still owed', 'Days since booked', 'Last reminder'],
    rows.map((a) => [a.id, a.name, a.what, a.date, STATUS_LABEL[a.status], a.total.toFixed(2), a.paid.toFixed(2), a.balance.toFixed(2), a.age, a.reminded]));

  return (
    <>
      <div className="kpis three">
        <div className={'kpi' + (owed.length ? ' warn' : '')}><div className="kpi-num">{money(sum(owed, (a) => a.balance))}</div><div className="kpi-label">Owed on {owed.length} approved {owed.length === 1 ? 'booking' : 'bookings'}</div></div>
        <div className={'kpi' + (overdue.length ? ' warn' : '')}><div className="kpi-num">{money(sum(overdue, (a) => a.balance))}</div><div className="kpi-label">Overdue: {overdue.length} already started</div></div>
        <div className="kpi"><div className="kpi-num">{money(sum(thisMonth, (p) => p.amount))}</div><div className="kpi-label">Received so far this month</div></div>
      </div>

      <div className="views">
        {VIEWS.map((v) => (
          <button key={v.key} className={'view' + (v.key === viewKey ? ' on' : '')} onClick={() => setViewKey(v.key)}>
            <span className="view-num">{accounts.filter(v.test).length}</span>
            <span className="view-label">{v.label}</span>
          </button>
        ))}
      </div>

      <Card>
        <div className="card-head">
          <h2>{view.label}</h2>
          <div className="toolbar">
            <input className="search" placeholder="Search name, unit or booking #" value={q} onChange={(e) => setQ(e.target.value)} />
            <SortSelect sort={sort} toggle={toggle} setSort={setSort} options={[['age', 'Days since booked'], ['balance', 'Still owed'], ['date', 'Start date'], ['guest', 'Name'], ['what', 'What it is for']]} />
            <button className="btn ghost small" onClick={exportCsv} disabled={!rows.length}>Export<span className="desk-only"> to Excel (CSV)</span></button>
          </div>
        </div>
        {noPrice && <p className="muted money-hint">These bookings came in with no price, for example the hall option "RCMP members, other dates, or a different rate". Open the booking, press Edit booking and type the total. It then shows under Money owed.</p>}
        {rows.length === 0 ? <Empty>{noPrice ? 'Every booking has a price.' : 'Nothing owed in this view.'}</Empty> : (
          <div className="table-wrap">
            <table className="cards t-money t-owed">
              <thead>
                <tr>
                  <SortTh label="Name" col="guest" {...th} />
                  <SortTh label="For" col="what" {...th} />
                  <SortTh label="Starts" col="date" {...th} />
                  <SortTh label="Total" col="total" num {...th} />
                  {!noPrice && <SortTh label="Received" col="paid" num {...th} />}
                  {!noPrice && <SortTh label="Still owed" col="balance" num {...th} />}
                  {!noPrice && <SortTh label="Booked" col="age" {...th} />}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.key} onClick={() => (noPrice ? openBooking(a.id) : openPay(a.key))}>
                    <td className="c-owner"><Who name={a.name} sub={'#' + a.id + (a.status === 'pending' ? ' · not approved yet' : '')} /></td>
                    <td data-label="For">{a.what}</td>
                    <td data-label="Starts">{fmtDate(a.date, { year: 'numeric' })}{a.overdue && <span className="sub late">Already started</span>}</td>
                    <td className="num" data-label="Total">{money(a.total)}</td>
                    {!noPrice && <td className="num" data-label="Received">{a.paid > 0 ? money(a.paid) : <span className="muted">None</span>}</td>}
                    {!noPrice && <td className="num c-owed" data-label="Still owed"><strong>{money(a.balance)}</strong></td>}
                    {!noPrice && <td data-label="Booked">{ageText(a.age)} ago{a.reminded && <span className="sub">Reminded {fmtDate(a.reminded)}</span>}</td>}
                    <td className="c-pay"><button className="btn small" onClick={(e) => { e.stopPropagation(); if (noPrice) openBooking(a.id); else openPay(a.key); }}>{noPrice ? 'Open booking' : 'Record payment'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">{rows.length} {rows.length === 1 ? 'row' : 'rows'}{!noPrice && <> · {money(sum(rows, (a) => a.balance))} still owed, including HST</>}<span className="desk-only"> · click a row to record a payment or send a reminder</span></div>
      </Card>
    </>
  );
}

function Received({ accounts, openPay }) {
  const [from, setFrom] = useState(TODAY.slice(0, 8) + '01');
  const [to, setTo] = useState(TODAY);
  const [method, setMethod] = useState('all');
  const all = paymentRows(accounts);
  const rows = all.filter((p) => p.date >= from && p.date <= to && (method === 'all' || p.method === method));
  const undated = accounts.filter((a) => a.isPaid && a.total > 0 && !a.payments.length && !a.paidOn).length;
  const setRange = (f, t) => { setFrom(f); setTo(t); };
  const year = TODAY.slice(0, 4);
  const lastMonthEnd = addDays(TODAY.slice(0, 8) + '01', -1);
  const exportCsv = () => downloadCsv('folic-payments-' + from + '-to-' + to + '.csv',
    ['Date received', 'Booking #', 'Name', 'For', 'Method', 'Amount', 'Before HST', 'HST', 'Recorded by', 'Note'],
    rows.map((p) => [p.date, p.account.id, p.account.name, p.account.what, METHOD_LABEL[p.method] || p.method, p.amount.toFixed(2), p.net.toFixed(2), p.hst.toFixed(2), p.by, p.note]));
  const byMethod = Object.keys(METHOD_LABEL).map((k) => [k, sum(rows.filter((p) => p.method === k), (p) => p.amount)]).filter(([, v]) => v > 0);

  return (
    <>
      <div className="kpis three">
        <div className="kpi"><div className="kpi-num">{money(sum(rows, (p) => p.amount))}</div><div className="kpi-label">Received, {rows.length} {rows.length === 1 ? 'payment' : 'payments'}</div></div>
        <div className="kpi"><div className="kpi-num">{money(sum(rows, (p) => p.net))}</div><div className="kpi-label">Before HST</div></div>
        <div className="kpi"><div className="kpi-num">{money(sum(rows, (p) => p.hst))}</div><div className="kpi-label">HST collected</div></div>
      </div>
      <Card>
        <div className="card-head">
          <h2>Payments received</h2>
          <div className="toolbar">
            <label className="inline">From<input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
            <label className="inline">To<input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Payment method">
              <option value="all">All methods</option>
              {Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="btn ghost small" onClick={exportCsv} disabled={!rows.length}>Export<span className="desk-only"> for the books (CSV)</span></button>
          </div>
        </div>
        <div className="range-links">
          <button className="link" onClick={() => setRange(TODAY.slice(0, 8) + '01', TODAY)}>This month</button>
          <button className="link" onClick={() => setRange(lastMonthEnd.slice(0, 8) + '01', lastMonthEnd)}>Last month</button>
          <button className="link" onClick={() => setRange(year + '-01-01', TODAY)}>This year</button>
          {byMethod.length > 0 && <span className="muted">{byMethod.map(([k, v]) => METHOD_LABEL[k] + ' ' + money(v)).join(' · ')}</span>}
        </div>
        {rows.length === 0 ? <Empty>No payments in these dates.</Empty> : (
          <div className="table-wrap">
            <table className="cards t-money">
              <thead><tr><th>Date</th><th>Name</th><th>For</th><th>Method</th><th className="num">Amount</th><th className="num">Before HST</th><th className="num">HST</th><th>Recorded by</th></tr></thead>
              <tbody>
                {rows.map((p, i) => (
                  <tr key={p.account.key + i} onClick={() => openPay(p.account.key)}>
                    <td data-label="Date">{fmtDate(p.date, { year: 'numeric' })}</td>
                    <td className="c-owner"><Who name={p.account.name} sub={'#' + p.account.id} /></td>
                    <td data-label="For">{p.account.what}</td>
                    <td data-label="Method">{METHOD_LABEL[p.method] || p.method}{p.note && <span className="sub">{p.note}</span>}</td>
                    <td className="num" data-label="Amount"><strong>{money(p.amount)}</strong></td>
                    <td className="num" data-label="Before HST">{money(p.net)}</td>
                    <td className="num" data-label="HST">{money(p.hst)}</td>
                    <td data-label="Recorded by">{p.by || <span className="muted">The website</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">
          Payments recorded here, plus cards the website charged. The HST shown is each payment's share of the HST on its booking.
          {undated > 0 && <> {undated} older paid {undated === 1 ? 'booking has' : 'bookings have'} no payment date on file and {undated === 1 ? 'is' : 'are'} not listed.</>}
        </div>
      </Card>
    </>
  );
}

// Record a payment or send a reminder for one account. Opens from Money, a booking or Storage.
export function PayDrawer({ account: a, memberById, canPay, canChange, recordPayment, sendReminder, openBooking, onClose }) {
  const m = memberById[a.memberId];
  const [f, setF] = useState({ amount: a.balance.toFixed(2), method: a.method === 'etransfer' ? 'etransfer' : 'card_terminal', date: TODAY, note: '', notify: true });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const amount = Math.round(Number(f.amount) * 100) / 100;
  const problem = !(amount > 0) ? 'Type the amount that was received.'
    : amount > a.balance + 0.005 ? 'That is more than the ' + money(a.balance) + ' still owed.'
    : !f.date || f.date > TODAY ? 'The date cannot be in the future.' : '';
  const settles = !problem && amount >= a.balance - 0.005;
  const allowed = !LIVE || canPay;
  const save = async () => {
    setBusy(true);
    const ok = await recordPayment(a, { amount, method: f.method, date: f.date, note: f.note.trim(), notify: f.notify });
    setBusy(false);
    if (ok && settles) onClose();
  };
  const remind = async () => { setBusy(true); await sendReminder(a); setBusy(false); setAsking(false); };

  return (
    <Drawer title={a.name} subtitle={a.what + ' · #' + a.id} onClose={onClose}>
      <div className="badges"><span className={'badge st-' + a.status}>{STATUS_LABEL[a.status]}</span><PayBadge payStatus={a.payStatus} /></div>
      <div className="charges">
        <div><span>Total with HST</span><span>{money(a.total)}</span></div>
        <div><span>Received</span><span>{money(a.paid)}</span></div>
        <div className="total"><span>Still owed</span><span>{money(a.balance)}</span></div>
        {a.cardOnFile && a.balance > 0 && <div className="muted">A card is on file. Recording a payment here never charges it.</div>}
      </div>

      <div className="fields pay-fields">
        <Field label="Starts">{fmtDate(a.date, { year: 'numeric' })}</Field>
        <Field label="Booked">{fmtDate(a.created, { year: 'numeric' })}</Field>
        <Field label="Email">{m?.email ? <a className="link" href={'mailto:' + m.email}>{m.email}</a> : 'None on file'}</Field>
        <Field label="Phone">{m?.phone ? <a className="link" href={'tel:' + m.phone.replace(/[^0-9+]/g, '')}>{m.phone}</a> : 'None on file'}</Field>
      </div>

      <h3>Payments received</h3>
      {a.payments.length === 0 && <div className="muted">{a.isPaid && a.total > 0 ? 'Marked paid on the website' + (a.paidOn ? ' on ' + fmtDate(a.paidOn, { year: 'numeric' }) : '') + '.' : 'None yet.'}</div>}
      {a.payments.map((p, i) => (
        <div key={i} className="list-row static">
          <span className="grow"><strong>{METHOD_LABEL[p.method] || p.method}</strong><span className="muted"> · {p.date ? fmtDate(p.date, { year: 'numeric' }) : 'no date'}{p.by ? ' · ' + p.by : ''}{p.note ? ' · ' + p.note : ''}</span></span>
          <span className="amount">{money(p.amount)}</span>
        </div>
      ))}

      {a.balance > 0 && a.status !== 'cancelled' && allowed && !asking && (
        <div className="confirm-box edit-box">
          <strong>Record a payment</strong>
          <div className="edit-grid">
            <label>Amount received ($)<input inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
            <label>Date received<input type="date" value={f.date} max={TODAY} onChange={set('date')} /></label>
            <label className="wide">How it was paid<select value={f.method} onChange={set('method')}>{HAND_METHODS.map((k) => <option key={k} value={k}>{METHOD_LABEL[k]}</option>)}</select></label>
            <label className="wide">Note, optional<input value={f.note} maxLength={200} placeholder="For example a cheque number" onChange={set('note')} /></label>
          </div>
          {a.status === 'approved' && <label className="inline check"><input type="checkbox" checked={f.notify} onChange={set('notify')} />Email {a.name} the confirmation when this pays it in full</label>}
          <p className="muted">
            {problem ? '' : settles ? 'This pays booking #' + a.id + ' in full and marks it paid' + (LIVE ? ' on folic.ca' : '') + '.' + (a.status === 'approved' && f.notify ? ' ' + a.name + ' gets the usual payment received email.' : ' No email is sent.')
              : 'This leaves ' + money(a.balance - amount) + ' still owed. No email is sent.'} No card is charged.
          </p>
          {problem && <p className="form-error">{problem}</p>}
          <div className="drawer-actions">
            <button className="btn" disabled={busy || !!problem} onClick={save}>{busy ? 'Saving…' : 'Record ' + (problem ? 'payment' : money(amount))}</button>
            {a.status === 'approved' && <button className="btn ghost" disabled={busy} onClick={() => setAsking(true)}>Send a reminder</button>}
          </div>
        </div>
      )}
      {asking && (
        <div className="confirm-box">
          <strong>Send a payment reminder?</strong>
          <p>Emails {a.name}{m?.email ? ' at ' + m.email : ''} that {money(a.balance)} is still owed on booking #{a.id}, with how to pay by e-Transfer.{a.reminded ? ' The last reminder went on ' + fmtDate(a.reminded, { year: 'numeric' }) + '.' : ''}</p>
          <div className="drawer-actions">
            <button className="btn" disabled={busy} onClick={remind}>{busy ? 'Sending…' : 'Yes, send the reminder'}</button>
            <button className="btn ghost" disabled={busy} onClick={() => setAsking(false)}>Go back</button>
          </div>
        </div>
      )}
      {a.balance > 0 && !allowed && <p className="muted">{canChange ? 'To record payments here, folic.ca needs Booking Calendar 1.80.0 or later.' : 'To record payments here, an administrator turns on changes from Camp Manager in WordPress under Booking Calendar, Camp Manager.'}</p>}
      {a.status === 'pending' && a.balance > 0 && <p className="muted small-print">This booking is not approved yet. A payment can be recorded now; approve it from the booking.</p>}
      {a.stay && <div className="drawer-actions"><button className="btn ghost" onClick={() => openBooking(a.id)}>Open booking #{a.id}</button></div>}
    </Drawer>
  );
}
