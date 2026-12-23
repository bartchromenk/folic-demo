import React, { useState } from 'react';
import { LIVE } from '../live.js';
import { Card } from './ui.jsx';

const DONE_KEY = 'folic-crm-tour-v1';

// A short practice run. Each step opens the screen it talks about.
const DEMO_TOUR = [
  { text: 'Read the daily briefing on the Today screen.', go: ['dashboard'] },
  { text: 'Approve one booking that is waiting.', go: ['bookings', 'approve'] },
  { text: 'Open a member and type a staff note.', go: ['members'] },
  { text: 'Change one price, then look at it on the form.', go: ['rates'] },
  { text: 'Change a name on the contact list.', go: ['contacts'] },
];

const DEMO_TOPICS = [
  {
    key: 'morning', title: 'Start the day', go: ['dashboard'], open: 'Open Today',
    steps: [
      'Open Today. The daily briefing tells you who is arriving, who is leaving and what needs attention.',
      'Check "Who is in camp tonight". Export list saves it as a spreadsheet.',
      'Press Print to put the briefing and the list on paper for the gate or the office.',
      'Click a number, such as Arriving today, to see the bookings behind it.',
    ],
  },
  {
    key: 'approve', title: 'Approve a booking', go: ['bookings', 'approve'], open: 'Open Needs approval',
    steps: [
      'Open Bookings and choose Needs approval.',
      'Click a booking to see the guest, the dates and the cost.',
      'Press Approve booking. If the guest gave a card, it is marked paid. If they are paying by e-Transfer, it moves to Awaiting e-Transfer.',
    ],
  },
  {
    key: 'etransfer', title: 'Record an e-Transfer', go: ['bookings', 'unpaid'], open: 'Open Waiting on e-Transfer',
    steps: [
      'When the money arrives in the bank, open Bookings and choose Waiting on e-Transfer.',
      'Click the booking, then press Mark e-Transfer received. It changes to Paid. If you only see Approve booking, approve it first.',
    ],
  },
  {
    key: 'cancel', title: 'Cancel a booking, or bring one back', go: ['bookings'], open: 'Open Bookings',
    steps: [
      'Click the booking, then press Cancel booking. A paid booking is marked refunded, and an unpaid one is marked not charged.',
      'Cancelled by mistake? Open it again and press Reopen as pending, then approve it.',
    ],
  },
  {
    key: 'calendar', title: 'See what is free', go: ['calendar'], open: 'Open Calendar',
    steps: [
      'Open Calendar. Each row is a cabin, the cottage or the hall. Each bar is a booking, and empty space is free.',
      'Green bars are approved and yellow bars are waiting for approval.',
      'Use the buttons at the top to move through the weeks. Click a bar to open that booking.',
      'RV camping and tents have many sites, so those rows show how many are booked each night.',
    ],
  },
  {
    key: 'members', title: 'Find and update a member', go: ['members'], open: 'Open Members',
    steps: [
      'Open Members and search by name, member number, email or city.',
      'Click a member to see their stays, storage and contact details.',
      'From there you can change their category, add a season pass or type a staff note. Changes save by themselves.',
      'Export to Excel saves the members you are looking at, so you can filter first and export only those.',
    ],
  },
  {
    key: 'storage', title: 'Track RV and boat storage', go: ['storage'], open: 'Open Storage',
    steps: [
      'Open RV & boat storage to see every unit, its size, its plate and what is owed.',
      'Press Mark paid when the owner pays.',
    ],
  },
  {
    key: 'money', title: 'See who owes money and record a payment', go: ['money'], open: 'Open Money',
    steps: [
      'Open Money. Money owed lists every approved booking, storage unit and membership that is not paid in full, oldest first.',
      'Click a row and type what came in: the amount, the date and how it was paid (e-Transfer, card terminal, cheque or cash). Part payments are fine; the rest stays owed.',
      'When the payments add up to the total, the booking is marked paid.',
      'Press Send a reminder to email the guest what is still owed and how to pay.',
      'Needs a price lists bookings that came in with no price. Open one, press Edit booking and type the total.',
      'Payments received lists everything that came in between two dates, with the HST split out. Export for the books saves it as a spreadsheet.',
    ],
    note: 'Recording a payment here never charges a card.',
  },
  {
    key: 'sheet', title: 'Print the daily sheet', go: ['sheet'], open: 'Open the daily sheet',
    steps: [
      'Open Daily sheet. It lists who arrives, who leaves and who is staying over, with the unit, phone number, gate code and anything still owed.',
      'Use the arrows or the date box to look at another day, such as tomorrow.',
      'Press Print. The Done column is for ticking by hand.',
    ],
  },
  {
    key: 'prices', title: 'Change a price', go: ['rates'], open: 'Open the price list',
    steps: [
      'Open Price list and press Edit prices.',
      'Type over the price. The old price shows underneath, so you can check your work.',
      'Press Done. Every form that prints that price now shows the new one, in English and French.',
      'Read the message at the top: it lists the forms to download again.',
      'Changed your mind? Press Undo all.',
    ],
    note: 'Bookings that were already made keep the price the guest agreed to.',
  },
  {
    key: 'forms', title: 'Update a PDF form', go: ['forms'], open: 'Open Forms',
    steps: [
      'Open Forms and pick the application form, the storage waiver or the hall rental form.',
      'Change a price or the year in the boxes. Changes are highlighted in yellow on the preview. The yellow does not print.',
      'Press Download the new PDF to save a copy you can print or email.',
    ],
    note: 'Prices are shared with the Price list, so you only need to change each one in one place.',
  },
  {
    key: 'contacts', title: 'Update the contact list', go: ['contacts'], open: 'Open the contact list',
    steps: [
      'Open Contact list. Type over a name, email or phone number, and the picture redraws as you type.',
      'Position empty for now? Type TBD as the name.',
      'Use Remove to take a box off, Add a contact for a new one, and the arrows to change the order.',
      'Press Download the new picture to save it.',
    ],
  },
  {
    key: 'search', title: 'Jump straight to anything',
    steps: [
      'Press the search button at the top of any screen. On a computer you can also hold Ctrl and press K.',
      'Type a name, a booking number or a cabin, then pick it from the list.',
    ],
  },
  {
    key: 'export', title: 'Save a copy of your data',
    steps: [
      'Press Export at the top right of any screen.',
      'Choose bookings, members or storage to get a spreadsheet that opens in Excel.',
      'Full backup saves everything in one file.',
    ],
  },
  {
    key: 'phone', title: 'Use it on a phone',
    steps: [
      'Open the same web address on your phone. The main screens are along the bottom, and More has the rest.',
      'Tap a phone number to call, or an email address to write.',
      'On the calendar, swipe sideways to see more days.',
    ],
  },
];

