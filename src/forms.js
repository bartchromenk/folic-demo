// The FOLIC forms the editor can change, and where each editable value is printed.
// Every page is US Letter (612 x 792 pt); positions are measured from the top-left.
//
// A field has one or more "draws": each covers the old text with the cell's background
// colour and prints the new text at the same baseline. One field can print in several
// places (the storage rate appears in English and French, the year in two headings).
export const PAGE = { w: 612, h: 792 };
const WHITE = [255, 255, 255];
const BEIGE = [237, 235, 224];

const price = (v) => '$' + v;
const same = (v) => v;

// A price centred in a table cell.
const cell = (cx, y, hw, text = price) => ({ cover: [cx - hw, y - 1, cx + hw, y + 12], bg: WHITE, align: 'center', x: cx, baseline: y + 9.02, size: 10, font: 'bold', text });

/* ---------- Application form (English and French share the table layout) ---------- */
const MEMBER_COLS = [['season', 'Season', 355.6], ['weekly', 'Weekly pass', 396.1], ['day', 'Day pass', 434.35], ['carload', 'Carload day', 472.65], ['pickleball', 'Pickleball', 513.1]];
const LODGING_COLS = { season: ['Season', 362.35], month: ['Month', 411.9], week: ['Week', 459.2], night: ['Night', 508.65] };

const memberRow = (key, title, y, values) => ({
  key, title,
  fields: MEMBER_COLS.map(([col, label, cx], i) => ({ id: 'app_' + key + '_' + col, label, kind: 'price', value: values[i], draws: [cell(cx, y, 17)] })),
});
const lodgingRow = (key, title, y, values) => ({
  key, title,
  fields: Object.entries(values).map(([col, value]) => ({ id: 'app_' + key + '_' + col, label: LODGING_COLS[col][0], kind: 'price', value, draws: [cell(LODGING_COLS[col][1], y, 21)] })),
});
const yearDraw = (x, y) => ({ cover: [x - 1, y - 1.5, x + 24, y + 12.5], bg: BEIGE, align: 'left', x, baseline: y + 9.02, size: 9.96, font: 'bold', text: same });

const applicationSections = (lang) => [
  {
    title: 'Year',
    rows: [{
      key: 'year', title: null,
      fields: [
        { id: 'app_year_membership', label: 'Year on the membership heading', kind: 'year', wide: true, value: '2026', draws: [lang === 'en' ? yearDraw(465.1, 157.9) : yearDraw(434.0, 158.5)] },
        { id: 'app_year_lodging', label: 'Year on the lodging heading', kind: 'year', wide: true, value: '2026', draws: [lang === 'en' ? yearDraw(489.9, 365.7) : yearDraw(495.0, 365.9)] },
      ],
    }],
  },
  {
    title: 'Membership fees',
    rows: [
      memberRow('full', 'Full or Family', 239.4, ['250', '75', '12', '30', '100']),
      memberRow('assoc', 'Associate or Friend', 319.1, ['275', '85', '15', '40', '125']),
    ],
  },
  {
    title: 'Lodging and services',
    rows: [
      lodgingRow('campsite', 'Campsite', 409.6, { season: '2,520', month: '948', week: '372', night: '57.60' }),
      lodgingRow('cottage', 'Cottage', 439.3, { week: '1,560', night: '240' }),
      lodgingRow('cabin', 'Cabin', 466.3, { week: '546', night: '96' }),
      lodgingRow('boat', 'Boat Launch and Docking', 494.8, { season: '300', week: '90', night: '18' }),
      lodgingRow('slip', 'Serviced Slip', 522.4, { season: '2,100', month: '790', week: '310', night: '48' }),
      lodgingRow('guest', 'Guest Pass package', 563.7, { season: '180' }),
    ],
  },
];

/* ---------- RV and boat storage waiver (one bilingual page) ---------- */
const storageSections = [
  {
    title: 'Year',
    rows: [{
      key: 'year', title: null,
      fields: [{
        id: 'sto_year', label: 'Season year (title and rates heading)', kind: 'year', wide: true, value: '2026',
        draws: [
          { cover: [80, 138, 126, 158], bg: WHITE, align: 'left', x: 83.13, baseline: 153.04, size: 16, font: 'serif', text: same },
          { cover: [19, 276.5, 222, 290.5], bg: BEIGE, align: 'left', x: 19.56, baseline: 286.49, size: 9, font: 'bold', text: (v) => 'Storage Rates ' + v + ' / Frais d’entreposage ' + v },
        ],
      }],
    }],
  },
  {
    title: 'Membership fee for non-members',
    rows: [{
      key: 'member', title: 'Charged when the owner is not already a seasonal member',
      fields: [
        { id: 'sto_fee_full', label: 'Full or Family', kind: 'price', wide: true, value: '250', draws: [{ ...cell(506.5, 208.3, 16), baseline: 217.34, size: 9.96 }] },
        { id: 'sto_fee_assoc', label: 'Associate or Friend', kind: 'price', wide: true, value: '275', draws: [{ ...cell(507, 249.0, 16), baseline: 258.02, size: 9.96 }] },
      ],
    }],
  },
  {
    title: 'Storage rates',
    rows: [{
      key: 'rates', title: null,
      fields: [
        {
          id: 'sto_rate', label: 'Per foot, per month', kind: 'price', value: '1.50',
          draws: [
            { cover: [462, 304, 530, 329], bg: WHITE, align: 'center', x: 495.75, baseline: 314.81, size: 9, font: 'bold', text: (v) => '$' + v + '/ft/mth' },
            { cover: null, align: 'center', x: 495.75, baseline: 325.25, size: 9, font: 'bold', maxW: 66, text: (v) => v + ' $/pi/mois' },
          ],
        },
        { id: 'sto_to_storage', label: 'Campsite to storage', kind: 'price', value: '50', draws: [{ cover: [476, 333, 516, 348.5], bg: WHITE, align: 'center', x: 497.4, baseline: 344.18, size: 9.96, font: 'bold', text: price }] },
        { id: 'sto_to_site', label: 'Storage to campsite', kind: 'price', value: '75', draws: [{ cover: [476, 352.5, 516, 368], bg: WHITE, align: 'center', x: 497.4, baseline: 363.86, size: 9.96, font: 'bold', text: price }] },
      ],
    }],
  },
];

