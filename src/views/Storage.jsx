import React, { useState } from 'react';
import { LIVE } from '../live.js';
import { addDays, fmtDate, money } from '../data.js';
import { priceOf } from '../prices.js';
import { Card } from './ui.jsx';

// Live: Mark paid runs Payment received on folic.ca, after a second tap to confirm.
function LivePaid({ s, changeBooking }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!sure) return <button className="btn small ghost" onClick={() => setSure(true)}>Mark paid</button>;
  const go = async () => { setBusy(true); await changeBooking(Number(String(s.id).replace('S-', '')), 'mark_paid'); setBusy(false); setSure(false); };
  return (
    <span className="sure">
      <button className="btn small" disabled={busy} onClick={go} title={'Marks ' + money(s.total) + ' paid on folic.ca, emails the owner and charges the card on file if there is one'}>{busy ? 'Working…' : 'Confirm ' + money(s.total)}</button>
      <button className="link" disabled={busy} onClick={() => setSure(false)}>Back</button>
    </span>
  );
}

export default function Storage({ storage, memberById, openMember, updateStorage, prices, canChange, changeBooking }) {
  const owed = storage.filter((s) => !s.paid).reduce((t, s) => t + s.total, 0);
  const feet = storage.reduce((t, s) => t + s.lengthFt, 0);
  return (
    <div className="page">
      <div className="page-head"><h1>RV and boat storage</h1></div>
      <div className="kpis three">
        <div className="kpi"><div className="kpi-num">{storage.length}</div><div className="kpi-label">{LIVE ? 'Storage applications on file' : 'Units booked for winter 2027 to 2028'}</div></div>
        <div className="kpi"><div className="kpi-num">{feet} ft</div><div className="kpi-label">{LIVE ? 'Total length of those units' : 'Total length in the compound'}</div></div>
        <div className={'kpi' + (owed ? ' warn' : '')}><div className="kpi-num">{money(owed)}</div><div className="kpi-label">Not yet paid</div></div>
      </div>
      <Card>
        <div className="table-wrap">
          <table className="cards t-storage">
            <thead>
              <tr><th>ID</th><th>Owner</th><th>Unit</th><th className="num">Length</th><th>Plate</th><th>Stored</th><th>Transfers</th><th className="num">Monthly</th><th className="num">Total with HST</th><th>Payment</th></tr>
            </thead>
            <tbody>
              {storage.map((s) => {
                const m = memberById[s.memberId];
                return (
                  <tr key={s.id}>
                    <td className="c-id muted">{s.id}</td>
                    <td className="c-owner"><button className="link strong" onClick={() => openMember(m.id)}>{m.name}</button><div className="sub">{m.number}</div></td>
                    <td data-label="Unit">{s.type}<div className="sub">{s.make}</div></td>
                    <td className="num" data-label="Length">{s.lengthFt} ft</td>
                    <td data-label="Plate">{s.plate}</td>
                    <td data-label="Stored">{fmtDate(s.from)} to {fmtDate(s.to || addDays(s.from, s.months * 30), { year: 'numeric' })}<div className="sub">{s.months} months</div></td>
                    <td data-label="Transfers">{[s.toCompound && 'To compound', s.toSite && 'To site'].filter(Boolean).join(', ') || <span className="muted">None</span>}</td>
                    <td className="num" data-label="Monthly">{money(s.monthly)}</td>
                    <td className="num" data-label="Total with HST">{money(s.total)}</td>
                    <td className="c-pay">
                      {s.paid
                        ? <span className="badge pay-paid">Paid</span>
                        : LIVE && canChange ? <LivePaid s={s} changeBooking={changeBooking} />
                        : LIVE ? <span className="badge pay-awaiting_etransfer">Unpaid</span> : <button className="btn small ghost" onClick={() => updateStorage(s.id, { paid: true })}>Mark paid</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-foot">New units are charged {money(priceOf(prices, 'sto_rate'))} per foot, per month. Transfers are {money(priceOf(prices, 'sto_to_storage'))} to the compound and {money(priceOf(prices, 'sto_to_site'))} back to the site.</div>
      </Card>
    </div>
  );
}
