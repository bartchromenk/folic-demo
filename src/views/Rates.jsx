import React from 'react';
import { RATE_CARD, MEMBERSHIP_CARD } from '../data.js';
import { Card } from './ui.jsx';

const cell = (v) => (v == null ? <span className="muted">–</span> : '$' + (Number.isInteger(v) ? v.toLocaleString('en-CA') : v.toFixed(2)));
const num = (label, v) => <td className={'num' + (v == null ? ' nil' : '')} data-label={label}>{cell(v)}</td>;

export default function Rates() {
  return (
    <div className="page">
      <div className="page-head"><h1>Price list</h1></div>
      <p className="lede">The 2027 rates the booking forms charge, before 13% HST. Lodging rates include the 20% increase.</p>
      <Card title="Lodging and services">
        <div className="table-wrap">
          <table className="plain cards t-rates">
            <thead><tr><th>Item</th><th className="num">Night</th><th className="num">Week</th><th className="num">Month</th><th className="num">Season</th><th className="num">Flat</th></tr></thead>
            <tbody>
              {RATE_CARD.map((r) => (
                <tr key={r.item}>
                  <td className="c-item"><strong>{r.item}</strong>{r.note && <div className="sub">{r.note}</div>}</td>
                  {num('Night', r.night)}{num('Week', r.week)}{num('Month', r.month)}{num('Season', r.season)}{num('Flat', r.flat)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Membership fees">
        <div className="table-wrap">
          <table className="plain cards t-rates">
            <thead><tr><th>Category</th><th className="num">Day pass</th><th className="num">Weekly pass</th><th className="num">Season</th><th className="num">Carload day</th><th className="num">Pickleball</th></tr></thead>
            <tbody>
              {MEMBERSHIP_CARD.map((r) => (
                <tr key={r.item}>
                  <td className="c-item"><strong>{r.item}</strong></td>
                  {num('Day pass', r.day)}{num('Weekly pass', r.week)}{num('Season', r.season)}{num('Carload day', r.carload)}{num('Pickleball', r.pickleball)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
