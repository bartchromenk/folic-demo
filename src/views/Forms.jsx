import React, { useEffect, useState } from 'react';
import { Card } from './ui.jsx';
import { DEFAULTS, DOCS, PAGE, buildPdf, cleaner, fieldsOf, fitSize, roughWidth } from '../forms.js';

const STORE_KEY = 'folic-crm-form-edits-v2';
const pct = (n, of) => (n / of) * 100 + '%';
const FONT = { bold: 'bold 1em Arial, Helvetica, sans-serif', regular: '1em Arial, Helvetica, sans-serif', serif: 'bold 1em "Times New Roman", Times, serif' };

function loadEdits() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE_KEY)) }; } catch (e) { return { ...DEFAULTS }; }
}

// One printed value on the preview, placed at the same baseline the PDF uses.
function Overlay({ d, value, highlight }) {
  const text = d.text(value);
  const size = fitSize(text, d, roughWidth);
  const top = d.baseline - size * 0.845;
  const box = d.cover || [d.align === 'center' ? d.x - 40 : d.x - 1, top - 1, d.align === 'center' ? d.x + 40 : d.x + roughWidth(text, size) + 4, top + size + 1];
  const [x0, y0, x1, y1] = box;
  return (
    <div
      className={'form-overlay' + (highlight ? ' mark' : '')}
      style={{ left: pct(x0, PAGE.w), top: pct(y0, PAGE.h), width: pct(x1 - x0, PAGE.w), height: pct(y1 - y0, PAGE.h), background: highlight ? undefined : d.cover ? 'rgb(' + d.bg.join(',') + ')' : 'transparent' }}
    >
      <span style={{
        font: FONT[d.font], fontSize: (size / PAGE.w) * 100 + 'cqw', lineHeight: 1,
        top: pct(top - y0, y1 - y0),
        ...(d.align === 'center' ? { left: pct(d.x - x0, x1 - x0), transform: 'translateX(-50%)' } : { left: pct(d.x - x0, x1 - x0) }),
      }}>{text}</span>
    </div>
  );
}

export default function Forms({ notify }) {
  const [docKey, setDocKey] = useState(DOCS[0].key);
  const [values, setValues] = useState(loadEdits);
  const [highlight, setHighlight] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewSeen, setPreviewSeen] = useState(true);
  // Phones: the preview sits below the boxes, so offer a shortcut while it is off screen.
  useEffect(() => {
    const el = document.querySelector('.form-preview-card');
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setPreviewSeen(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const doc = DOCS.find((d) => d.key === docKey);
  const fields = fieldsOf(doc);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(values)); } catch (e) { /* edits stay for this visit only */ }
  }, [values]);

  const set = (id, value) => setValues((v) => ({ ...v, [id]: value }));
  const changed = (f) => values[f.id] !== f.value;
  const changes = fields.filter(changed).length;
  const empty = fields.some((f) => !f.optional && !values[f.id]);
  const undoAll = () => setValues((v) => ({ ...v, ...Object.fromEntries(fields.map((f) => [f.id, f.value])) }));
  // Forms in the same group (the English and French application form) share their values.
  const changesIn = (d) => fieldsOf(d).filter(changed).length;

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

  const input = (f) => (
    <label key={f.id} className={'form-field' + (changed(f) ? ' changed' : '') + (f.wide ? ' wide' : '') + (f.kind === 'year' ? ' plain' : '')}>
      <span>{f.label}</span>
      <input inputMode="decimal" value={values[f.id]} placeholder={f.optional ? 'blank' : ''} onChange={(e) => set(f.id, cleaner(f)(e.target.value))} aria-label={f.label} />
      {changed(f) && <button type="button" className="link" onClick={() => set(f.id, f.value)}>{f.value ? 'was ' + (f.kind === 'price' ? '$' : '') + f.value : 'was blank'}</button>}
    </label>
  );

  return (
    <div className="page">
      <div className="page-head"><h1>Forms</h1></div>
      <p className="lede">Pick a form, change a price or the year, check it on the page, then download the new PDF. No designer or developer needed.</p>

      <div className="doc-tabs" role="tablist">
        {DOCS.map((d) => (
          <button key={d.key} role="tab" aria-selected={d.key === docKey} className={'doc-tab' + (d.key === docKey ? ' on' : '')} onClick={() => setDocKey(d.key)}>
            <span>{d.label}</span>
            {changesIn(d) > 0 && <em>{changesIn(d)}</em>}
          </button>
        ))}
      </div>

      {!previewSeen && (
        <button className="jump-preview" onClick={() => document.querySelector('.form-preview-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          See the preview ↓
        </button>
      )}

      <div className="forms-grid">
        <div>
          <Card title="Edit the form">
            <div className="form-status">
              {changes === 0
                ? <span className="badge">No changes yet</span>
                : <span className="badge st-pending">{changes} {changes === 1 ? 'change' : 'changes'} not on the website yet</span>}
              {changes > 0 && <button className="link" onClick={undoAll}>Undo all changes</button>}
            </div>

            {doc.sections.map((s) => (
              <div key={s.title}>
                <h3>{s.title}</h3>
                {s.rows.map((r) => (
                  <div key={r.key} className="form-row">
                    {r.title && <div className={'form-row-title' + (r.title.length > 40 ? ' long' : '')}>{r.title}</div>}
                    <div className="form-fields">{r.fields.map(input)}</div>
                  </div>
                ))}
              </div>
            ))}

            <div className="drawer-actions">
              <button className="btn" onClick={download} disabled={busy || empty}>{busy ? 'Making the PDF…' : 'Download the new PDF'}</button>
              <button className="btn ghost" onClick={() => notify('Demo only: in the full version this replaces the PDF on the Forms page')}>Publish to the website</button>
            </div>
            {empty && <p className="form-hint">Fill in every box before downloading.</p>}
            <p className="form-hint">{doc.note} Values you have not changed stay exactly as printed.</p>
          </Card>
        </div>

        <Card className="form-preview-card">
          <div className="card-head">
            <h2>Preview</h2>
            <label className="inline"><input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} /> Highlight changes</label>
          </div>
          <div className="form-preview">
            <img key={doc.file} src={'/forms/' + doc.file + '.jpg'} alt={doc.label} />
            {fields.filter(changed).flatMap((f) => [
              ...f.draws.filter((d) => d.cover && !values[f.id]).map((d, i) => <Overlay key={f.id + 'c' + i} d={{ ...d, text: () => '' }} value="" highlight={highlight} />),
              ...(values[f.id] ? f.draws.map((d, i) => <Overlay key={f.id + i} d={d} value={values[f.id]} highlight={highlight} />) : []),
            ])}
          </div>
        </Card>
      </div>
    </div>
  );
}
