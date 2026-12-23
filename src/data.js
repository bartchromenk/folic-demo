// Sample data for the FOLIC Camp Manager prototype.
// Every person, booking and amount below is generated: none of it is real
// FOLIC data. The shapes mirror the booking plugin's tables (resources,
// bookings, members, storage) so the real data can be wired in later.

export let TODAY = '2027-07-17'; // demo "today", mid-season so the screens have something to show
export let SEASON = '2027';
export const HST = 0.13;

const toDate = (s) => new Date(s + 'T00:00:00Z');
export const addDays = (s, n) => {
  const x = toDate(s);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const fmtDate = (s, opts = {}) =>
  toDate(s).toLocaleDateString('en-CA', { timeZone: 'UTC', month: 'short', day: 'numeric', ...opts });
export const fmtLong = (s) =>
  toDate(s).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const weekday = (s) => toDate(s).getUTCDay();
export const money = (n) =>
  '$' + Number(n).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money0 = (n) => '$' + Math.round(n).toLocaleString('en-CA');

// ── Resources and the rates the sample bookings were charged ───────────────
// The editable price list lives in prices.js and forms.js.
const CABIN_IDS = [24, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
export let RESOURCES = [
  ...CABIN_IDS.map((id, i) => ({
    id, name: 'Cabin #' + String(i + 1).padStart(2, '0'), type: 'cabin', night: 96, week: 546, single: true,
  })),
  { id: 22, name: 'Cottage', type: 'cottage', night: 240, week: 1560, single: true },
  { id: 23, name: 'Conference Centre', type: 'hall', night: 0, single: true },
  { id: 1027, name: 'Short Term Camping', type: 'camping', night: 58, week: 372, month: 948, season: 2520 },
  { id: 1025, name: 'Tent Site', type: 'tent', night: 58 },
];
export let resourceById = Object.fromEntries(RESOURCES.map((r) => [r.id, r]));
export const TYPE_LABEL = { cabin: 'Cabins', cottage: 'Cottage', hall: 'Hall', camping: 'RV camping', tent: 'Tent' };

// Live mode: real dates and places replace the sample ones before any screen loads.
export function useLiveData({ today, resources }) {
  TODAY = today;
  SEASON = today.slice(0, 4);
  RESOURCES = resources;
  resourceById = Object.fromEntries(resources.map((r) => [r.id, r]));
  if (resources.some((r) => r.type === 'other')) TYPE_LABEL.other = 'Other';
}

export function lodgingCost(resource, nights) {
  let left = nights;
  let cost = 0;
  if (resource.month && left >= 30) { const m = Math.floor(left / 30); cost += m * resource.month; left -= m * 30; }
  if (resource.week && left >= 7) { const w = Math.floor(left / 7); cost += w * resource.week; left -= w * 7; }
  cost += left * resource.night;
  if (resource.season && cost > resource.season) cost = resource.season;
  return Math.round(cost * 100) / 100;
}

// ── Seeded generator, so the sample data is the same on every load ─────────
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20270717);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + Math.floor(rand() * (b - a + 1));

const FIRST = ['Alain', 'Brigitte', 'Carter', 'Danielle', 'Etienne', 'Fiona', 'Gord', 'Helene', 'Ian', 'Josee', 'Keith', 'Lise', 'Marc', 'Nadia', 'Owen', 'Pascale', 'Quinn', 'Renee', 'Stefan', 'Tara', 'Ulric', 'Valerie', 'Wes', 'Yvette'];
const LAST = ['Arsenault', 'Beauchamp', 'Carling', 'Desrochers', 'Eastman', 'Fontaine', 'Gauthier', 'Hollis', 'Iverson', 'Joly', 'Kersey', 'Lachance', 'Merrick', 'Normand', 'Osgoode', 'Poirier', 'Rainville', 'Sinclair', 'Thibault', 'Vance', 'Whitlock', 'Young'];
const CITIES = ['Manotick', 'Ottawa', 'Kemptville', 'Nepean', 'Kanata', 'Orleans', 'Gatineau', 'Smiths Falls', 'Carleton Place', 'Barrhaven'];
const CATEGORIES = ['full', 'full', 'full', 'family', 'family', 'associate', 'associate', 'friend'];
export const CATEGORY_LABEL = { full: 'Full', family: 'Family', associate: 'Associate', friend: 'Friend' };
export const categoryOf = (m) => CATEGORY_LABEL[m.category] || 'Guest, no membership';

function buildMembers() {
  const used = new Set();
  const members = [];
  while (members.length < 44) {
    const first = pick(FIRST), last = pick(LAST);
    const key = first + last;
    if (used.has(key)) continue;
    used.add(key);
    const n = members.length;
    members.push({
      id: n + 1,
      number: 'F-' + (1040 + n * 3),
      first, last, name: first + ' ' + last,
      category: pick(CATEGORIES),
      email: (first[0] + last).toLowerCase() + '@example.com',
      phone: '613-555-' + String(1000 + between(0, 8999)).slice(-4).padStart(4, '0'),
      city: pick(CITIES),
      since: between(2009, 2027),
      seasonPass: rand() < 0.45,
      notes: '',
    });
  }
  return members;
}

const HALL_OPTIONS = [['Saturday to Sunday, both halls', 630], ['Single-day rental', 594], ['Saturday to Sunday, both halls', 630], ['Single-day rental', 594]];
const HALL_EVENTS = ['Retirement reception', 'Family reunion', 'Detachment social', 'Wedding reception', 'Anniversary dinner', 'Training day', 'Memorial gathering'];

function buildBookings(members) {
  const bookings = [];
  let id = 1800;
  const seasonStart = '2027-06-18';
  const seasonEnd = '2027-08-29';

  const push = (resource, start, nights, extra = {}) => {
    const member = pick(members);
    const past = addDays(start, nights) <= TODAY;
    const begun = start <= TODAY;
    let status = 'approved';
    const roll = rand();
    if (!begun && roll < 0.24) status = 'pending';
    else if (roll > 0.955) status = 'cancelled';
    const method = rand() < 0.3 ? 'etransfer' : 'card';
    let payStatus = 'paid';
    if (status === 'pending') payStatus = method === 'card' ? 'card_on_file' : 'awaiting_etransfer';
    else if (status === 'cancelled') payStatus = past || rand() < 0.5 ? 'refunded' : 'void';
    else if (!begun && method === 'etransfer' && rand() < 0.45) payStatus = 'awaiting_etransfer';
    const subtotal = extra.quote != null ? extra.quote : lodgingCost(resource, nights);
    const hst = Math.round(subtotal * HST * 100) / 100;
    bookings.push({
      id: ++id,
      resourceId: resource.id,
      memberId: member.id,
      start, end: addDays(start, nights), nights,
      people: extra.people || between(1, resource.type === 'cottage' ? 8 : 5),
      status, method, payStatus,
      subtotal, hst, total: Math.round((subtotal + hst) * 100) / 100,
      created: addDays(start, -between(6, 75)),
      event: extra.event || '',
      option: extra.option || '',
      notes: '',
    });
  };

  RESOURCES.filter((r) => r.type === 'cabin' || r.type === 'cottage').forEach((r) => {
    let cursor = addDays(seasonStart, between(0, 6));
    while (cursor < seasonEnd) {
      const nights = pick(r.type === 'cottage' ? [3, 4, 7, 7, 7] : [2, 2, 3, 3, 4, 5, 7, 7]);
      push(r, cursor, nights);
      cursor = addDays(cursor, nights + pick([0, 1, 1, 2, 3, 5, 8]));
    }
  });

  const hall = resourceById[23];
  ['2027-06-26', '2027-07-10', '2027-07-17', '2027-07-24', '2027-08-07', '2027-08-21'].forEach((day) => {
    const [option, quote] = pick(HALL_OPTIONS);
    push(hall, day, 1, { quote, option, people: between(30, 110), event: pick(HALL_EVENTS) });
  });

  const camping = resourceById[1027];
  for (let i = 0; i < 16; i++) push(camping, addDays(seasonStart, between(0, 62)), pick([2, 3, 3, 4, 7, 7, 14, 30]));
  const tent = resourceById[1025];
  for (let i = 0; i < 9; i++) push(tent, addDays(seasonStart, between(0, 64)), pick([1, 2, 2, 3]));

  return bookings.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id - b.id));
}

