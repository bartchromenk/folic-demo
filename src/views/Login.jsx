import React, { useState } from 'react';

// Demo sign-in screen. Nothing typed here is checked, stored or sent anywhere:
// pressing Sign in simply opens the demo. Real accounts come with the real build.
export default function Login({ onSignIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = (e) => { e.preventDefault(); onSignIn(); };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <img className="login-logo" src="/folic-logo.png" alt="Friends of Long Island Centre" />
        <div className="product">Camp Manager</div>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to see today at the camp.</p>

        <label className="login-field">
          <span>Email</span>
          <input type="email" autoComplete="off" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="login-field">
          <span>Password</span>
          <input type="password" autoComplete="off" placeholder="Not needed for the demo" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>

        <button className="btn login-btn" type="submit">Sign in</button>
        <p className="login-note">This is a demo with made-up data. You can leave both boxes empty and press Sign in.</p>
      </form>
    </div>
  );
}
