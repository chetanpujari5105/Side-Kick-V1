// The home hero's phone (PhoneScreen.dc.html, theme "light"): a light Android screen with an ink outline beside the
// light Mac window, legible at the hero's 0.5 scale, kept out of browser dark modes, and honest about what it shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const PHONE = read('PhoneScreen.dc.html'), HOME = read('Home.dc.html');
const theme = name => {
  const m = PHONE.match(new RegExp(`\\b${name}: (\\{[^}]*\\})`));
  assert.ok(m, `THEMES.${name} is a flat object`);
  return Function(`return ${m[1]}`)();
};

// WCAG 2 contrast, with rgba composited over what it sits on.
const rgba = c => {
  c = c.trim();
  if (c === 'transparent') return [0, 0, 0, 0];
  if (c[0] === '#') return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).concat(1);
  const v = c.match(/rgba?\(([^)]*)\)/)[1].split(',').map(Number);
  return [v[0], v[1], v[2], v[3] ?? 1];
};
const over = (fg, bg) => { const f = rgba(fg), b = rgba(bg); return '#' + [0, 1, 2].map(i => Math.round(f[i] * f[3] + b[i] * (1 - f[3])).toString(16).padStart(2, '0')).join(''); };
const lum = c => { const [r, g, b] = rgba(c).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const ground = s => s.match(/#[0-9A-Fa-f]{6}(?![^(]*\))/g).pop(); // a background's solid base colour

test('the hero phone is the light theme; Download\'s scan phone keeps the app\'s own look', () => {
  assert.match(HOME, /<dc-import name="PhoneScreen" screen="devices" theme="light"/);
  const dl = read('Download.dc.html').match(/<dc-import name="PhoneScreen"[^>]*>/)[0];
  assert.doesNotMatch(dl, /theme=/);
  const app = theme('app');
  assert.deepEqual([app.bezel, app.screen, app.notch, app.t1, app.scheme], ['#1B1B1D', '#0A0A0A', '#000', '#F2F3F5', 'normal'],
    'app theme = Sidekick for Android\'s canvas and text (core/ui/SidekickColors.kt)');
});

test('light phone: text 4.5:1, borders and icons 3:1, 2px edges (1 device px at the hero\'s 0.5 scale)', () => {
  const c = theme('light'), screen = ground(c.screen), hero = ground(c.heroBg);
  const text = {
    'grey text on card': [c.t2, c.card], 'grey text on screen': [c.t2, screen], 'labels on card': [c.t3, c.card],
    'olive text on card': [c.accentText, c.card], 'olive text on screen': [c.accentText, screen],
    'hero labels': [c.heroMeta, hero], 'Connected pill': [c.accentText, over(c.pillBg, hero)],
    'tab label': [c.tabOff, c.tabBg], 'active tab': [c.tabOn, over(c.tabOnBg, c.tabBg)], 'button text on lime': [c.onFill, c.fill],
  };
  for (const [k, [f, b]] of Object.entries(text)) assert.ok(ratio(f, b) >= 4.5, `${k}: ${ratio(f, b).toFixed(2)}`);
  const ui = {
    'card border vs screen': [over(c.line, screen), screen], 'card border vs card': [over(c.line, c.card), c.card],
    'hero border vs screen': [over(c.heroLine, screen), screen], 'lime chip icon': [c.limeFg, over(c.limeBg, c.card)],
    'violet chip icon': [c.violetFg, over(c.violetBg, c.card)], 'hero chip icon': [c.heroChipFg, over(c.heroChipBg, hero)],
  };
  // 3.3, not 3: the 2px edge is antialiased to 1 device pixel, which costs a little (3.89 source -> 3.62 rendered).
  for (const [k, [f, b]] of Object.entries(ui)) assert.ok(ratio(f, b) >= 3.3, `${k}: ${ratio(f, b).toFixed(2)}`);
  assert.equal(c.bw, '2px');
  assert.equal(c.scheme, 'only light', 'browser dark modes may not recolour it');
});

test('the Sent to Mac row shows a photo: a small WebP that ships, decorative inside the labelled picture', () => {
  const f = path.join(ROOT, 'images/hero/phone-photo.webp');
  assert.ok(fs.existsSync(f), 'images/hero/phone-photo.webp');
  const buf = fs.readFileSync(f);
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  assert.ok(buf.length <= 4096, `${buf.length} bytes`);
  const img = PHONE.match(/<img\b[^>]*src="images\/hero\/phone-photo\.webp"[^>]*>/);
  assert.ok(img, 'a literal img src, so the link check sees it');
  assert.match(img[0], /\salt=""/); assert.match(img[0], /\swidth="34"/); assert.match(img[0], /\sheight="34"/);
  const sent = PHONE.slice(PHONE.indexOf('phone-photo.webp'), PHONE.indexOf('phone-photo.webp') + 600);
  assert.match(sent, /Sent to Mac/);
  assert.doesNotMatch(PHONE, /north_east/, 'no arrow placeholder where the photo goes');
});

test('the lower third shows the real Devices screen\'s Nearby devices section, not empty canvas', () => {
  const dev = PHONE.slice(PHONE.indexOf('isDevices }}'), PHONE.indexOf('isFeed }}'));
  assert.match(dev, />Nearby devices</);
  assert.match(dev, /refresh<\/span>Scan again/);
  assert.match(dev, /No other devices found on this Wi-Fi\./);
});

test('honest: an illustration, example data only, nothing the Play build lacks', () => {
  assert.match(PHONE, /Illustration styled after Sidekick for Android/);
  for (const bad of [/\bsms\b/i, /\bMessages\b/, /\bOTP\b/i, /one-time code/i, /webcam/i, /Sam Okafor/, /\bcaller\b/i])
    assert.doesNotMatch(PHONE, bad, String(bad));
});

test('small screens clip the composition sideways only, so the phone\'s ink base is not cut off', () => {
  assert.match(HOME, /compClip: mid \? 'visible' : 'clip visible'/);
});
