// Builds the plain-English daily briefing from the booking data.
// In this prototype the sentences are assembled by rules, so they are always
// exactly what the data says. A production version can hand the same facts to
// an AI model to write a freer summary.
import { RESOURCES, TODAY, addDays, diffDays, fmtDate, money, resourceById } from './data.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const names = (list, max = 3) => {
  const shown = list.slice(0, max);
  const rest = list.length - shown.length;
  return shown.join(', ') + (rest > 0 ? ' and ' + rest + ' more' : '');
};

export function buildBriefing(bookings, memberById) {
  const who = (b) => memberById[b.memberId].name;
  const unit = (b) => resourceById[b.resourceId];
  const live = bookings.filter((b) => b.status !== 'cancelled');
  const tomorrow = addDays(TODAY, 1);
  const yesterday = addDays(TODAY, -1);

  const arrivals = live.filter((b) => b.start === TODAY);
  const departures = live.filter((b) => b.end === TODAY);
  const tonight = live.filter((b) => b.status === 'approved' && b.start <= TODAY && b.end > TODAY);
  const lodged = tonight.filter((b) => ['cabin', 'cottage'].includes(unit(b).type));
  const camping = tonight.filter((b) => unit(b).type === 'camping');
  const tents = tonight.filter((b) => unit(b).type === 'tent');
  const hallToday = live.filter((b) => unit(b).type === 'hall' && b.start === TODAY);
  const fresh = bookings.filter((b) => b.created >= yesterday && b.created <= TODAY);
  const pending = bookings.filter((b) => b.status === 'pending');
  const awaiting = live.filter((b) => b.payStatus === 'awaiting_etransfer');
  const urgentPay = awaiting.filter((b) => b.status === 'approved' && diffDays(TODAY, b.start) <= 4 && b.start >= TODAY);
  const arrivingTomorrow = live.filter((b) => b.start === tomorrow);
  const leavingTomorrow = live.filter((b) => b.end === tomorrow);
  const guestsTonight = tonight.filter((b) => unit(b).type !== 'hall').reduce((s, b) => s + b.people, 0);

  const headline =
    plural(arrivals.length, 'party arrives', 'parties arrive') + ' today and ' +
    plural(departures.length, 'checks out', 'check out') + '. Tonight ' +
    lodged.length + ' of ' + RESOURCES.filter((r) => ['cabin', 'cottage'].includes(r.type) && r.single).length + ' cabins and the cottage are occupied' +
    (camping.length || tents.length
      ? ', with ' + [camping.length && plural(camping.length, 'RV party', 'RV parties'), tents.length && plural(tents.length, 'tent')].filter(Boolean).join(' and ') + ' on the grounds'
      : '') +
    (guestsTonight ? ', about ' + guestsTonight + ' guests in all.' : '.');

  const points = [];
  if (arrivals.length) points.push({ tone: 'in', text: 'Arriving: ' + names(arrivals.map((b) => who(b) + ' (' + unit(b).name + ')')) + '.' });
  if (departures.length) points.push({ tone: 'out', text: 'Checking out by 11 am: ' + names(departures.map((b) => who(b) + ' (' + unit(b).name + ')')) + '.' });
  hallToday.forEach((b) => points.push({ tone: 'info', text: 'The Conference Centre is booked today (' + (b.event || 'rental').toLowerCase() + ')' + (b.people ? ', ' + b.people + ' people' : '') + ', under ' + who(b) + '.' }));
  points.push(fresh.length
    ? { tone: 'new', text: plural(fresh.length, 'new booking request') + ' came in since yesterday, worth ' + money(fresh.reduce((s, b) => s + b.total, 0)) + ': ' + names(fresh.map((b) => who(b) + ' for ' + unit(b).name)) + '.' }
    : { tone: 'new', text: 'No new booking requests since yesterday.' });
  if (pending.length) {
    const oldest = pending.reduce((a, b) => (a.created < b.created ? a : b));
    points.push({ tone: 'warn', text: plural(pending.length, 'booking is', 'bookings are') + ' waiting for approval. The oldest, from ' + who(oldest) + ', has waited ' + plural(Math.max(0, diffDays(oldest.created, TODAY)), 'day') + '.' });
  }
  if (urgentPay.length) points.push({ tone: 'warn', text: 'Payment to chase: ' + names(urgentPay.map((b) => who(b) + ' arrives ' + fmtDate(b.start) + ' and still owes ' + money(b.total))) + '.' });
  else if (awaiting.length) points.push({ tone: 'info', text: plural(awaiting.length, 'e-Transfer is', 'e-Transfers are') + ' outstanding (' + money(awaiting.reduce((s, b) => s + b.total, 0)) + '), none for arrivals in the next 4 days.' });
  points.push({ tone: 'info', text: 'Tomorrow: ' + plural(arrivingTomorrow.length, 'arrival') + ' and ' + plural(leavingTomorrow.length, 'departure') + '.' });

  const roster = tonight
    .filter((b) => unit(b).type !== 'hall')
    .sort((a, b) => RANK[unit(a).type] - RANK[unit(b).type] || unit(a).name.localeCompare(unit(b).name))
    .map((b) => ({ booking: b, unit: unit(b).name, name: who(b), people: b.people, until: b.end, arrivedToday: b.start === TODAY }));

  return { headline, points, roster };
}

const RANK = { cabin: 0, cottage: 1, camping: 2, tent: 3, other: 4 };

export function briefingText(briefing) {
  return [
    'FOLIC daily briefing, ' + fmtDate(TODAY, { weekday: 'long', year: 'numeric', month: 'long' }),
    '',
    briefing.headline,
    '',
    ...briefing.points.map((p) => '- ' + p.text),
    '',
    'In camp tonight:',
    ...briefing.roster.map((r) => '- ' + r.unit + ': ' + r.name + (r.people ? ', ' + r.people + (r.people === 1 ? ' guest' : ' guests') : '') + ', until ' + fmtDate(r.until)),
  ].join('\n');
}
