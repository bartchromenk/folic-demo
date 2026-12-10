import React from 'react';
import { RATE_CARD, MEMBERSHIP_CARD } from '../data.js';
import { Card } from './ui.jsx';

const cell = (v) => (v == null ? <span className="muted">–</span> : '$' + (Number.isInteger(v) ? v.toLocaleString('en-CA') : v.toFixed(2)));

export default function Rates() {
  return (
    <div className="page">
      <div className="page-head"><h1>Price list</h1></div>
      <p className="lede">The 2027 rates the booking forms charge, before 13% HST. Lodging rates include the 20% increase.</p>
      <Card title="Lodging and services">
        <div className="table-wrap">
          <table className="plain">
            <thead><tr><th>Item</th><th className="num">Night</th><th className="num">Week</th><th className="num">Month</th><th className="num">Season</th><th className="num">Flat</th></tr></thead>
            <tbody>
              {RATE_CARD.map((r) => (
                <tr key={r.item}>
                  <td><strong>{r.item}</strong>{r.note && <div className="sub">{r.note}</div>}</td>
                  <td className="num">{cell(r.night)}</td><td className="num">{cell(r.week)}</td><td className="num">{cell(r.month)}</td><td className="num">{cell(r.season)}</td><td className="num">{cell(r.flat)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Membership fees">
        <div className="table-wrap">
          <table className="plain">
            <thead><tr><th>Category</th><th className="num">Day pass</th><th className="num">Weekly pass</th><th className="num">Season</th><th className="num">Carload day</th><th className="num">Pickleball</th></tr></thead>
            <tbody>
              {MEMBERSHIP_CARD.map((r) => (
                <tr key={r.item}>
                  <td><strong>{r.item}</strong></td>
                  <td className="num">{cell(r.day)}</td><td className="num">{cell(r.week)}</td><td className="num">{cell(r.season)}</td><td className="num">{cell(r.carload)}</td><td className="num">{cell(r.pickleball)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
