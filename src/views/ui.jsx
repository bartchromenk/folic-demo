import React, { useEffect, useState } from 'react';
import { STATUS_LABEL, PAY_LABEL } from '../data.js';

// Click-to-sort for tables. `getters` maps a column key to the value to sort by.
export function useSort(rows, getters, initialKey, initialDir = 'asc') {
  const [sort, setSort] = useState({ key: initialKey, dir: initialDir });
  const get = getters[sort.key] || (() => 0);
  const sorted = [...rows].sort((a, b) => {
    const x = get(a), y = get(b);
    const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return sort.dir === 'asc' ? cmp : -cmp;
  });
  const toggle = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  return { sorted, sort, toggle, setSort };
}

export function SortTh({ label, col, sort, toggle, num }) {
  const active = sort.key === col;
  return (
    <th className={(num ? 'num ' : '') + 'sortable' + (active ? ' sorted' : '')} onClick={() => toggle(col)} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      {label}<span className="sort-arrow">{active ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}</span>
    </th>
  );
}

// Phone-sized replacement for the clickable column headings.
export function SortSelect({ options, sort, toggle, setSort }) {
  return (
    <div className="sort-mobile">
      <select value={sort.key} onChange={(e) => setSort({ key: e.target.value, dir: 'asc' })} aria-label="Sort by">
        {options.map(([col, label]) => <option key={col} value={col}>Sort by {label.toLowerCase()}</option>)}
      </select>
      <button className="btn ghost small" onClick={() => toggle(sort.key)} aria-label="Reverse the order">{sort.dir === 'asc' ? '↑' : '↓'}</button>
    </div>
  );
}

export function downloadCsv(filename, header, rows) {
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const AVATAR_TONES = ['#8f1327', '#2f6f8f', '#3f7d55', '#8a5a1f', '#6b4a8c', '#4b5563'];

export function Avatar({ name, size = 34 }) {
  const parts = name.split(' ');
  const initials = (parts[0][0] + (parts[parts.length - 1][0] || '')).toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  const tone = AVATAR_TONES[hash % AVATAR_TONES.length];
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, color: tone, background: tone + '1a' }}>
      {initials}
    </span>
  );
}

export function Who({ name, sub }) {
  return (
    <span className="who">
      <Avatar name={name} />
      <span className="who-text"><strong>{name}</strong>{sub && <span className="sub">{sub}</span>}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  return <span className={'badge st-' + status}>{STATUS_LABEL[status]}</span>;
}

export function PayBadge({ payStatus }) {
  return <span className={'badge pay-' + payStatus}>{PAY_LABEL[payStatus]}</span>;
}

export function Card({ title, action, children, className = '' }) {
  return (
    <section className={'card ' + className}>
      {(title || action) && (
        <div className="card-head">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

export function Chips({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o.value} className={'chip' + (value === o.value ? ' on' : '')} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count != null && <em>{o.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function Drawer({ title, subtitle, onClose, children }) {
  // Esc closes the panel, and the page behind it stays still while it is open.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);
  return (
    <div className="drawer-wrap" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <div className="muted">{subtitle}</div>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <div className="field">
      <div className="field-label">{label}</div>
      <div className="field-value">{children}</div>
    </div>
  );
}
