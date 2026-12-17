import React, { useState } from 'react';
import { TODAY, addDays, diffDays, fmtDate, weekday, RESOURCES } from '../data.js';
import { Card } from './ui.jsx';

const SPAN = 21;
const UNITS = RESOURCES.filter((r) => r.single);
const SHARED = RESOURCES.filter((r) => !r.single);
const DAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarView({ bookings, memberById, openBooking }) {
  const [from, setFrom] = useState(addDays(TODAY, -3));
  const days = Array.from({ length: SPAN }, (_, i) => addDays(from, i));
  const to = addDays(from, SPAN);
  const live = bookings.filter((b) => b.status !== 'cancelled' && b.start < to && b.end > from);

  const bar = (b) => {
    const startIdx = Math.max(0, diffDays(from, b.start));
    const endIdx = Math.min(SPAN, diffDays(from, b.end));
    const clippedL = b.start < from, clippedR = b.end > to;
    return (
      <button
        key={b.id}
        className={'cal-bar st-' + b.status + (clippedL ? ' clip-l' : '') + (clippedR ? ' clip-r' : '')}
        style={{ left: (startIdx / SPAN) * 100 + '%', width: ((endIdx - startIdx) / SPAN) * 100 + '%' }}
        onClick={() => openBooking(b.id)}
        title={memberById[b.memberId].name + ' · ' + fmtDate(b.start) + ' to ' + fmtDate(b.end)}
      >
        <span>{memberById[b.memberId].last}</span>
      </button>
    );
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Calendar</h1>
        <div className="cal-nav">
          <button className="btn ghost small" onClick={() => setFrom(addDays(from, -7))}>‹ Week</button>
          <button className="btn ghost small" onClick={() => setFrom(addDays(TODAY, -3))}>Today</button>
          <button className="btn ghost small" onClick={() => setFrom(addDays(from, 7))}>Week ›</button>
          <span className="cal-range">{fmtDate(from)} to {fmtDate(addDays(to, -1), { year: 'numeric' })}</span>
        </div>
      </div>
      <Card className="cal-card">
        <div className="cal">
          <div className="cal-row cal-head">
            <div className="cal-name" />
            <div className="cal-track">
              {days.map((d) => (
                <div key={d} className={'cal-day' + (d === TODAY ? ' today' : '') + ([0, 6].includes(weekday(d)) ? ' weekend' : '')}>
                  <span>{DAY[weekday(d)]}</span>
                  <strong>{fmtDate(d, { month: undefined })}</strong>
                </div>
              ))}
            </div>
          </div>
          {UNITS.map((u) => (
            <div key={u.id} className="cal-row">
              <div className="cal-name">{u.name}</div>
              <div className="cal-track">
                {days.map((d) => <div key={d} className={'cal-cell' + (d === TODAY ? ' today' : '') + ([0, 6].includes(weekday(d)) ? ' weekend' : '')} />)}
                {live.filter((b) => b.resourceId === u.id).map(bar)}
              </div>
            </div>
          ))}
          {SHARED.map((u) => (
            <div key={u.id} className="cal-row shared">
              <div className="cal-name">{u.name}<small>parties per night</small></div>
              <div className="cal-track">
                {days.map((d) => {
                  const n = live.filter((b) => b.resourceId === u.id && b.start <= d && b.end > d).length;
                  return <div key={d} className={'cal-cell tally' + (d === TODAY ? ' today' : '') + (n ? ' has' : '')}>{n || ''}</div>;
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="legend">
          <span className="sw st-approved" /> Approved <span className="sw st-pending" /> Pending approval · Select a booking to open it.
          {SHARED.length > 0 && ' ' + SHARED.map((r) => r.name).join(' and ') + (SHARED.length === 1 ? ' is' : ' are') + ' not assigned to numbered sites, so they show a nightly count.'}
        </div>
      </Card>
    </div>
  );
}
