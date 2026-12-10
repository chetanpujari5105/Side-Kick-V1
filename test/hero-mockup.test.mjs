// The Home hero's Mac window + phone (2026-12-10). The dark window on the dark phone read as one black box (cards
// 1.09:1 against the window), and a browser's forced dark mode darkened what was left. The hero now draws the
// window light, styled after the Mac app's Light appearance, and keeps the phone dark.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const home = read('Home.dc.html'), mac = read('MacWindow.dc.html'), phone = read('PhoneScreen.dc.html');
const hero = home.slice(home.indexOf('<section aria-labelledby="hero-h"'), home.indexOf('</section>', home.indexOf('aria-labelledby="hero-h"')));

// WCAG 2 relative luminance and contrast; rgba() is composited over the ground it sits on.
const rgb = (c, over) => {
  const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(c);
  if (!m) return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const g = rgb(over), a = +m[4];
  return [1, 2, 3].map((i, k) => Math.round(+m[i] * a + g[k] * (1 - a)));
};
const lum = (c) => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (fg, bg) => { const a = lum(rgb(fg, bg)), b = lum(rgb(bg)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };

const theme = (name) => {
  const m = new RegExp(`\\b${name}: (\\{[^}]*\\})`).exec(mac);
  assert.ok(m, `MacWindow has a ${name} theme`);
  return Function(`return ${m[1]}`)();
};

test('the hero window is drawn light; the feature tabs keep the dark window', () => {
  assert.match(hero, /<dc-import name="MacWindow" pane="overview" theme="light"/);
  const tabs = home.match(/<dc-import name="MacWindow" pane="\{\{ p\.pane \}\}"[^>]*>/);
  assert.ok(tabs && !/theme=/.test(tabs[0]), 'feature tabs import has no theme (dark by default)');
});

test('light window: text clears 4.5:1 and card edges 3:1 where they are drawn', () => {
  const c = theme('light');
  const hero = c.heroBg.match(/#[0-9A-Fa-f]{6}(?=\s*$)/)[0];
  for (const ground of [c.card, c.canvas, hero, c.side]) for (const t of ['t1', 't2', 't3', 'accent']) {
    assert.ok(ratio(c[t], ground) >= 4.5, `${t} ${c[t]} on ${ground}: ${ratio(c[t], ground).toFixed(2)}`);
  }
  assert.ok(ratio(c.accent, c.tint) >= 4.5, 'olive on the lime tint');
  assert.ok(ratio(c.onFill, c.fill) >= 4.5, 'text on the lime fill');
  // 3.6 in source so the edge still clears 3:1 once the hero's 0.56 scale antialiases it (3.85 drew as 3.49).
  for (const ground of [c.canvas, c.card]) assert.ok(ratio(c.cardLine, ground) >= 3.6, `card edge on ${ground}: ${ratio(c.cardLine, ground).toFixed(2)}`);
  assert.equal(c.bw, '2px', 'a 1px edge renders under a pixel at the hero scale');
  assert.ok(ratio(c.frame, '#E8E2FF') >= 3 && ratio(c.frame, '#F6F3EC') >= 3, 'window edge on the lavender blob and the cream page');
});

test('forced dark: the window, the phone and the connector are kept out of it', () => {
  assert.equal(theme('light').scheme, 'only light');
  const wrappers = [...hero.matchAll(/<div data-anim="rise"[^>]*>/g)].map(m => m[0]);
  assert.equal(wrappers.length, 2, 'window and phone wrappers');
  for (const w of wrappers) assert.match(w, /color-scheme:only light/);
  const svg = hero.slice(hero.indexOf('<svg'), hero.indexOf('</svg>'));
  assert.match(svg, /^<svg[^>]*color-scheme:only light/);
  assert.doesNotMatch(svg, /#17142E/, 'ink vanishes on a forced-dark page');
  // The connector holds 3:1 on the cream page, the lavender blob, and both as Chrome's forced dark drew them (measured 2026-12-10).
  const line = svg.match(/stroke="(#[0-9A-F]{6})"/)[1];
  for (const g of ['#F6F3EC', '#E8E2FF', '#26241F', '#2F2C42']) assert.ok(ratio(line, g) >= 3, `connector on ${g}: ${ratio(line, g).toFixed(2)}`);
});

test('honest pictures: nothing the Google Play build lacks (no SMS, no Messages screen)', () => {
  for (const [f, src] of [['MacWindow', mac], ['PhoneScreen', phone]]) {
    for (const bad of [/\bMessages\b/, /\bMESSAGES\b/, /'sms'/, />sms</, /\bSMS\b/, /Sam Okafor/]) assert.doesNotMatch(src, bad, `${f}: ${bad}`);
  }
  assert.doesNotMatch(mac, /isMessages|&quot;messages&quot;/, 'no Messages pane');
});

test('the light window says it is an illustration styled after the app', () => {
  assert.match(mac, /Illustration styled after Sidekick for Mac/);
});

test('phone labels clear 4.5:1 on the phone card', () => {
  assert.doesNotMatch(phone, /#6B6E7A/i);
  assert.ok(ratio('#8E919D', '#161616') >= 4.5 && ratio('#8E919D', '#0E120A') >= 4.5);
  assert.match(phone, /#8E919D/);
});
