import React from 'react';
import { createRoot } from 'react-dom/client';
import { LIVE, api } from './live.js';
import { useLiveData } from './data.js';
import { useLivePrices } from './prices.js';
import './styles.css';

const root = createRoot(document.getElementById('root'));

// The screens read today's date, the cabins and the prices as they load, so those
// have to be in place before App is imported.
async function start() {
  if (!LIVE) {
    // The public demo link opens the real Camp Manager. The made-up demo is still at ?demo.
    if (window.location.hostname === 'folic-demo.onrender.com' && !new URLSearchParams(window.location.search).has('demo')) {
      window.location.replace('https://folic-camp-manager.onrender.com/');
      return;
    }
    const { default: App } = await import('./App.jsx');
    root.render(<App />);
    return;
  }
  const { default: LiveGate } = await import('./views/LiveGate.jsx');
  const signIn = (props) => root.render(<LiveGate key={Date.now()} onDone={() => window.location.replace('/')} {...props} />);
  const invite = new URLSearchParams(window.location.hash.slice(1)).get('invite');
  try {
    if (invite) return signIn({ mode: 'invite', token: invite });
    const { user, needsSetup } = await api('GET', 'me');
    if (!user) return signIn({ mode: needsSetup ? 'setup' : 'login' });
    root.render(<div className="login"><p className="muted">Loading today at the camp…</p></div>);
    const data = await api('GET', 'data');
    useLiveData(data);
    useLivePrices(data.prices);
    const { default: App } = await import('./App.jsx');
    root.render(<App live={{ user, data }} />);
  } catch (e) {
    signIn({ mode: 'error', message: e.message });
  }
}
start();
