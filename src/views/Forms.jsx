import React, { useEffect, useState } from 'react';
import { Card } from './ui.jsx';
import { DEFAULTS, DOCS, PAGE, PRICE_FIELDS, SECTIONS, YEARS, YEAR_BG, buildPdf, cleanPrice, cleanYear } from '../forms.js';

const STORE_KEY = 'folic-crm-form-edits-v1';
const pct = (n, of) => (n / of) * 100 + '%';

function loadEdits() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE_KEY)) }; } catch (e) { return { ...DEFAULTS }; }
}

export default function Forms({ notify }) {
  const [docKey, setDocKey] = useState('en');
  const [values, setValues] = useState(loadEdits);
  const [highlight, setHighlight] = useState(true);
  const [busy, setBusy] = useState(false);
  const doc = DOCS.find((d) => d.key === docKey);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(values)); } catch (e) { /* edits stay for this visit only */ }
  }, [values]);

  const set = (id, value) => setValues((v) => ({ ...v, [id]: value }));
  const changed = (f) => values[f.id] !== f.value;
  const changes = [...PRICE_FIELDS, ...YEARS].filter(changed).length;
  const empty = [...PRICE_FIELDS, ...YEARS].some((f) => !values[f.id]);

  const download = async () => {
    setBusy(true);
    try {
      const bytes = await buildPdf(doc, values);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'FOLIC-' + doc.file + '-updated.pdf'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('PDF downloaded');
    } catch (e) {
      notify('The PDF could not be made. Please try again.');
    }
    setBusy(false);
  };

  const input = (f, clean, extra = '') => (
    <label key={f.id} className={'form-field' + (changed(f) ? ' changed' : '') + extra}>
      <span>{f.label}</span>
      <input inputMode="decimal" value={values[f.id]} onChange={(e) => set(f.id, clean(e.target.value))} aria-label={f.label} />
      {changed(f) && <button type="button" className="link" onClick={() => set(f.id, f.value)}>was {clean === cleanPrice ? '$' : ''}{f.value}</button>}
    </label>
  );

  return (
    <div className="page">
      <div className="page-head">
        <h1>Forms</h1>
        <div className="toolbar">
          <select value={docKey} onChange={(e) => setDocKey(e.target.value)} aria-label="Form to edit">
            {DOCS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
        </div>
      </div>
      <p className="lede">Change a price or the year, check it on the form, then download the new PDF. No designer or developer needed.</p>

      <div className="forms-grid">
        <div>
          <Card title="Edit the form">
            <div className="form-status">
              {changes === 0
                ? <span className="badge">No changes yet</span>
                : <span className="badge st-pending">{changes} {changes === 1 ? 'change' : 'changes'} not on the website yet</span>}
              {changes > 0 && <button className="link" onClick={() => setValues({ ...DEFAULTS })}>Undo all changes</button>}
            </div>

            <h3>Year</h3>
            <div className="form-fields">{YEARS.map((f) => input(f, cleanYear, ' wide'))}</div>

            {SECTIONS.map((s) => (
              <div key={s.title}>
                <h3>{s.title}</h3>
                {s.rows.map((r) => (
                  <div key={r.key} className="form-row">
                    <div className="form-row-title">{r.title}</div>
                    <div className="form-fields">{r.fields.map((f) => input(f, cleanPrice))}</div>
                  </div>
                ))}
              </div>
            ))}

            <div className="drawer-actions">
              <button className="btn" onClick={download} disabled={busy || empty}>{busy ? 'Making the PDF…' : 'Download the new PDF'}</button>
              <button className="btn ghost" onClick={() => notify('Demo only: in the full version this replaces the PDF on the Forms page')}>Publish to the website</button>
            </div>
            {empty && <p className="form-hint">Fill in every box before downloading.</p>}
            <p className="form-hint">Changes apply to both the English and French form. Values you have not changed stay exactly as printed.</p>
          </Card>
        </div>

        <Card className="form-preview-card">
          <div className="card-head">
            <h2>Preview</h2>
            <label className="inline"><input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} /> Highlight changes</label>
          </div>
          <div className="form-preview">
            <img src={'/forms/' + doc.file + '.jpg'} alt={doc.label} />
            {PRICE_FIELDS.filter(changed).map((f) => (
              <div
                key={f.id}
                className={'form-overlay' + (highlight ? ' mark' : '')}
                style={{ left: pct(f.cx - f.hw, PAGE.w), top: pct(f.y - 1, PAGE.h), width: pct(f.hw * 2, PAGE.w), height: pct(13, PAGE.h) }}
              >
                <span style={values[f.id].length > 6 ? { fontSize: '0.8em' } : undefined}>${values[f.id]}</span>
              </div>
            ))}
            {YEARS.filter(changed).map((f) => (
              <div
                key={f.id}
                className={'form-overlay year' + (highlight ? ' mark' : '')}
                style={{ left: pct(f.x[docKey] - 1, PAGE.w), top: pct(f.y[docKey] - 1.5, PAGE.h), width: pct(25, PAGE.w), height: pct(14, PAGE.h), background: highlight ? undefined : 'rgb(' + YEAR_BG.join(',') + ')' }}
              >
                <span>{values[f.id]}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
