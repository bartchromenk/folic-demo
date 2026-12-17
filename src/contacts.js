// Draws the Contact Us picture. The on-screen preview and the downloaded file come
// from the same drawing, so what staff see is what they get.
export const SHEET = { w: 2550, h: 3301 };
export const MAX_CONTACTS = 10; // five rows of two fit on the page

export function drawContacts(canvas, contacts) {
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, SHEET.w, SHEET.h);
  g.fillStyle = '#960000'; g.fillRect(0, 0, 305, SHEET.h);

  g.save();
  g.translate(152, 1645); g.rotate(-Math.PI / 2);
  g.fillStyle = '#f1f1f1'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '200px Arial, Helvetica, sans-serif';
  g.fillText('FOLIC CONTACT LIST', 0, 8, 2200);
  g.restore();

  const line = (text, x, y, maxW, font) => {
    let size = 46;
    do { g.font = font(size); size -= 1; } while (g.measureText(text).width > maxW && size > 20);
    g.fillText(text, x, y);
  };
  contacts.forEach((c, i) => {
    const x = i % 2 ? 1458 : 473, y = 110 + Math.floor(i / 2) * 620, w = 907;
    g.fillStyle = '#2f3046'; g.fillRect(x, y, w, 169);
    g.fillStyle = '#f1f1f1'; g.fillRect(x, y + 169, w, 403);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    line((c.role || '').toUpperCase(), x + w / 2, y + 104, w - 60, (s) => 'bold ' + s + 'px Arial, Helvetica, sans-serif');
    g.fillStyle = '#111'; g.textAlign = 'left';
    const body = (s) => 'bold ' + s + 'px Calibri, Carlito, Arial, sans-serif';
    line(c.name || '', x + 25, y + 260, w - 50, body);
    line(c.email || '', x + 25, y + 388, w - 50, body);
    line(c.phone ? 'C: ' + c.phone : '', x + 25, y + 516, w - 50, body);
  });
}
