// Renders build/icon.svg to PNGs and a multi-size Windows .ico.
// Run with:  npx electron build/make-icons.js
'use strict';
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const dir = __dirname;
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];

function ico(pngs) {
  // ICO with PNG-compressed entries (supported since Windows Vista)
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, buf }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e);
    head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += buf.length;
  });
  return Buffer.concat([head, ...pngs.map(p => p.buf)]);
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,<html><body></body></html>');
  const render = size => win.webContents.executeJavaScript(`new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${size};
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, ${size}, ${size}); ok(c.toDataURL('image/png')); };
    img.onerror = () => fail(new Error('svg failed'));
    img.src = 'data:image/svg+xml;base64,' + ${JSON.stringify(Buffer.from(svg).toString('base64'))};
  })`);
  const pngs = [];
  for (const size of [...SIZES, 512, 1024]) {
    const buf = Buffer.from((await render(size)).split(',')[1], 'base64');
    if (SIZES.includes(size)) pngs.push({ size, buf });
    if (size === 512) fs.writeFileSync(path.join(dir, 'icon.png'), buf);
    if (size === 1024) fs.writeFileSync(path.join(dir, 'icon@2x.png'), buf);
    if (size === 64) fs.writeFileSync(path.join(dir, '..', 'renderer', 'logo-64.png'), buf);
  }
  fs.writeFileSync(path.join(dir, 'icon.ico'), ico(pngs));
  fs.copyFileSync(path.join(dir, 'icon.svg'), path.join(dir, '..', 'renderer', 'logo.svg'));
  console.log('wrote icon.png, icon@2x.png, icon.ico (' + SIZES.join(', ') + ') and renderer/logo.svg');
  app.exit(0);
});
