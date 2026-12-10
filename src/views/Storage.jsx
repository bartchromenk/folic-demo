import React from 'react';
import { addDays, fmtDate, money } from '../data.js';
import { Card } from './ui.jsx';

export default function Storage({ storage, memberById, openMember, updateStorage }) {
  const owed = storage.filter((s) => !s.paid).reduce((t, s) => t + s.total, 0);
  const feet = storage.reduce((t, s) => t + s.lengthFt, 0);
  return (
    <div className="page">
      <div className="page-head"><h1>RV and boat storage</h1></div>
      <div className="kpis three">
        <div className="kpi"><div className="kpi-num">{storage.length}</div><div className="kpi-label">Units booked for winter 2027 to 2028</div></div>
        <div className="kpi"><div className="kpi-num">{feet} ft</div><div className="kpi-label">Total length in the compound</div></div>
        <div className={'kpi' + (owed ? ' warn' : '')}><div className="kpi-num">{money(owed)}</div><div className="kpi-label">Not yet paid</div></div>
      </div>
      <Card>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th><th>Owner</th><th>Unit</th><th className="num">Length</th><th>Plate</th><th>Stored</th><th>Transfers</th><th className="num">Monthly</th><th className="num">Total with HST</th><th>Payment</th></tr>
            </thead>
            <tbody>
              {storage.map((s) => {
                const m = memberById[s.memberId];
                return (
                  <tr key={s.id}>
                    <td className="muted">{s.id}</td>
                    <td><button className="link strong" onClick={() => openMember(m.id)}>{m.name}</button><div className="sub">{m.number}</div></td>
                    <td>{s.type}<div className="sub">{s.make}</div></td>
                    <td className="num">{s.lengthFt} ft</td>
                    <td>{s.plate}</td>
                    <td>{fmtDate(s.from)} to {fmtDate(addDays(s.from, s.months * 30), { year: 'numeric' })}<div className="sub">{s.months} months</div></td>
                    <td>{[s.toCompound && 'To compound', s.toSite && 'To site'].filter(Boolean).join(', ') || <span className="muted">None</span>}</td>
                    <td className="num">{money(s.monthly)}</td>
                    <td className="num">{money(s.total)}</td>
                    <td>
                      {s.paid
                        ? <span className="badge pay-paid">Paid</span>
                        : <button className="btn small ghost" onClick={() => updateStorage(s.id, { paid: true })}>Mark paid</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-foot">Storage is $1.50 per foot, per month. Transfers are $50 to the compound and $75 back to the site.</div>
      </Card>
    </div>
  );
}