// In the live version, bookings are approved and paid in WordPress for now.
const LIVE_TOPIC = {
  key: 'wordpress', title: 'Approve, cancel or take a payment', go: ['bookings', 'approve'], open: 'Open Needs approval',
  steps: [
    'Use Needs approval or Waiting on e-Transfer in Bookings to see what is waiting, and note the booking number.',
    'Sign in to WordPress on folic.ca, open Booking Calendar, and approve, cancel or mark the booking paid there.',
    'Come back here. The change shows within about 5 minutes, or straight away if you press Check now.',
  ],
};
const TOUR = LIVE ? DEMO_TOUR.filter((t) => t.go[1] !== 'approve') : DEMO_TOUR;
const LIVE_STEPS = {
  members: ['Open Members and search by name, member number, email or city.', 'Click a member to see their stays, storage and contact details.', 'Type a staff note at the bottom. It saves by itself, and other staff can see it.', 'Export to Excel saves the members you are looking at, so you can filter first and export only those.'],
  storage: ['Open RV & boat storage to see every unit, its size, its plate and what is owed.', 'Payments are marked in WordPress for now.'],
};
const TOPICS = !LIVE ? DEMO_TOPICS : DEMO_TOPICS
  .filter((t) => !['etransfer', 'cancel'].includes(t.key))
  .map((t) => (t.key === 'approve' ? LIVE_TOPIC : {
    ...t,
    steps: LIVE_STEPS[t.key] || t.steps,
    ...(t.key === 'prices' ? { title: 'Try a new price on the PDF forms', note: 'This does not change what folic.ca charges. Your changes clear when you leave.' } : {}),
  }));

