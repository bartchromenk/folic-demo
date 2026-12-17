import React, { useState } from 'react';
import { LIVE } from '../live.js';
import { cleanPrice, tidyPrice } from '../forms.js';
import { PRICE_DEFAULTS, PRICE_TABLES, changedPrices, formsPrinting } from '../prices.js';
import { Card } from './ui.jsx';

export default function Rates({ prices, setPrices, setView, notify }) {
  const [editing, setEditing] = useState(false);
  const changed = changedPrices(prices);
  const missing = changed.some((id) => !prices[id]);
  const forms = formsPrinting(changed);
  const set = (id, value) => setPrices((p) => ({ ...p, [id]: value }));
  const undoAll = () => { setPrices((p) => ({ ...p, ...Object.fromEntries(changed.map((id) => [id, PRICE_DEFAULTS[id]]))})); notify('Prices put back'); };
  const finish = () => { setEditing(false); if (changed.length) notify(LIVE ? 'The PDF forms now use these prices' : 'Saved. The forms now use these prices'); };

  const cell = (row, col, label) => {
    const id = row.ids[col];
    if (!id) return <td key={col} className="num nil" data-label={label}><span className="muted">–</span></td>;
    const isChanged = prices[id] !== PRICE_DEFAULTS[id];
    return (
      <td key={col} className={'num' + (isChanged ? ' price-changed' : '')} data-label={label}>
        {editing
          ? <span className={'form-field price-box' + (isChanged ? ' changed' : '')}>
              <input inputMode="decimal" value={prices[id]} aria-label={row.item + ', ' + label}
                onChange={(e) => set(id, cleanPrice(e.target.value))} onBlur={(e) => set(id, tidyPrice(e.target.value))} />
            </span>
          : <span className="price-now">{prices[id] ? '$' + prices[id] : 'No price'}</span>}
        {isChanged && <span className="sub">was ${PRICE_DEFAULTS[id]}</span>}
      </td>
    );
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Price list</h1>
        {editing
          ? <button className="btn" onClick={finish} disabled={missing}>Done</button>
          : <button className="btn" onClick={() => setEditing(true)}>Edit prices</button>}
      </div>
      <p className="lede">{LIVE ? 'These are the prices folic.ca charges now. You can try new prices here to make updated PDF forms. The website prices do not change, and your changes clear when you leave.' : 'Change a price once here and it changes on every form that prints it.'} All prices are before 13% HST.</p>

      {(editing || changed.length > 0) && (
        <div className="notice" role="status">
          <div className="grow">
            {changed.length === 0
              ? <span>Type over any price.{LIVE ? '' : ' Changes save as you go.'}</span>
              : <><strong>{changed.length} {changed.length === 1 ? 'price' : 'prices'} changed, not on the website yet.</strong>{' '}
                  {missing ? 'Fill in the empty box to finish.' : forms.length ? 'Forms to update: ' + forms.map((f) => f.label).join('; ') + '.' : 'No printed form shows this price.'}</>}
          </div>
          {changed.length > 0 && (
            <div className="notice-actions">
              <button className="link" onClick={undoAll}>Undo all</button>
              {forms.length > 0 && <button className="btn ghost small" onClick={() => setView('forms', forms[0].key)}>Open the forms</button>}
              {!LIVE && <button className="btn small" disabled={missing} onClick={() => notify('Demo only: the full version updates folic.ca here')}>Publish to the website</button>}
            </div>
          )}
        </div>
      )}

      {PRICE_TABLES.map((t) => (
        <Card key={t.key} title={t.title} className={t.cols.length === 1 ? 'one-price' : ''}>
          <div className="table-wrap">
            <table className="plain cards t-rates">
              <thead><tr><th>{t.first}</th>{t.cols.map(([c, label]) => <th key={c} className="num">{label}</th>)}</tr></thead>
              <tbody>
                {t.rows.map((r) => (
                  <tr key={r.item}>
                    <td className="c-item"><strong>{r.item}</strong></td>
                    {t.cols.map(([c, label]) => cell(r, c, label))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {t.key === 'hall' && <div className="table-foot">Guests have to pick one of these on the hall booking form before they can send it.</div>}
        </Card>
      ))}
    </div>
  );
}
