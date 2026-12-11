import React, { useState } from 'react';
import { addDays, fmtDate, money, resourceById, TYPE_LABEL, TODAY, STATUS_LABEL, PAY_LABEL } from '../data.js';
import { Card, Empty, PayBadge, StatusBadge, Who, SortTh, SortSelect, useSort, downloadCsv } from './ui.jsx';

// One-click views: each is the question the office actually asks.
const WEEK_OUT = addDays(TODAY, 7);
const VIEWS = [
  { key: 'current', label: 'Current and upcoming', test: (b) => b.end >= TODAY && b.status !== 'cancelled' },
  { key: 'today', label: 'Arriving today', test: (b) => b.status !== 'cancelled' && b.start === TODAY },
  { key: 'approve', label: 'Needs approval', test: (b) => b.status === 'pending' },
  { key: 'arriving', label: 'Arriving in the next 7 days', test: (b) => b.status !== 'cancelled' && b.start >= TODAY && b.start < WEEK_OUT },
  { key: 'incamp', label: 'In camp right now', test: (b) => b.status === 'approved' && b.start <= TODAY && b.end > TODAY },
  { key: 'out', label: 'Checking out today', test: (b) => b.status !== 'cancelled' && b.end === TODAY },
  { key: 'unpaid', label: 'Waiting on e-Transfer', test: (b) => b.status !== 'cancelled' && b.payStatus === 'awaiting_etransfer' },
  { key: 'long', label: 'Staying a week or more', test: (b) => b.status !== 'cancelled' && b.end >= TODAY && b.nights >= 7 },
  { key: 'past', label: 'Past stays', test: (b) => b.end < TODAY && b.status !== 'cancelled' },
  { key: 'cancelled', label: 'Cancelled', test: (b) => b.status === 'cancelled' },
  { key: 'all', label: 'Everything', test: () => true },
];

export default function Bookings({ bookings, memberById, openBooking, initialView }) {
  const [q, setQ] = useState('');
  const [viewKey, setViewKey] = useState(VIEWS.some((v) => v.key === initialView) ? initialView : 'current');
  const [type, setType] = useState('all');
  const view = VIEWS.find((v) => v.key === viewKey);

  const filtered = bookings.filter((b) => {
    const m = memberById[b.memberId];
    const r = resourceById[b.resourceId];
    if (!view.test(b)) return false;
    if (type !== 'all' && r.type !== type) return false;
    if (q) {
      const hay = (m.name + ' ' + m.number + ' ' + m.email + ' ' + r.name + ' #' + b.id).toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const { sorted: rows, sort, toggle, setSort } = useSort(filtered, {
    id: (b) => b.id,
    guest: (b) => memberById[b.memberId].last + ' ' + memberById[b.memberId].first,
    resource: (b) => resourceById[b.resourceId].name,
    start: (b) => b.start,
    end: (b) => b.end,
    nights: (b) => b.nights,
    total: (b) => b.total,
    status: (b) => b.status,
    pay: (b) => b.payStatus,
  }, 'start');

  const total = rows.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.total, 0);
  const th = { sort, toggle };

  const exportCsv = () =>
    downloadCsv(
      'folic-bookings-' + viewKey + '.csv',
      ['Booking #', 'Guest', 'Member #', 'Email', 'Phone', 'Resource', 'Check-in', 'Check-out', 'Nights', 'Subtotal', 'HST', 'Total', 'Status', 'Payment'],
      rows.map((b) => {
        const m = memberById[b.memberId];
        return [b.id, m.name, m.number, m.email, m.phone, resourceById[b.resourceId].name, b.start, b.end, b.nights, b.subtotal.toFixed(2), b.hst.toFixed(2), b.total.toFixed(2), STATUS_LABEL[b.status], PAY_LABEL[b.payStatus]];
      })
    );

  return (
    <div className="page">
      <div className="page-head">
        <h1>Bookings</h1>
        <input className="search" placeholder="Search name, member #, email, cabin or booking #" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="views">
        {VIEWS.map((v) => (
          <button key={v.key} className={'view' + (v.key === viewKey ? ' on' : '')} onClick={() => setViewKey(v.key)}>
            <span className="view-num">{bookings.filter(v.test).length}</span>
            <span className="view-label">{v.label}</span>
          </button>
        ))}
      </div>

      <Card>
        <div className="card-head">
          <h2>{view.label}</h2>
          <div className="toolbar">
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Resource type">
              <option value="all">All resources</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <SortSelect sort={sort} toggle={toggle} setSort={setSort} options={[['start', 'Check-in'], ['end', 'Check-out'], ['guest', 'Guest'], ['resource', 'Resource'], ['nights', 'Nights'], ['total', 'Total'], ['status', 'Status'], ['pay', 'Payment'], ['id', 'Booking number']]} />
            <button className="btn ghost small" onClick={exportCsv} disabled={!rows.length}>Export<span className="desk-only"> to Excel (CSV)</span></button>
          </div>
        </div>
        {rows.length === 0 ? <Empty>Nothing in this view right now.</Empty> : (
          <div className="table-wrap">
            <table className="cards t-bookings">
              <thead>
                <tr>
                  <SortTh label="#" col="id" {...th} />
                  <SortTh label="Guest" col="guest" {...th} />
                  <SortTh label="Resource" col="resource" {...th} />
                  <SortTh label="Check-in" col="start" {...th} />
                  <SortTh label="Check-out" col="end" {...th} />
                  <SortTh label="Nights" col="nights" num {...th} />
                  <SortTh label="Total" col="total" num {...th} />
                  <SortTh label="Status" col="status" {...th} />
                  <SortTh label="Payment" col="pay" {...th} />
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => {
                  const m = memberById[b.memberId];
                  return (
                    <tr key={b.id} onClick={() => openBooking(b.id)} className={b.status === 'cancelled' ? 'dim' : ''}>
                      <td className="c-id muted">{b.id}</td>
                      <td className="c-guest"><Who name={m.name} sub={m.number} /></td>
                      <td className="c-res">{resourceById[b.resourceId].name}{b.event && <span className="sub">{b.event}</span>}</td>
                      <td className="c-in">{fmtDate(b.start)}</td>
                      <td className="c-out">{fmtDate(b.end)}</td>
                      <td className="c-nights num">{b.nights}<span className="unit"> {b.nights === 1 ? 'night' : 'nights'}</span></td>
                      <td className="c-total num">{money(b.total)}</td>
                      <td className="c-status"><StatusBadge status={b.status} /></td>
                      <td className="c-pay"><PayBadge payStatus={b.payStatus} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">{rows.length} bookings · {money(total)} including HST<span className="desk-only"> · click any column heading to sort</span></div>
      </Card>
    </div>
  );
}
