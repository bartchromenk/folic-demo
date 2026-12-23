// Turns the plugin's records into the shapes the Camp Manager screens use.
import { createHash } from 'node:crypto';

const DAY = 864e5;
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
const isDate = (s) => /^[12]\d{3}-\d\d-\d\d$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
const num = (v) => Number(v) || 0;
const text = (v) => String(v ?? '').trim();

function resourceType(r) {
  if (['camping', 'tent', 'storage'].includes(r.resource_type)) return r.resource_type;
  const name = text(r.name).toLowerCase();
  if (/cottage/.test(name)) return 'cottage';
  if (/cabin/.test(name)) return 'cabin';
  if (/conference|hall/.test(name)) return 'hall';
  if (/tent/.test(name)) return 'tent';
  if (/camp|rv/.test(name)) return 'camping';
  return 'other';
}

const STATUS = { pending: 'pending', booked: 'approved', approved: 'approved', cancelled: 'cancelled', rejected: 'cancelled' };

function payStatus(b, status, method) {
  // Marked paid with a $0 total: nothing was charged, so say so (plugin 1.79.0 does the same).
  if (b.payment_status === 'paid') return num(b.total_cost) > 0 ? 'paid' : 'void';
  if (status === 'cancelled') return 'void';
  if (num(b.amount_paid) > 0) return 'partial';
  if (method === 'etransfer') return 'awaiting_etransfer';
  return method === 'card' ? 'card_on_file' : 'unpaid';
}

