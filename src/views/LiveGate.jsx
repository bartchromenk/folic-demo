import React, { useState } from 'react';
import { api } from '../live.js';

const TEXT = {
  login: ['Welcome back', 'Sign in to see today at the camp.', 'Sign in'],
  setup: ['Set up Camp Manager', 'Create the first administrator account. You need the setup code from the server settings.', 'Create account'],
  invite: ['Choose your password', 'Use at least 12 characters. A few words in a row works well.', 'Save and sign in'],
};
const field = (label, type, autoComplete, value, set, extra = {}) => (
  <label className="login-field"><span>{label}</span><input type={type} autoComplete={autoComplete} value={value} onChange={(e) => set(e.target.value)} required {...extra} /></label>
);

export default function LiveGate({ mode, token, message, onDone }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const shell = (children) => (
    <div className="login">
      <div className="login-card">
        <img className="login-logo" src="/folic-logo.png" alt="Friends of Long Island Centre" />
        <div className="product">Camp Manager</div>
        {children}
      </div>
    </div>
  );
  if (mode === 'error') {
    return shell(<>
      <h1>Camp Manager is not ready</h1>
      <p className="muted">{message}</p>
      <button className="btn login-btn" onClick={() => window.location.reload()}>Try again</button>
      <p className="login-note"><button className="link" onClick={() => api('POST', 'logout', {}).finally(() => window.location.reload())}>Sign out</button></p>
    </>);
  }

  const [title, lede, button] = TEXT[mode];
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (mode === 'login') await api('POST', 'login', { email, password });
      if (mode === 'setup') await api('POST', 'setup', { code, name, email, password });
      if (mode === 'invite') await api('POST', 'accept', { token, password });
      onDone();
    } catch (err) { setError(err.message); setBusy(false); }
  };
  const fresh = mode !== 'login';
  return shell(
    <form onSubmit={submit}>
      <h1>{title}</h1>
      <p className="muted">{lede}</p>
      {mode === 'setup' && field('Setup code', 'password', 'off', code, setCode)}
      {mode === 'setup' && field('Your name', 'text', 'name', name, setName)}
      {mode === 'setup' && field('Email', 'email', 'username', email, setEmail)}
      {mode === 'login' && field('Username', 'text', 'username', email, setEmail, { autoCapitalize: 'none', spellCheck: false })}
      <div className="login-field">
        <label htmlFor="cm-password"><span>{fresh ? 'New password, at least 12 characters' : 'Password'}</span></label>
        <div className="password-box">
          <input id="cm-password" type={show ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoCapitalize="none" spellCheck={false} {...(fresh ? { minLength: 12 } : {})} />
          <button type="button" className="show-password" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-controls="cm-password">{show ? 'Hide' : 'Show'}</button>
        </div>
      </div>
      {error && <p className="login-error" role="alert">{error}</p>}
      <button className="btn login-btn" type="submit" disabled={busy}>{busy ? 'One moment…' : button}</button>
      {mode === 'login' && <p className="login-note">Forgot your password? Ask your Camp Manager administrator for a new link.</p>}
    </form>
  );
}
