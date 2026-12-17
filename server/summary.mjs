// The Claude-written daily summary on the Today screen.
//
// Claude gets a short fact sheet built from the bookings: first names with a
// last initial, units, dates, statuses and amounts. Never emails, phone
// numbers, addresses, card details or staff notes.
import Anthropic from '@anthropic-ai/sdk';
import { createHash } from 'node:crypto';

const MODEL = 'claude-opus-5-5';
const DAILY_LIMIT = 150; // a ceiling on cost if something keeps asking
const DAY = 864e5;
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const weekday = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-CA', { weekday: 'long', timeZone: 'UTC' });
const money = (n) => '$' + (Math.round(n * 100) / 100).toFixed(2);

const SYSTEM = `You write the daily briefing for the office staff of FOLIC (Friends of Long Island Centre), a members' campground with cabins, a cottage, campsites, tent sites and a hall that is rented for events.

You are given today's facts as a list. Write for staff who will read this on their phone before the day starts.

- Start with one plain sentence that sums up the day.
- Then up to 6 short lines, each starting with "- ". Put anything staff must act on first: requests waiting for approval, e-Transfers not received, bookings that look wrong.
- Use only the facts given. Do not guess numbers, names or dates. If a list is empty, you can say so in a few words or leave it out.
- Refer to guests the way the facts do (first name and last initial) and to bookings by number, like #1831.
- Plain text only: no headings, no bold, no emojis.`;

let client = null, cached = null, usedToday = { day: '', n: 0 };

export const summaryEnabled = () => !!process.env.ANTHROPIC_API_KEY;

function shortName(m) {
  if (!m) return 'a guest';
  const last = (m.last || '').trim();
  return [(m.first || m.name || '').trim(), last && last !== m.name ? last[0] + '.' : ''].filter(Boolean).join(' ') || 'a guest';
}

export function factSheet(d) {
  const today = d.today, tomorrow = addDays(today, 1), week = addDays(today, 7), month = addDays(today, 30);
  const unit = new Map(d.resources.map((r) => [r.id, r]));
  const who = new Map(d.members.map((m) => [m.id, m]));
  const live = d.bookings.filter((b) => b.status !== 'cancelled');
  const line = (b) => `#${b.id} ${unit.get(b.resourceId)?.name || 'Unit'}, ${shortName(who.get(b.memberId))}, ${b.start} to ${b.end} (${b.nights} night${b.nights === 1 ? '' : 's'}), ${b.status}, ${money(b.total)}`;
  const list = (title, rows) => `${title} (${rows.length}):\n${rows.length ? rows.map((r) => '  ' + r).join('\n') : '  none'}`;
  const byStart = (a, b) => a.start.localeCompare(b.start);

  const inCamp = live.filter((b) => b.status === 'approved' && b.start <= today && b.end > today);
  const halls = live.filter((b) => unit.get(b.resourceId)?.type === 'hall' && b.start >= today && b.start <= month).sort(byStart);
  const fresh = d.bookings.filter((b) => b.created >= addDays(today, -1));
  const zero = live.filter((b) => b.total <= 0 && b.start >= today);

  return [
    `Today is ${weekday(today)}, ${today}. Check-out dates are the morning the guest leaves.`,
    list('In camp tonight', inCamp.map((b) => `${unit.get(b.resourceId)?.name}: ${shortName(who.get(b.memberId))}, leaves ${b.end}`)),
    list('Arriving today', live.filter((b) => b.start === today).map(line)),
    list('Leaving today', live.filter((b) => b.end === today).map(line)),
    list('Arriving tomorrow', live.filter((b) => b.start === tomorrow).map(line)),
    list('Arriving in the next 7 days after tomorrow', live.filter((b) => b.start > tomorrow && b.start <= week).sort(byStart).map(line)),
    list('Waiting for approval', d.bookings.filter((b) => b.status === 'pending').sort(byStart).map((b) => line(b) + `, sent ${b.created}`)),
    list('e-Transfer not received yet', live.filter((b) => b.payStatus === 'awaiting_etransfer').sort(byStart).map(line)),
    list('Upcoming bookings with a $0 total (nothing was charged)', zero.sort(byStart).map(line)),
    list('Hall bookings in the next 30 days', halls.map(line)),
    list('New since yesterday', fresh.map(line)),
  ].join('\n\n');
}

// A new summary only when the facts change, not on every 5-minute read of folic.ca.
// force: staff pressed Refresh, so write a fresh one even if nothing changed,
// but at most once a minute.
export const REFRESH_GAP = 60e3;
export async function writeSummary(d, { force = false } = {}) {
  const facts = factSheet(d);
  const key = createHash('sha256').update(facts).digest('hex');
  if (cached && (force ? Date.now() - cached.out.at < REFRESH_GAP : cached.key === key)) return cached.out;
  if (usedToday.day !== d.today) usedToday = { day: d.today, n: 0 };
  if (usedToday.n >= DAILY_LIMIT) throw new Error('The summary limit for today has been reached.');
  usedToday.n++;

  client ||= new Anthropic({ timeout: 90e3 });
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [{ role: 'user', content: facts }],
  });
  if (response.stop_reason === 'refusal') throw new Error('Claude did not write a summary this time.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  if (!text) throw new Error('Claude sent an empty summary.');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = {
    headline: lines.find((l) => !l.startsWith('- ')) || '',
    points: lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()),
    at: Date.now(),
  };
  cached = { key, out };
  return out;
}
