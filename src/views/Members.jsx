import React, { useMemo, useState } from 'react';
import { SEASON, CATEGORY_LABEL, fmtDate, money } from '../data.js';
import { Card, Chips, Empty, Who, SortTh, SortSelect, useSort, downloadCsv } from './ui.jsx';

export default function Members({ members, bookings, openMember }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [pass, setPass] = useState('any');

  const stats = useMemo(() => {
    const s = {};
    bookings.forEach((b) => {
      if (b.status === 'cancelled' || !b.start.startsWith(SEASON)) return;
      const x = (s[b.memberId] = s[b.memberId] || { count: 0, spend: 0, last: '' });
      x.count++;
      x.spend += b.total;
      if (b.start > x.last) x.last = b.start;
    });
    return s;
  }, [bookings]);
  const stat = (m) => stats[m.id] || { count: 0, spend: 0, last: '' };

  const filtered = members.filter((m) => {
    if (cat !== 'all' && m.category !== cat) return false;
    if (pass === 'yes' && !m.seasonPass) return false;
    if (pass === 'no' && m.seasonPass) return false;
    if (pass === 'nostay' && stat(m).count > 0) return false;
    if (q && !(m.name + ' ' + m.number + ' ' + m.email + ' ' + m.city).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const { sorted: rows, sort, toggle, setSort } = useSort(filtered, {
    number: (m) => m.number,
    name: (m) => m.last + ' ' + m.first,
    category: (m) => m.category,
    pass: (m) => (m.seasonPass ? 0 : 1),
    city: (m) => m.city,
    stays: (m) => stat(m).count,
    spend: (m) => stat(m).spend,
    last: (m) => stat(m).last,
  }, 'name');
  const th = { sort, toggle };

  const exportCsv = () =>
    downloadCsv(
      'folic-members.csv',
      ['Member #', 'First name', 'Last name', 'Category', 'Season pass', 'Email', 'Phone', 'City', 'Stays', 'Booked this season', 'Latest stay'],
      rows.map((m) => [m.number, m.first, m.last, CATEGORY_LABEL[m.category], m.seasonPass ? 'Yes' : 'No', m.email, m.phone, m.city, stat(m).count, stat(m).spend.toFixed(2), stat(m).last])
    );

  return (
    <div className="page">
      <div className="page-head">
        <h1>Members</h1>
        <input className="search" placeholder="Search name, member #, email or city" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="filters">
        <Chips value={cat} onChange={setCat} options={[
          { value: 'all', label: 'All', count: members.length },
          ...Object.entries(CATEGORY_LABEL).map(([k, v]) => ({ value: k, label: v, count: members.filter((m) => m.category === k).length })),
        ]} />
        <select value={pass} onChange={(e) => setPass(e.target.value)} aria-label="Narrow members">
          <option value="any">Everyone</option>
          <option value="yes">Has a {SEASON} season pass</option>
          <option value="no">No season pass yet</option>
          <option value="nostay">Has not booked this season</option>
        </select>
        <SortSelect sort={sort} toggle={toggle} setSort={setSort} options={[['name', 'Name'], ['spend', 'Booked this season'], ['stays', 'Stays'], ['last', 'Latest stay'], ['category', 'Category'], ['pass', 'Season pass'], ['city', 'City'], ['number', 'Member number']]} />
        <span className="spacer" />
        <button className="btn ghost small" onClick={exportCsv} disabled={!rows.length}>Export<span className="desk-only"> to Excel (CSV)</span></button>
      </div>
      <Card>
        {rows.length === 0 ? <Empty>No members match.</Empty> : (
          <div className="table-wrap">
            <table className="cards t-members">
              <thead>
                <tr>
                  <SortTh label="Member #" col="number" {...th} />
                  <SortTh label="Name" col="name" {...th} />
                  <SortTh label="Category" col="category" {...th} />
                  <SortTh label="Season pass" col="pass" {...th} />
                  <SortTh label="City" col="city" {...th} />
                  <SortTh label="Stays" col="stays" num {...th} />
                  <SortTh label="Booked this season" col="spend" num {...th} />
                  <SortTh label="Latest stay" col="last" {...th} />
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => {
                  const s = stat(m);
                  return (
                    <tr key={m.id} onClick={() => openMember(m.id)}>
                      <td className="c-num muted">{m.number}</td>
                      <td className="c-name"><Who name={m.name} sub={m.email} /></td>
                      <td className="c-cat"><span className={'badge cat-' + m.category}>{CATEGORY_LABEL[m.category]}</span></td>
                      <td className={'c-pass' + (m.seasonPass ? '' : ' nil')}>{m.seasonPass ? <span className="badge pay-paid">{SEASON} pass</span> : <span className="muted">None</span>}</td>
                      <td className="c-city">{m.city}</td>
                      <td className="c-stays num">{s.count}<span className="unit"> {s.count === 1 ? 'stay' : 'stays'}</span></td>
                      <td className="c-spend num">{money(s.spend)}</td>
                      <td className={'c-last' + (s.last ? '' : ' nil')}><span className="unit">last </span>{s.last ? fmtDate(s.last) : <span className="muted">None</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">{rows.length} members<span className="desk-only"> · click any column heading to sort</span></div>
      </Card>
    </div>
  );
}