const price = (n) => {
  const v = Number(n);
  return Number.isInteger(v) ? v.toLocaleString('en-CA') : v.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export function mapPrices(p) {
  const out = {};
  const put = (id, v) => { if (v != null && Number.isFinite(Number(v))) out[id] = price(v); };
  for (const [key, cat] of [['full', 'full'], ['assoc', 'associate']]) {
    for (const t of ['day', 'weekly', 'season', 'carload', 'pickleball']) put(`app_${key}_${t}`, p.membership?.[cat]?.[t]);
  }
  for (const [key, service] of [['cabin', 'cabin'], ['cottage', 'cottage'], ['campsite', 'campsite'], ['boat', 'boat_launch'], ['slip', 'serviced_slip'], ['guest', 'guest_pass']]) {
    for (const [unit, v] of Object.entries(p.lodging?.[service] || {})) put(`app_${key}_${unit}`, v);
  }
  put('hall_fri_both', p.hall?.fri_sun_both); put('hall_fri_single', p.hall?.fri_sun_single);
  put('hall_sat_both', p.hall?.sat_sun_both); put('hall_single_day', p.hall?.single_day);
  put('sto_rate', p.storage);
  put('sto_to_storage', p.lodging?.transfer_to_storage?.flat); put('sto_to_site', p.lodging?.transfer_to_site?.flat);
  return out;
}

export function mapSnapshot(snap, today) {
  const year = today.slice(0, 4);
  const parents = new Set(snap.resources.map((r) => Number(r.parent_id)).filter(Boolean));
  const booked = new Set(snap.bookings.map((b) => Number(b.resource_id)));
  const resources = snap.resources
    .map((r) => ({
      id: Number(r.id), name: text(r.name) || 'Resource ' + r.id, type: resourceType(r),
      night: num(r.cost), week: num(r.weekly_rate), month: num(r.monthly_rate), season: num(r.seasonal_rate),
      published: r.status === 'publish',
    }))
    // A group heading such as "Cabins" is not a place to stay, unless something was booked on it.
    .filter((r) => r.type !== 'storage' && (booked.has(r.id) || (r.published && !parents.has(r.id))))
    .map((r) => ({ ...r, single: ['cabin', 'cottage', 'hall'].includes(r.type) && !parents.has(r.id) }));
  const known = new Map(resources.map((r) => [r.id, r]));

  // The website has no member accounts: one person is one email address and name.
  const people = new Map();
  const person = (b) => {
    const name = text(b.full_name).replace(/\s+/g, ' ') || 'No name given';
    const key = text(b.email).toLowerCase() + '|' + name.toLowerCase();
    let m = people.get(key);
    if (!m) {
      const [last, first] = name.includes(',') ? name.split(/,\s*/, 2) : [name.split(' ').slice(-1)[0], name.split(' ').slice(0, -1).join(' ')];
      // A fingerprint, so staff notes can be saved against a person without storing their email.
      m = { id: createHash('sha256').update(key).digest('hex').slice(0, 16), name, first: first || '', last: last || name, number: '', category: null, email: '', phone: '', city: '', since: Infinity, seasonPass: false, latest: '' };
      people.set(key, m);
    }
    const when = text(b.created_at) || b.start_date;
    const newer = when >= m.latest;
    if (newer) m.latest = when;
    for (const f of ['email', 'phone', 'city']) if (text(b[f]) && (newer || !m[f])) m[f] = text(b[f]);
    if (STATUS[b.status] !== 'cancelled') {
      if (b.membership_category && (newer || !m.category)) m.category = b.membership_category;
      const number = text(b.membership_qualifier) || text(b.storage?.member_number);
      if (number && (newer || !m.number)) m.number = number;
      if (b.membership_fee_type === 'season' && b.status !== 'pending' && b.start_date.startsWith(year)) m.seasonPass = true;
      if (b.membership_category) m.since = Math.min(m.since, Number(b.start_date.slice(0, 4)));
    }
    return m;
  };

  const bookings = [], storage = [], dues = [];
  let skipped = 0;
  // Money: what was paid by hand, what is owed, and when the website took a card.
  const cents = (v) => Math.round(num(v) * 100) / 100;
  const money = (b, status, total) => {
    const isPaid = b.payment_status === 'paid';
    const payments = (Array.isArray(b.payments) ? b.payments : []).map((p) => ({ amount: cents(p.amount), method: text(p.method) || 'other', date: isDate(p.date) ? p.date : '', note: text(p.note), by: text(p.by) }));
    const paid = isPaid ? total : cents(payments.reduce((s, p) => s + p.amount, 0));
    return {
      payments, paid, cardOnFile: b.card_on_file === true,
      balance: status === 'cancelled' || isPaid ? 0 : Math.max(0, cents(total - paid)),
      paidOn: isPaid ? text(b.paid_at).slice(0, 10) : '', reminded: text(b.reminded_at).slice(0, 10),
    };
  };
  for (const b of snap.bookings) {
    if (!isDate(b.start_date) || !isDate(b.end_date) || b.end_date < b.start_date) { skipped++; continue; }
    const m = person(b);
    const status = STATUS[b.status] || 'pending';
    const method = { credit_debit: 'card', card: 'card', etransfer: 'etransfer' }[b.payment_method] || (text(b.payment_method) || 'other');
    const total = num(b.total_cost);

    if (b.storage && status !== 'cancelled') {
      const s = b.storage;
      storage.push({
        id: 'S-' + b.id, memberId: m.id, type: s.type || 'Unit', make: s.make, lengthFt: s.length_ft, plate: s.license,
        from: isDate(s.start_date) ? s.start_date : b.start_date, to: isDate(s.end_date) ? s.end_date : b.end_date,
        months: s.months, monthly: s.monthly, toCompound: b.services.includes('transfer_to_storage'), toSite: b.services.includes('transfer_to_site'),
        total, paid: b.payment_status === 'paid',
      });
    }
    const resource = known.get(Number(b.resource_id));
    if (!resource) {
      // A membership or storage application, not a stay: it still has money to collect.
      if (status !== 'cancelled') {
        const what = b.storage ? 'Storage: ' + [b.storage.type, b.storage.make].filter(Boolean).join(' ')
          : b.membership_fee_type ? 'Membership: ' + text(b.membership_fee_type).replace(/_/g, ' ') + ' pass' : 'Membership application';
        dues.push({
          id: Number(b.id), memberId: m.id, kind: b.storage ? 'storage' : 'membership', what, status, method,
          payStatus: payStatus(b, status, method), date: b.start_date, created: text(b.created_at).slice(0, 10) || b.start_date,
          hst: num(b.hst_amount), total, ...money(b, status, total),
        });
      }
      continue;
    }

    // The plugin stores the last night slept; the screens show the check-out day.
    const end = addDays(b.end_date, 1);
    const hst = num(b.hst_amount);
    bookings.push({
      id: Number(b.id), resourceId: resource.id, memberId: m.id, start: b.start_date, end, nights: diffDays(b.start_date, end),
      people: parseInt(b.rental_persons, 10) || null,
      status, method, payStatus: payStatus(b, status, method),
      subtotal: num(b.subtotal) || Math.round((total - hst) * 100) / 100, hst, total,
      created: text(b.created_at).slice(0, 10) || b.start_date,
      event: '', option: b.rental_option || 'no option recorded', message: text(b.details), notes: '',
      gate: text(b.gate_code), ...money(b, status, total),
    });
  }

  const members = [...people.values()].map(({ latest, ...m }) => ({ ...m, since: Number.isFinite(m.since) ? m.since : null, notes: '' }));
  // Plugin 1.78.0+ says whether Camp Manager may change bookings; older ones are read only.
  // Plugin 1.80.0+ can record payments made outside the website and email reminders.
  const canPay = snap.can_change === true && Array.isArray(snap.features) && snap.features.includes('payments');
  return { resources, bookings, members, storage, dues, prices: mapPrices(snap.prices || {}), skipped, canChange: snap.can_change === true, canPay };
}
