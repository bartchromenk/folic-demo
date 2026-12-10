import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fmtDate, resourceById, TODAY } from '../data.js';

// Jump-to search (Ctrl+K): type a name, member number, cabin or booking number
// and go straight to it from any screen.
export default function Palette({ nav, members, bookings, memberById, openMember, openBooking, setView, onClose }) {
  const [q, setQ] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef(null);
  useEffect(() => { input.current && input.current.focus(); }, []);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = [];
    nav.filter((n) => !needle || n.label.toLowerCase().includes(needle))
      .forEach((n) => out.push({ kind: 'Screen', title: n.label, run: () => setView(n.key) }));
    if (!needle) return out;
    members.filter((m) => (m.name + ' ' + m.number + ' ' + m.email).toLowerCase().includes(needle)).slice(0, 6)
      .forEach((m) => out.push({ kind: 'Member', title: m.name, sub: m.number + ' · ' + m.email, run: () => openMember(m.id) }));
    bookings
      .filter((b) => {
        const m = memberById[b.memberId];
        return ('#' + b.id + ' ' + m.name + ' ' + resourceById[b.resourceId].name).toLowerCase().includes(needle);
      })
      .sort((a, b) => Number(a.end < TODAY) - Number(b.end < TODAY) || a.start.localeCompare(b.start))
      .slice(0, 7)
      .forEach((b) => out.push({
        kind: 'Booking',
        title: '#' + b.id + ' · ' + memberById[b.memberId].name,
        sub: resourceById[b.resourceId].name + ' · ' + fmtDate(b.start) + ' to ' + fmtDate(b.end),
        run: () => openBooking(b.id),
      }));
    return out;
  }, [q, nav, members, bookings, memberById]);

  const choose = (item) => { if (item) { item.run(); onClose(); } };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') choose(results[Math.min(index, results.length - 1)]);
    else if (e.key === 'Escape') onClose();
  };

  return (
    <div className="palette-wrap" onClick={onClose}>
      <div className="palette" onClick={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setIndex(0); }}
          onKeyDown={onKey}
          placeholder="Jump to a member, booking, cabin or screen"
          aria-label="Jump to"
        />
        <div className="palette-list">
          {results.length === 0 && <div className="empty">Nothing matches "{q}".</div>}
          {results.map((r, i) => (
            <button key={r.kind + r.title + i} className={'palette-item' + (i === index ? ' on' : '')} onMouseEnter={() => setIndex(i)} onClick={() => choose(r)}>
              <span className="palette-kind">{r.kind}</span>
              <span className="who-text"><strong>{r.title}</strong>{r.sub && <span className="sub">{r.sub}</span>}</span>
            </button>
          ))}
        </div>
        <div className="palette-hint">Arrow keys to move, Enter to open, Esc to close</div>
      </div>
    </div>
  );
}
