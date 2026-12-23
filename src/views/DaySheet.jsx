import React, { useState } from 'react';
import { LIVE } from '../live.js';
import { TODAY, addDays, fmtDate, fmtLong, money, resourceById } from '../data.js';
import { Card, Empty } from './ui.jsx';

// The demo has no real gate codes, so it shows made-up ones.
const DEMO_GATE = { cabin: '1234#', cottage: '2345#', hall: '3456#', camping: '4567#', tent: '4567#' };

// One page for the gate or the office: who arrives, who leaves and who stays,
// with the unit, phone, gate code and anything still owed.
export default function DaySheet({ accounts, memberById, openBooking }) {
  const [day, setDay] = useState(TODAY);
  const stays = accounts.filter((a) => a.stay && a.status !== 'cancelled');
  const sortUnit = (rows) => [...rows].sort((x, y) => x.what.localeCompare(y.what, 'en', { numeric: true }));
  const arriving = sortUnit(stays.filter((a) => a.date === day));
  const leaving = sortUnit(stays.filter((a) => a.end === day));
  const staying = sortUnit(stays.filter((a) => a.status === 'approved' && a.date < day && a.end > day));
  const owing = arriving.filter((a) => a.balance > 0);

  const table = (rows, kind) => (
    <div className="table-wrap">
      <table className="cards t-sheet">
        <thead>
          <tr><th className="tick">Done</th><th>Unit</th><th>Guest</th><th>Phone</th><th className="num">Guests</th><th>{kind === 'in' ? 'Stays until' : kind === 'out' ? 'Arrived' : 'Leaves'}</th><th>Gate code</th><th className="num">Still owed</th></tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const m = memberById[a.memberId];
            const gate = LIVE ? a.gate : DEMO_GATE[a.kind];
            return (
              <tr key={a.key} onClick={() => openBooking(a.id)}>
                <td className="tick"><span className="box" /></td>
                <td className="c-owner"><strong>{a.what}</strong>{a.status === 'pending' && <span className="sub late">Not approved yet</span>}</td>
                <td data-label="Guest">{a.name}<span className="sub">#{a.id}</span></td>
                <td data-label="Phone">{m?.phone || <span className="muted">None</span>}</td>
                <td className="num" data-label="Guests">{a.people || <span className="muted">?</span>}</td>
                <td data-label={kind === 'in' ? 'Stays until' : kind === 'out' ? 'Arrived' : 'Leaves'}>{fmtDate(kind === 'out' ? a.date : a.end, { weekday: 'short' })}{kind === 'in' && <span className="sub">{a.nights} {a.nights === 1 ? 'night' : 'nights'}</span>}</td>
                <td data-label="Gate code">{gate || <span className="muted">None</span>}</td>
                <td className="num" data-label="Still owed">{a.balance > 0 ? <strong className="late">{money(a.balance)}</strong> : a.total <= 0 ? <span className="muted">No price yet</span> : 'Paid'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="page sheet">
      <div className="page-head">
        <h1>Daily sheet</h1>
        <div className="toolbar no-print">
          <button className="btn ghost small" onClick={() => setDay(addDays(day, -1))} aria-label="The day before">←</button>
          <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Day" />
          <button className="btn ghost small" onClick={() => setDay(addDays(day, 1))} aria-label="The day after">→</button>
          {day !== TODAY && <button className="btn ghost small" onClick={() => setDay(TODAY)}>Today</button>}
          <button className="btn small" onClick={() => window.print()}>Print</button>
        </div>
      </div>
      <p className="sheet-day">{fmtLong(day)} · {arriving.length} arriving · {leaving.length} leaving · {staying.length} staying over{owing.length > 0 && <> · <strong className="late">{owing.length} arriving with money owed</strong></>}</p>

      <Card title={'Arriving (' + arriving.length + ')'}>{arriving.length ? table(arriving, 'in') : <Empty>Nobody arrives this day.</Empty>}</Card>
      <Card title={'Leaving (' + leaving.length + ')'}>{leaving.length ? table(leaving, 'out') : <Empty>Nobody leaves this day.</Empty>}</Card>
      <Card title={'Staying over (' + staying.length + ')'}>{staying.length ? table(staying, 'stay') : <Empty>Nobody else is in camp.</Empty>}</Card>
      <p className="muted small-print no-print">Gate codes come from Booking Calendar, Gate Codes on folic.ca. Keep printed copies out of public view.</p>
    </div>
  );
}
