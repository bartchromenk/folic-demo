// Money: one "account" per thing FOLIC collects for (a stay, a storage unit,
// a membership), with what was paid, what is owed and every payment received.
import { TODAY, diffDays, resourceById } from './data.js';

export const METHOD_LABEL = { etransfer: 'e-Transfer', card_terminal: 'Card terminal', cheque: 'Cheque', cash: 'Cash', other: 'Other', card: 'Card on the website' };
export const HAND_METHODS = ['etransfer', 'card_terminal', 'cheque', 'cash', 'other'];
const cents = (n) => Math.round(Number(n) * 100) / 100;
const SETTLED = ['paid', 'refunded', 'void'];

// The live server sends paid, balance and payments. The demo works them out here.
function moneyOf(r, status, payStatus) {
  const payments = r.payments || [];
  const isPaid = payStatus === 'paid';
  const paid = r.paid != null ? r.paid : isPaid ? r.total : cents(payments.reduce((s, p) => s + p.amount, 0));
  const balance = r.balance != null ? r.balance : status === 'cancelled' || SETTLED.includes(payStatus) ? 0 : Math.max(0, cents(r.total - paid));
  return { payments, paid, balance, isPaid };
}

export function buildAccounts({ bookings, storage, dues }, memberById) {
  const stays = bookings.map((b) => {
    const r = resourceById[b.resourceId];
    return {
      key: 'b' + b.id, id: b.id, stay: true, kind: r.type, what: r.name, memberId: b.memberId, status: b.status, method: b.method, payStatus: b.payStatus,
      date: b.start, end: b.end, nights: b.nights, people: b.people, created: b.created, total: b.total, hst: b.hst, gate: b.gate || '',
      cardOnFile: b.cardOnFile != null ? b.cardOnFile : b.payStatus === 'card_on_file',
      paidOn: b.paidOn != null ? b.paidOn : b.payStatus === 'paid' ? b.created : '', reminded: b.reminded || '',
      ...moneyOf(b, b.status, b.payStatus),
    };
  });
  // Live: memberships and storage applications arrive as "dues". Demo: the storage units stand in.
  const other = dues ? dues.map((d) => ({ ...d, key: 'd' + d.id, stay: false, ...moneyOf(d, d.status, d.payStatus) }))
    : storage.map((s) => {
      const payStatus = s.paid ? 'paid' : (s.payments || []).length ? 'partial' : 'awaiting_etransfer';
      return {
        key: 's' + s.id, id: s.id, stay: false, kind: 'storage', what: 'Storage: ' + s.type + ' ' + s.make, memberId: s.memberId, status: 'approved', method: 'etransfer', payStatus,
        date: s.from, created: s.created || '2027-06-01', total: s.total, hst: cents(s.total - s.total / 1.13), cardOnFile: false,
        paidOn: s.paid ? s.paidOn || '2027-06-20' : '', reminded: s.reminded || '',
        ...moneyOf(s, 'approved', payStatus),
      };
    });
  return [...stays, ...other].map((a) => ({
    ...a, name: memberById[a.memberId]?.name || 'No name given',
    // Owed since the day it was booked; overdue once the stay or the storage has started.
    age: Math.max(0, diffDays(a.created, TODAY)), overdue: a.balance > 0 && a.date <= TODAY,
  }));
}

// Every payment that came in, one row each, for the books.
export function paymentRows(accounts) {
  const rows = [];
  for (const a of accounts) {
    const share = (amount) => { const hst = a.total > 0 ? cents(amount * (a.hst / a.total)) : 0; return { hst, net: cents(amount - hst) }; };
    if (a.payments.length) {
      for (const p of a.payments) rows.push({ account: a, date: p.date, amount: p.amount, method: p.method, by: p.by || '', note: p.note || '', ...share(p.amount) });
    } else if (a.isPaid && a.total > 0 && a.paidOn) {
      rows.push({ account: a, date: a.paidOn, amount: a.total, method: a.method === 'card' ? 'card' : a.method === 'etransfer' ? 'etransfer' : 'other', by: '', note: '', ...share(a.total) });
    }
  }
  return rows.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : y.account.id > x.account.id ? 1 : -1));
}