function buildStorage(members) {
  const makes = ['Jayco Jay Flight', 'Forest River Rockwood', 'Keystone Passport', 'Princecraft Vectra', 'Legend X18', 'Grand Design Imagine', 'Starcraft Autumn Ridge', 'Lund Rebel'];
  return Array.from({ length: 11 }, (_, i) => {
    const make = pick(makes);
    const boat = /Princecraft|Legend|Lund/.test(make);
    const lengthFt = boat ? between(16, 21) : between(19, 34);
    const months = pick([6, 7, 7, 7, 8]);
    const toCompound = rand() < 0.6, toSite = rand() < 0.5;
    const subtotal = lengthFt * 1.5 * months + (toCompound ? 50 : 0) + (toSite ? 75 : 0);
    return {
      id: 'S-' + (301 + i),
      memberId: pick(members).id,
      type: boat ? 'Boat' : 'RV',
      make, lengthFt,
      plate: pick(['CKRT', 'BXLM', 'AVNP', 'DHWZ']) + ' ' + between(100, 999),
      from: '2027-10-15', months,
      toCompound, toSite,
      monthly: lengthFt * 1.5,
      total: Math.round(subtotal * (1 + HST) * 100) / 100,
      paid: rand() < 0.6,
    };
  });
}

// The boxes on the Contact Us picture. Roles match the real list; the people are made up.
export const sampleContacts = () => [
  ['President', 'Marcel Whitlock', 'president@example.com', ''],
  ['Vice-President', 'Fiona Carling', 'vicepresident@example.com', ''],
  ['Treasurer', '', 'treasurer@example.com', ''],
  ['Secretary', 'Owen Lachance', 'secretary@example.com', ''],
  ['Camp Manager', 'Gord Merrick', 'campmanager@example.com', '613-555-0142'],
  ['Ops Administrator', 'Renee Joly (Interim)', 'office@example.com', ''],
  ['Head Lifeguard', 'TBD', 'swimming@example.com', ''],
  ['Feedback', '', 'board@example.com', ''],
].map(([role, name, email, phone], i) => ({ id: i + 1, role, name, email, phone }));

export function buildSampleData() {
  const members = buildMembers();
  return { members, bookings: buildBookings(members), storage: buildStorage(members), contacts: sampleContacts() };
}

export const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', cancelled: 'Cancelled' };
export const PAY_LABEL = {
  paid: 'Paid', card_on_file: 'Card on file', awaiting_etransfer: 'Awaiting e-Transfer', refunded: 'Refunded', void: 'Not charged', unpaid: 'Awaiting payment', partial: 'Part paid',
};