export default function Help({ setView }) {
  const [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || []; } catch (e) { return []; } });
  const [q, setQ] = useState('');
  const toggle = (i) => setDone((d) => {
    const next = d.includes(i) ? d.filter((x) => x !== i) : [...d, i];
    try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch (e) { /* ticks last for this visit only */ }
    return next;
  });
  const needle = q.trim().toLowerCase();
  const shown = TOPICS.filter((t) => !needle || [t.title, t.note, ...t.steps].join(' ').toLowerCase().includes(needle));
  const jump = (key) => document.getElementById('help-' + key)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="page help">
      <div className="page-head">
        <h1>How to use Camp Manager</h1>
        <button className="btn ghost no-print" onClick={() => window.print()}>Print this guide</button>
      </div>
      <p className="lede">Short steps for everyday jobs. {LIVE ? 'When an administrator has turned it on, Approve, Payment received, Cancel and Edit change the booking on folic.ca, with the same emails and card charges as WordPress.' : 'You cannot break anything here: this is a demo, and Reset sample data puts everything back.'}</p>

      <Card title={'New here? Try these ' + (TOUR.length === 5 ? 'five' : 'four') + ' things'} className="no-print" action={<span className="muted">{done.length} of {TOUR.length} done</span>}>
        {TOUR.map((t, i) => (
          <div key={t.text} className="tour-row">
            <label><input type="checkbox" checked={done.includes(i)} onChange={() => toggle(i)} /><span className={done.includes(i) ? 'tour-done' : ''}>{t.text}</span></label>
            <button className="btn ghost small" onClick={() => setView(...t.go)} aria-label={'Show me: ' + t.text}>Show me</button>
          </div>
        ))}
      </Card>

      <div className="help-grid">
        <nav className="help-index no-print" aria-label="Guide topics">
          <input className="search" placeholder="Search this guide" aria-label="Search this guide" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="help-links">
            {shown.map((t) => <button key={t.key} className="link" onClick={() => jump(t.key)}>{t.title}</button>)}
          </div>
        </nav>
        <div>
          {shown.length === 0 && <Card><div className="empty">Nothing in the guide matches "{q}".</div></Card>}
          {shown.map((t) => (
            <section key={t.key} id={'help-' + t.key} className="card help-topic">
              <div className="card-head">
                <h2>{t.title}</h2>
                {t.go && <button className="btn ghost small no-print" onClick={() => setView(...t.go)}>{t.open}</button>}
              </div>
              <ol>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              {t.note && <p className="help-note">{t.note}</p>}
            </section>
          ))}
          {!needle && LIVE && (
            <section className="card help-topic">
              <h2>Good to know</h2>
              <ul>
                <li>Bookings, members, storage and prices are read from folic.ca about every 5 minutes.</li>
                <li>Staff notes and the contact list are saved here, and all staff can see them.</li>
                <li>Exported files contain guest details. Keep them somewhere safe and delete them when you are done.</li>
                <li>Sign out on shared computers. You are signed out automatically after 12 hours.</li>
              </ul>
            </section>
          )}
          {!needle && !LIVE && (
            <section className="card help-topic">
              <h2>What this demo does not do</h2>
              <ul>
                <li>It is not connected to folic.ca. The Publish buttons only show where that step would be.</li>
                <li>It never charges a card, sends an email or takes a real booking.</li>
                <li>Your changes are saved only in the browser you made them in. Nobody else sees them.</li>
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
