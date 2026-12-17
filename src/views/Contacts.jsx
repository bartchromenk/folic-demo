import React, { useEffect, useRef } from 'react';
import { LIVE } from '../live.js';
import { sampleContacts } from '../data.js';
import { MAX_CONTACTS, drawContacts } from '../contacts.js';
import { Card, Empty } from './ui.jsx';

const FIELDS = [['role', 'Position', 'For example: Head Lifeguard'], ['name', 'Name', 'Leave blank or type TBD'], ['email', 'Email', ''], ['phone', 'Phone', 'Optional']];

export default function Contacts({ contacts, setContacts, notify }) {
  const canvas = useRef(null);
  useEffect(() => { drawContacts(canvas.current, contacts); }, [contacts]);

  const changed = !LIVE && JSON.stringify(contacts) !== JSON.stringify(sampleContacts());
  const full = contacts.length >= MAX_CONTACTS;
  const set = (id, key, value) => setContacts((list) => list.map((c) => (c.id === id ? { ...c, [key]: value } : c)));
  const move = (i, by) => setContacts((list) => { const next = [...list]; const [c] = next.splice(i, 1); next.splice(i + by, 0, c); return next; });
  const remove = (c) => { setContacts((list) => list.filter((x) => x.id !== c.id)); notify((c.role || 'Box') + ' removed'); };
  const add = () => setContacts((list) => [...list, { id: Math.max(0, ...list.map((c) => c.id)) + 1, role: '', name: '', email: '', phone: '' }]);
  const undoAll = () => { setContacts(sampleContacts); notify('Contact list put back'); };

  const download = () => canvas.current.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'FOLIC-contact-list.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Picture downloaded');
  }, 'image/png');

  return (
    <div className="page">
      <div className="page-head"><h1>Contact list</h1></div>
      <p className="lede">{LIVE ? 'Keep the contact list up to date and download the picture. This does not change the website by itself.' : 'Change who is on the Contact Us page. The picture redraws itself as you type.'}</p>
      <div className="forms-grid">
        <Card title="Edit the list">
          <div className="form-status">
            {changed ? <span className="badge st-pending">Changes not on the website yet</span> : <span className="badge">{LIVE ? 'Saved for all staff as you type' : 'No changes yet'}</span>}
            {changed && <button className="link" onClick={undoAll}>Undo all changes</button>}
          </div>
          {contacts.length === 0 && <Empty>No contacts left. Add one below.</Empty>}
          {contacts.map((c, i) => (
            <fieldset key={c.id} className="contact-edit">
              <legend>{c.role || 'New contact'}</legend>
              <div className="contact-tools">
                <button className="btn ghost small" onClick={() => move(i, -1)} disabled={i === 0} aria-label={'Move ' + (c.role || 'contact') + ' up'}>↑</button>
                <button className="btn ghost small" onClick={() => move(i, 1)} disabled={i === contacts.length - 1} aria-label={'Move ' + (c.role || 'contact') + ' down'}>↓</button>
                <button className="btn danger small" onClick={() => remove(c)}>Remove</button>
              </div>
              <div className="contact-fields">
                {FIELDS.map(([key, label, hint]) => (
                  <label key={key} className="text-field"><span>{label}</span>
                    <input type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'} value={c[key]} placeholder={hint} maxLength={60} autoComplete="off" onChange={(e) => set(c.id, key, e.target.value)} />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button className="btn ghost" onClick={add} disabled={full}>Add a contact</button>
          {full && <p className="form-hint">The page holds {MAX_CONTACTS} contacts. Remove one to add another.</p>}
          <div className="drawer-actions">
            <button className="btn" onClick={download} disabled={!contacts.length}>Download the new picture</button>
            {!LIVE && <button className="btn ghost" onClick={() => notify('Demo only: the full version updates Contact Us here')}>Publish to the website</button>}
          </div>
        </Card>
        <Card title="Preview" className="form-preview-card">
          <canvas ref={canvas} className="contact-preview" role="img" aria-label={'Contact list picture: ' + contacts.map((c) => c.role).join(', ')} />
        </Card>
      </div>
    </div>
  );
}
