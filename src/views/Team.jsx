import React, { useEffect, useState } from 'react';
import { api } from '../live.js';
import { Card } from './ui.jsx';

export default function Team({ user, notify }) {
  const [team, setTeam] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [admin, setAdmin] = useState(false);
  const [link, setLink] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const load = () => api('GET', 'team').then((r) => setTeam(r.team)).catch((e) => notify(e.message));
  useEffect(() => { load(); }, []);

  const showLink = (who, token) => setLink({ who, url: window.location.origin + '/#invite=' + token });
  const attempt = (work) => work().then(load).catch((e) => notify(e.message));
  const add = (e) => {
    e.preventDefault();
    attempt(async () => { const r = await api('POST', 'team/add', { name, email, admin }); showLink(name, r.token); setName(''); setEmail(''); setAdmin(false); });
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link.url); notify('Link copied'); } catch (e) { notify('Select the link and copy it'); } };

  return (
    <div className="page">
      <div className="page-head"><h1>Staff accounts</h1></div>
      <p className="lede">Only people listed here can sign in. Everyone can see guest details, so add only those who need them.</p>
      {link && (
        <div className="notice" role="status">
          <div className="grow"><strong>Send this link to {link.who} privately.</strong> It lets them choose a password, works once and expires in 7 days.
            <input className="team-link" readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Sign-up link" /></div>
          <div className="notice-actions"><button className="btn small" onClick={copy}>Copy link</button><button className="link" onClick={() => setLink(null)}>Done</button></div>
        </div>
      )}
      <Card title="People">
        {team.map((t) => (
          <div key={t.id} className="list-row static team-row">
            <span className="grow"><strong>{t.name}</strong>{t.admin && <span className="badge"> Administrator</span>}<span className="sub">{t.email}{t.ready ? '' : ' · has not signed in yet'}</span></span>
            <button className="btn ghost small" onClick={() => attempt(async () => showLink(t.name, (await api('POST', 'team/link', { id: t.id })).token))}>New password link</button>
            {t.email !== user.email && (confirm === t.id
              ? <button className="btn danger small" onClick={() => attempt(async () => { await api('POST', 'team/remove', { id: t.id }); setConfirm(null); notify(t.name + ' removed'); })}>Yes, remove</button>
              : <button className="btn danger small" onClick={() => setConfirm(t.id)}>Remove</button>)}
          </div>
        ))}
      </Card>
      <Card title="Add someone">
        <form onSubmit={add}>
          <div className="contact-fields">
            <label className="text-field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} /></label>
            <label className="text-field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} /></label>
          </div>
          <label className="team-admin"><input type="checkbox" checked={admin} onChange={(e) => setAdmin(e.target.checked)} /> Administrator: can add and remove staff</label>
          <button className="btn" type="submit">Add and get their link</button>
        </form>
      </Card>
    </div>
  );
}
