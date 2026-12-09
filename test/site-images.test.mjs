// The screenshots on the guides and the home page (scripts/content-pages.mjs SHOTS, Home.dc.html), and the Android
// trademark line wherever the site's public copy says Android.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { contentPages, SHOTS, esc } from '../scripts/content-pages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const build = (mode) => spawnSync(process.execPath, ['scripts/build-site.mjs'], { cwd: ROOT, env: { PATH: process.env.PATH, VERCEL: '1', SITE_MODE: mode, TURNSTILE_SITE_KEY: '0x4AAAAAAAtestsitekeyonly', APP_ORIGIN: 'https://example.test' }, encoding: 'utf8' });
const restoreLocal = () => execFileSync(process.execPath, ['scripts/build-site.mjs', '--local'], { cwd: ROOT, stdio: 'ignore' });
const TM = 'Android is a trademark of Google LLC.';
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];

// A WebP's pixel size from its own header: lossy (VP8), lossless (VP8L) or extended (VP8X).
function webpSize(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF'); assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
  if (kind === 'VP8X') return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  throw new Error(`unknown WebP chunk ${kind}`);
}

test('every screenshot file exists, stays small, and the size SHOTS lists is the file’s real size', () => {
  for (const [k, x] of Object.entries(SHOTS)) {
    const f = path.join(ROOT, x.src);
    assert.ok(fs.existsSync(f), `${k}: ${x.src} exists`);
    const buf = fs.readFileSync(f);
    assert.ok(buf.length <= 120 * 1024, `${k}: ${buf.length} bytes, at most 120 KB`);
    assert.deepEqual(webpSize(buf), { w: x.w, h: x.h }, `${k}: header size`);
    assert.ok(x.w % 2 === 0 && x.h % 2 === 0, `${k}: even pixels, so the half-size box is exact`);
  }
});

test('automated build: each guide shows one screenshot, lazy, with its alt text and a box of half its pixels; the file ships', () => {
  const r = build('automated');
  try {
    assert.equal(r.status, 0, r.stderr);
    const guides = contentPages().filter(p => p.kind === 'guide');
    assert.equal(guides.length, 4);
    const used = new Set();
    for (const g of guides) {
      const html = fs.readFileSync(path.join(DIST, g.file), 'utf8');
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      const imgs = main.match(/<img\b[^>]*>/g) || [];
      assert.equal(imgs.length, 1, `${g.path}: one screenshot`);
      const tag = imgs[0];
      const shot = Object.values(SHOTS).find(x => x.src === attr(tag, 'src'));
      assert.ok(shot, `${g.path}: src is a listed screenshot`);
      used.add(shot.src);
      assert.equal(attr(tag, 'alt'), esc(shot.alt), `${g.path}: alt`);
      assert.ok(shot.alt.length >= 40, `${g.path}: alt describes the picture`);
      assert.equal(attr(tag, 'width'), String(shot.w / 2), `${g.path}: width`);
      assert.equal(attr(tag, 'height'), String(shot.h / 2), `${g.path}: height`);
      assert.equal(attr(tag, 'loading'), 'lazy', `${g.path}: lazy`);
      assert.equal(attr(tag, 'decoding'), 'async', `${g.path}: async decode`);
      assert.ok(main.indexOf(tag) > main.indexOf('<h2'), `${g.path}: below the first heading, not in the first screen`);
      assert.ok(fs.existsSync(path.join(DIST, shot.src)), `${g.path}: ${shot.src} is in the build`);
    }
    assert.equal(used.size, 4, 'each guide has its own screenshot');
    assert.ok(fs.readFileSync(path.join(DIST, guides[0].file), 'utf8').includes(TM), 'content pages carry the trademark line');
  } finally { restoreLocal(); }
});

test('home: the Photos card shows the real screenshot, lazy, with SHOTS.photos’ alt text and half its pixels', () => {
  const src = fs.readFileSync(path.join(ROOT, 'Home.dc.html'), 'utf8');
  // Relative, like every other asset in the .dc.html pages, so it resolves wherever the page is served.
  const rel = SHOTS.photos.src.replace(/^\//, '');
  const tags = (src.match(/<img\b[^>]*>/g) || []).filter(t => attr(t, 'src') === rel);
  assert.equal(tags.length, 1, 'one Photos screenshot');
  const t = tags[0];
  assert.equal(attr(t, 'alt'), SHOTS.photos.alt);
  assert.equal(attr(t, 'width'), String(SHOTS.photos.w / 2));
  assert.equal(attr(t, 'height'), String(SHOTS.photos.h / 2));
  assert.equal(attr(t, 'loading'), 'lazy');
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `${rel} exists beside Home.dc.html`);
  assert.ok(src.indexOf(t) > src.indexOf('id="bento-h"'), 'below the fold, in the bento section');
});

test('no screenshot name or alt text carries personal data, and nothing unlisted ships beside them', () => {
  const PRIVATE = /chetan|pujari|macbook|192\.168|@|shell|headshot|whatsapp|instagram/i;
  for (const [k, x] of Object.entries(SHOTS)) {
    assert.ok(!PRIVATE.test(x.src), `${k}: file name`);
    assert.ok(!PRIVATE.test(x.alt), `${k}: alt text`);
  }
  const files = fs.readdirSync(path.join(ROOT, 'images/screens'));
  assert.deepEqual(files.sort(), Object.values(SHOTS).map(x => path.basename(x.src)).sort(), 'no unlisted file in images/screens');
});

test('trademark: every public page that says Android carries the attribution', () => {
  assert.ok(fs.readFileSync(path.join(ROOT, 'SiteFooter.dc.html'), 'utf8').includes(TM), 'the shared footer');
  const pages = [...fs.readdirSync(ROOT).filter(f => f.endsWith('.dc.html')), ...fs.readdirSync(path.join(ROOT, 'manual')).filter(f => f.endsWith('.dc.html')).map(f => 'manual/' + f)];
  const PARTS = new Set(['SiteFooter.dc.html', 'SiteHeader.dc.html', 'MacWindow.dc.html', 'PhoneScreen.dc.html', 'RoadmapTrack.dc.html']);
  let checked = 0;
  for (const f of pages) {
    if (PARTS.has(path.basename(f))) continue; // embedded parts, shown inside a page that has the footer
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (!/Android/.test(src)) continue;
    checked++;
    assert.ok(/<dc-import name="SiteFooter"/.test(src) || src.includes(TM), `${f} says Android: it shows the footer or the line`);
  }
  assert.ok(checked >= 6, `pages checked: ${checked}`);
  assert.ok(fs.readFileSync(path.join(ROOT, 'server/pages.mjs'), 'utf8').includes(TM), 'server pages (sign-up results)');
});
