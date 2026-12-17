// The price list. Every price has one id, and the printed forms use the same ids
// (see forms.js), so changing a price in either place changes it everywhere.
import { DEFAULTS, DOCS, fieldsOf, toNumber } from './forms.js';

import { LIVE } from './live.js';

const PRICES_KEY = 'folic-crm-prices-v3';

// Prices the booking forms charge but no PDF prints.
const EXTRA = { tent_night: '58' };
export const PRICE_DEFAULTS = { ...DEFAULTS, ...EXTRA };
// Live mode: compare against what the website charges right now.
export const useLivePrices = (prices) => Object.assign(PRICE_DEFAULTS, prices);

export const PRICE_TABLES = [
  {
    key: 'member', title: 'Membership fees', first: 'Category',
    cols: [['day', 'Day pass'], ['weekly', 'Weekly pass'], ['season', 'Season'], ['carload', 'Carload day'], ['pickleball', 'Pickleball']],
    rows: [
      { item: 'Full or Family', ids: { day: 'app_full_day', weekly: 'app_full_weekly', season: 'app_full_season', carload: 'app_full_carload', pickleball: 'app_full_pickleball' } },
      { item: 'Associate or Friend', ids: { day: 'app_assoc_day', weekly: 'app_assoc_weekly', season: 'app_assoc_season', carload: 'app_assoc_carload', pickleball: 'app_assoc_pickleball' } },
    ],
  },
  {
    key: 'lodging', title: 'Lodging and services', first: 'Item',
    cols: [['night', 'Night'], ['week', 'Week'], ['month', 'Month'], ['season', 'Season']],
    rows: [
      { item: 'Cabin', ids: { night: 'app_cabin_night', week: 'app_cabin_week' } },
      { item: 'Cottage', ids: { night: 'app_cottage_night', week: 'app_cottage_week' } },
      { item: 'Campsite (RV, serviced)', ids: { night: 'app_campsite_night', week: 'app_campsite_week', month: 'app_campsite_month', season: 'app_campsite_season' } },
      { item: 'Tent site', ids: { night: 'tent_night' } },
      { item: 'Boat Launch and Docking', ids: { night: 'app_boat_night', week: 'app_boat_week', season: 'app_boat_season' } },
      { item: 'Serviced Slip', ids: { night: 'app_slip_night', week: 'app_slip_week', month: 'app_slip_month', season: 'app_slip_season' } },
      { item: 'Guest Pass package (4 passes)', ids: { season: 'app_guest_season' } },
    ],
  },
  {
    key: 'hall', title: 'Hall rental', first: 'Rental option', cols: [['flat', 'Price']],
    rows: [
      { item: 'Friday to Sunday, both halls', ids: { flat: 'hall_fri_both' } },
      { item: 'Friday to Sunday, single hall', ids: { flat: 'hall_fri_single' } },
      { item: 'Saturday to Sunday, both halls', ids: { flat: 'hall_sat_both' } },
      { item: 'Single-day rental', ids: { flat: 'hall_single_day' } },
    ],
  },
  {
    key: 'storage', title: 'RV and boat storage', first: 'Item', cols: [['flat', 'Price']],
    rows: [
      { item: 'Storage, per foot per month', ids: { flat: 'sto_rate' } },
      { item: 'Trailer transfer, campsite to storage', ids: { flat: 'sto_to_storage' } },
      { item: 'Trailer transfer, storage to campsite', ids: { flat: 'sto_to_site' } },
    ],
  },
];

export const PRICE_IDS = PRICE_TABLES.flatMap((t) => t.rows.flatMap((r) => Object.values(r.ids)));
export const changedPrices = (prices) => PRICE_IDS.filter((id) => prices[id] !== PRICE_DEFAULTS[id]);

// The forms that print any of these prices.
export const formsPrinting = (ids) => DOCS.filter((d) => fieldsOf(d).some((f) => ids.includes(f.id)));

export function loadPrices() {
  if (LIVE) return { ...PRICE_DEFAULTS };
  try { return { ...PRICE_DEFAULTS, ...JSON.parse(localStorage.getItem(PRICES_KEY)) }; } catch (e) { return { ...PRICE_DEFAULTS }; }
}
export function savePrices(prices) {
  if (LIVE) return; // drafts last for this visit, so an old draft never hides a new website price
  try { localStorage.setItem(PRICES_KEY, JSON.stringify(prices)); } catch (e) { /* edits stay for this visit only */ }
}

// A price as a number. An emptied box falls back to the original price.
export const priceOf = (prices, id) => {
  const n = toNumber(prices[id]);
  return Number.isNaN(n) ? toNumber(PRICE_DEFAULTS[id]) : n;
};
