// Where each editable value sits on the FOLIC application form (US Letter, 612 x 792 pt,
// measured from the top-left). The English and French forms share the same table layout;
// only the year labels sit in different places.
export const PAGE = { w: 612, h: 792 };

const MEMBER_COLS = [['season', 'Season', 355.6], ['weekly', 'Weekly pass', 396.1], ['day', 'Day pass', 434.35], ['carload', 'Carload day', 472.65], ['pickleball', 'Pickleball', 513.1]];
const LODGING_COLS = { season: ['Season', 362.35], month: ['Month', 411.9], week: ['Week', 459.2], night: ['Night', 508.65] };

const memberRow = (key, title, y, values) => ({
  key, title,
  fields: MEMBER_COLS.map(([col, label, cx], i) => ({ id: key + '_' + col, label, cx, y, hw: 17, value: values[i] })),
});
const lodgingRow = (key, title, y, values) => ({
  key, title,
  fields: Object.entries(values).map(([col, value]) => ({ id: key + '_' + col, label: LODGING_COLS[col][0], cx: LODGING_COLS[col][1], y, hw: 21, value })),
});

export const SECTIONS = [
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

// Year printed in the two table headings. `x` is the left edge of the year.
export const YEARS = [
  { id: 'year_membership', label: 'Year on the membership heading', value: '2026', y: { en: 157.9, fr: 158.5 }, x: { en: 465.1, fr: 434.0 } },
  { id: 'year_lodging', label: 'Year on the lodging heading', value: '2026', y: { en: 365.7, fr: 365.9 }, x: { en: 489.9, fr: 495.0 } },
];
export const YEAR_BG = [237, 235, 224];

export const PRICE_FIELDS = SECTIONS.flatMap((s) => s.rows.flatMap((r) => r.fields));
export const DEFAULTS = Object.fromEntries([...PRICE_FIELDS, ...YEARS].map((f) => [f.id, f.value]));

export const DOCS = [
  { key: 'en', label: 'Application form, English', file: 'application-en' },
  { key: 'fr', label: 'Application form, French', file: 'application-fr' },
];

export const cleanPrice = (v) => v.replace(/[^0-9.,]/g, '').slice(0, 9);
export const cleanYear = (v) => v.replace(/[^0-9]/g, '').slice(0, 4);

// Writes the changed values onto the original PDF and returns the new file's bytes.
// Untouched values are left exactly as printed.
export async function buildPdf(doc, values) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const response = await fetch('/forms/' + doc.file + '.pdf');
  if (!response.ok) throw new Error('Could not load the original form');
  const pdf = await PDFDocument.load(await response.arrayBuffer());
  const page = pdf.getPage(0);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const BASELINE = 9.05;

  PRICE_FIELDS.filter((f) => values[f.id] !== f.value).forEach((f) => {
    const text = '$' + values[f.id];
    let size = 10;
    while (size > 6 && font.widthOfTextAtSize(text, size) > f.hw * 2 - 2) size -= 0.5;
    page.drawRectangle({ x: f.cx - f.hw, y: PAGE.h - (f.y + 12), width: f.hw * 2, height: 13, color: rgb(1, 1, 1) });
    page.drawText(text, { x: f.cx - font.widthOfTextAtSize(text, size) / 2, y: PAGE.h - (f.y + BASELINE), size, font, color: rgb(0, 0, 0) });
  });
  YEARS.filter((f) => values[f.id] !== f.value).forEach((f) => {
    const x = f.x[doc.key], y = f.y[doc.key];
    page.drawRectangle({ x: x - 1, y: PAGE.h - (y + 12.5), width: 25, height: 14, color: rgb(YEAR_BG[0] / 255, YEAR_BG[1] / 255, YEAR_BG[2] / 255) });
    page.drawText(values[f.id], { x, y: PAGE.h - (y + BASELINE), size: 9.96, font, color: rgb(0, 0, 0) });
  });
  return pdf.save();
}
