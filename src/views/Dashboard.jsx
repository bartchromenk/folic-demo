import React, { useEffect, useState } from 'react';
import { buildBriefing, briefingText } from '../briefing.js';
import { LIVE, api } from '../live.js';
import { SEASON, TODAY, addDays, fmtDate, weekday, money, money0, resourceById, RESOURCES, TYPE_LABEL } from '../data.js';
import { Avatar, Card, Empty, PayBadge, downloadCsv } from './ui.jsx';

const SINGLE_UNITS = RESOURCES.filter((r) => r.single && r.type !== 'hall');
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Dashboard({ bookings, memberById, openBooking, openMember, updateBooking, setView, notify, refreshData, canChange, accounts }) {
  const owedAll = accounts.filter((a) => a.status === 'approved' && a.balance > 0);
  const rules = buildBriefing(bookings, memberById);
  // On the live site Claude writes the summary; the rule-built one shows while it loads or if it fails.
  const [ai, setAi] = useState({ state: LIVE ? 'loading' : 'off' });
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    if (!LIVE) return;
    let gone = false;
    api('GET', 'summary')
      .then((out) => { if (!gone) setAi(out.off ? { state: 'off' } : { state: 'ready', ...out }); })
      .catch((e) => { if (!gone) setAi({ state: 'failed', error: e.message }); });
    return () => { gone = true; };
  }, [bookings]);
  // Refresh: read folic.ca again and have Claude write a new briefing (once a minute at most).
  const [writing, setWriting] = useState(false);
  const rewrite = async () => {
    setWriting(true);
    try {
      const out = await api('POST', 'summary', {});
      setAi(out.off ? { state: 'off' } : { state: 'ready', ...out });
      setPlain(false);
      if (refreshData) await refreshData(false);
    } catch (e) {
      if (notify) notify(e.message); else setAi({ state: 'failed', error: e.message });
    } finally { setWriting(false); }
  };
  const writtenAt = ai.at ? new Date(ai.at).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' }) : '';
  const useAi = ai.state === 'ready' && !plain;
  const briefing = useAi ? { ...rules, headline: ai.headline, points: ai.points.map((text) => ({ text, tone: 'ai' })) } : rules;
  const [copied, setCopied] = useState(false);
  const copyBriefing = async () => {
    try { await navigator.clipboard.writeText(briefingText(briefing)); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch (e) { /* clipboard blocked: the Print button still works */ }
  };
  const exportRoster = () =>
    downloadCsv('folic-in-camp-' + TODAY + '.csv', ['Unit', 'Guest', 'Member #', 'Phone', 'Party size', 'Checked in', 'Checks out'],
      briefing.roster.map((r) => { const m = memberById[r.booking.memberId]; return [r.unit, r.name, m.number, m.phone, r.people, r.booking.start, r.until]; }));
  const live = bookings.filter((b) => b.status !== 'cancelled');
  const arrivals = live.filter((b) => b.start === TODAY);
  const departures = live.filter((b) => b.end === TODAY);
  const inCamp = live.filter((b) => b.status === 'approved' && b.start <= TODAY && b.end > TODAY);
  const unitsTonight = inCamp.filter((b) => resourceById[b.resourceId].single && resourceById[b.resourceId].type !== 'hall').length;
  const pending = bookings.filter((b) => b.status === 'pending');
  const awaiting = live.filter((b) => b.payStatus === 'awaiting_etransfer');
  const outstanding = awaiting.reduce((s, b) => s + b.total, 0);
  const paid = bookings.filter((b) => b.status === 'approved' && b.payStatus === 'paid' && b.start.startsWith(SEASON));
  const revenue = paid.reduce((s, b) => s + b.subtotal, 0);

  const days = Array.from({ length: 14 }, (_, i) => addDays(TODAY, i));
  const occupancy = days.map((day) =>
    live.filter((b) => b.start <= day && b.end > day && SINGLE_UNITS.some((u) => u.id === b.resourceId)).length
  );

  const byType = Object.keys(TYPE_LABEL).map((type) => ({
    type,
    total: paid.filter((b) => resourceById[b.resourceId].type === type).reduce((s, b) => s + b.subtotal, 0),
  }));
  const maxType = Math.max(...byType.map((t) => t.total), 1);

  const row = (b, kind) => (
    <button key={kind + b.id} className="list-row" onClick={() => openBooking(b.id)}>
      <Avatar name={memberById[b.memberId].name} size={30} />
      <span className="grow">
        <strong>{memberById[b.memberId].name}</strong>
        <span className="muted"> · {resourceById[b.resourceId].name}</span>
      </span>
      <span className="muted row-meta">{kind === 'in' ? b.nights + (b.nights === 1 ? ' night' : ' nights') : 'checking out'}</span>
      <PayBadge payStatus={b.payStatus} />
    </button>
  );

  return (
    <div className="page">
      <div className="brief-grid">
        <section className="card brief">
          <div className="card-head">
            <div className="brief-title"><span className="spark">✦</span><h2>Daily briefing</h2></div>
            <div className="toolbar no-print">
              {LIVE && ai.state !== 'off' && (
                <button className="btn ghost small" onClick={rewrite} disabled={writing || ai.state === 'loading'} title="Get the latest bookings and have Claude write a new briefing">
                  {writing ? 'Writing…' : 'Refresh'}
                </button>
              )}
              <button className="btn ghost small" onClick={copyBriefing}>{copied ? 'Copied' : 'Copy'}</button>
              <button className="btn ghost small" onClick={() => window.print()}>Print</button>
            </div>
          </div>
          <p className="brief-headline">{briefing.headline}</p>
          <ul className="brief-points">
            {briefing.points.map((p, i) => <li key={i} className={'tone-' + p.tone}>{p.text}</li>)}
          </ul>
          <div className="brief-foot">
            {writing ? 'Claude is writing a new briefing…'
              : useAi ? 'Written by Claude' + (writtenAt ? ' at ' + writtenAt : '') + ' from the bookings. Check the details before acting on them.'
              : ai.state === 'loading' ? 'Claude is writing today\'s summary…'
              : ai.state === 'failed' ? 'Claude summary not available (' + ai.error + '). Showing the standard briefing.'
              : 'Written automatically from today\'s bookings.'}
            {ai.state === 'ready' && <> <button className="link no-print" onClick={() => setPlain(!plain)}>{plain ? 'Show Claude\'s summary' : 'Show the standard briefing'}</button></>}
          </div>
        </section>

        <section className="card roster">
          <div className="card-head">
            <h2>Who is in camp tonight</h2>
            <button className="btn ghost small no-print" onClick={exportRoster}>Export list</button>
          </div>
          {briefing.roster.length === 0 && <Empty>Nobody is booked in tonight.</Empty>}
          <div className="roster-list">
            {briefing.roster.map((r) => (
              <div key={r.booking.id} className="roster-row">
                <span className="roster-unit">{r.unit}</span>
                <span className="grow">
                  <button className="link strong" onClick={() => openMember(r.booking.memberId)}>{r.name}</button>
                  <span className="sub">{r.people ? r.people + (r.people === 1 ? ' guest · ' : ' guests · ') : ''}until {fmtDate(r.until)}</span>
                </span>
                {r.arrivedToday && <span className="badge pay-card_on_file">Arrives today</span>}
                <button className="link no-print" onClick={() => openBooking(r.booking.id)}>Booking</button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="kpis no-print">
        <button className="kpi" onClick={() => setView('bookings', 'today')}><div className="kpi-num">{arrivals.length}</div><div className="kpi-label">Arriving today</div></button>
        <button className="kpi" onClick={() => setView('bookings', 'out')}><div className="kpi-num">{departures.length}</div><div className="kpi-label">Departing today</div></button>
        <button className="kpi" onClick={() => setView('calendar')}><div className="kpi-num">{unitsTonight}<span className="kpi-of"> / {SINGLE_UNITS.length}</span></div><div className="kpi-label">Cabins and cottage occupied tonight</div></button>
        <button className={'kpi' + (pending.length ? ' warn' : '')} onClick={() => setView('bookings', 'approve')}><div className="kpi-num">{pending.length}</div><div className="kpi-label">Waiting for approval</div></button>
        <button className={'kpi' + (owedAll.length ? ' warn' : '')} onClick={() => setView('money')}><div className="kpi-num">{money0(owedAll.reduce((s, a) => s + a.balance, 0))}</div><div className="kpi-label">Owed on {owedAll.length} approved {owedAll.length === 1 ? 'booking' : 'bookings'}</div></button>
        <div className="kpi"><div className="kpi-num">{money0(revenue)}</div><div className="kpi-label">Paid this season, before HST</div></div>
      </div>

      <div className="grid-2 no-print">
        <Card title="Today at the camp" action={<button className="link" onClick={() => setView('sheet')}>Daily sheet</button>}>
          {arrivals.length + departures.length === 0 && <Empty>No arrivals or departures today.</Empty>}
          {arrivals.length > 0 && <div className="list-label">Arrivals</div>}
          {arrivals.map((b) => row(b, 'in'))}
          {departures.length > 0 && <div className="list-label">Departures</div>}
          {departures.map((b) => row(b, 'out'))}
        </Card>

        <Card title="Needs your attention" action={<button className="link" onClick={() => setView('bookings', 'approve')}>See all</button>}>
          {pending.length + awaiting.length === 0 && <Empty>Nothing waiting. All caught up.</Empty>}
          {pending.slice(0, 5).map((b) => (
            <div key={'p' + b.id} className="list-row static">
              <span className="grow" onClick={() => openBooking(b.id)} role="button">
                <strong>{memberById[b.memberId].name}</strong>
                <span className="muted"> · {resourceById[b.resourceId].name} · {fmtDate(b.start)} to {fmtDate(b.end)}</span>
              </span>
              <span className="amount">{money(b.total)}</span>
              {!LIVE && <button className="btn small" onClick={() => updateBooking(b.id, { status: 'approved', payStatus: b.method === 'card' ? 'paid' : 'awaiting_etransfer' })}>Approve</button>}
              {canChange && <button className="btn small" onClick={() => openBooking(b.id)}>Review</button>}
            </div>
          ))}
          {pending.length > 5 && <button className="link more" onClick={() => setView('bookings', 'approve')}>and {pending.length - 5} more pending, see them all</button>}
          {awaiting.filter((b) => b.status === 'approved').slice(0, 4).map((b) => (
            <div key={'a' + b.id} className="list-row static">
              <span className="grow" onClick={() => openBooking(b.id)} role="button">
                <strong>{memberById[b.memberId].name}</strong>
                <span className="muted"> · e-Transfer for {resourceById[b.resourceId].name}, arrives {fmtDate(b.start)}</span>
              </span>
              <span className="amount">{money(b.total)}</span>
              {!LIVE && <button className="btn small ghost" onClick={() => updateBooking(b.id, { payStatus: 'paid' })}>Mark received</button>}
              {canChange && <button className="btn small ghost" onClick={() => openBooking(b.id)}>Review</button>}
            </div>
          ))}
        </Card>
      </div>

      <div className="grid-2 no-print">
        <Card title="Next 14 nights: cabins and cottage">
          <div className="bars">
            {days.map((day, i) => (
              <div key={day} className="bar-col" title={occupancy[i] + ' of ' + SINGLE_UNITS.length + ' occupied'}>
                <div className="bar-num">{occupancy[i]}</div>
                <div className="bar-track"><div className={'bar-fill' + ([5, 6].includes(weekday(day)) ? ' weekend' : '')} style={{ height: (occupancy[i] / SINGLE_UNITS.length) * 100 + '%' }} /></div>
                <div className="bar-day">{DAY[weekday(day)]}</div>
                <div className="bar-date">{fmtDate(day, { month: undefined })}</div>
              </div>
            ))}
          </div>
          <div className="legend"><span className="sw weekend" /> Friday and Saturday nights <span className="sw" /> Other nights · out of {SINGLE_UNITS.length} units</div>
        </Card>

        <Card title="Paid revenue by type, before HST">
          <div className="hbars">
            {byType.map((t) => (
              <div key={t.type} className="hbar">
                <div className="hbar-label">{TYPE_LABEL[t.type]}</div>
                <div className="hbar-track"><div className="hbar-fill" style={{ width: (t.total / maxType) * 100 + '%' }} /></div>
                <div className="hbar-value">{money0(t.total)}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