/* ---------- Hall rental application (one bilingual page, no printed prices) ---------- */
const hallSections = [
  {
    title: 'Deposit',
    rows: [{
      key: 'deposit', title: 'The form has no prices printed on it. You can pre-print the deposit amount in the Deposit box, or leave it blank to be filled in by hand.',
      fields: [{
        id: 'hall_deposit', label: 'Deposit amount', kind: 'price', optional: true, value: '',
        draws: [{ cover: null, align: 'left', x: 260, baseline: 678.82, size: 9, font: 'regular', maxW: 104, text: same }],
      }],
    }],
  },
];

export const DOCS = [
  { key: 'app-en', group: 'app', label: 'Application form, English', file: 'application-en', sections: applicationSections('en'), note: 'Changes apply to both the English and French application form.' },
  { key: 'app-fr', group: 'app', label: 'Application form, French', file: 'application-fr', sections: applicationSections('fr'), note: 'Changes apply to both the English and French application form.' },
  { key: 'storage', group: 'storage', label: 'RV and boat storage waiver', file: 'storage-waiver', sections: storageSections, note: 'One page covers English and French, so each change prints in both languages.' },
  { key: 'hall', group: 'hall', label: 'Hall rental application', file: 'hall-rental', sections: hallSections, note: 'One page covers English and French.' },
];

export const fieldsOf = (doc) => doc.sections.flatMap((s) => s.rows.flatMap((r) => r.fields));
export const DEFAULTS = Object.fromEntries(DOCS.flatMap(fieldsOf).map((f) => [f.id, f.value]));

export const cleanPrice = (v) => v.replace(/[^0-9.,]/g, '').slice(0, 9);
export const cleanYear = (v) => v.replace(/[^0-9]/g, '').slice(0, 4);
export const cleaner = (f) => (f.kind === 'year' ? cleanYear : cleanPrice);

// Width available to a draw's text, and a rough text width used by the on-screen preview.
export const maxWidth = (d) => d.maxW || (d.cover ? d.cover[2] - d.cover[0] - 2 : 200);
export const roughWidth = (text, size) => [...text].reduce((w, ch) => w + ('.,/ '.includes(ch) ? 0.28 : /[0-9$]/.test(ch) ? 0.556 : 0.6), 0) * size;
export function fitSize(text, d, measure) {
  let size = d.size;
  while (size > 6 && measure(text, size) > maxWidth(d)) size -= 0.5;
  return size;
}

// Writes the changed values onto the original PDF and returns the new file's bytes.
// Untouched values are left exactly as printed.
export async function buildPdf(doc, values) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const response = await fetch('/forms/' + doc.file + '.pdf');
  if (!response.ok) throw new Error('Could not load the original form');
  const pdf = await PDFDocument.load(await response.arrayBuffer());
  const page = pdf.getPage(0);
  const fonts = {
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    serif: await pdf.embedFont(StandardFonts.TimesRomanBold),
  };

  fieldsOf(doc).filter((f) => values[f.id] !== f.value).forEach((f) => {
    // Paint every cover first, so one draw's cover never hides another draw's text.
    f.draws.filter((d) => d.cover).forEach((d) => {
      const [x0, y0, x1, y1] = d.cover;
      page.drawRectangle({ x: x0, y: PAGE.h - y1, width: x1 - x0, height: y1 - y0, color: rgb(d.bg[0] / 255, d.bg[1] / 255, d.bg[2] / 255) });
    });
    if (!values[f.id]) return;
    f.draws.forEach((d) => {
      const font = fonts[d.font];
      const text = d.text(values[f.id]);
      const size = fitSize(text, d, (t, s) => font.widthOfTextAtSize(t, s));
      const x = d.align === 'center' ? d.x - font.widthOfTextAtSize(text, size) / 2 : d.x;
      page.drawText(text, { x, y: PAGE.h - d.baseline, size, font, color: rgb(0, 0, 0) });
    });
  });
  return pdf.save();
}
