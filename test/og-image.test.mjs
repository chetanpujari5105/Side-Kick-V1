// The share image (og:image / twitter:image) is the one the owner approved on 2026-12-11: the hero's light Mac window
// and light phone with the headline, built from the live design at 46d9d0a. Platforms show it at 1200x630 and smaller.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const APPROVED_SHA256 = '973b5959d80906ab6b8c66ad5c5e993397ada78565211332b0cff9824328becd';

test('icons/og-image.png is the approved 1200x630 PNG, under 300 KB', () => {
  const buf = fs.readFileSync(path.join(ROOT, 'icons/og-image.png'));
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG signature');
  assert.equal(buf.subarray(12, 16).toString('latin1'), 'IHDR');
  assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1200, 630]);
  assert.ok(buf.length <= 300 * 1024, `${Math.round(buf.length / 1024)} KB`);
  assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), APPROVED_SHA256, 'not the approved image');
});

test('pages that size the share image say 1200x630 and describe it with the headline', () => {
  for (const f of ['Home.dc.html', 'Roadmap.dc.html', 'Support.dc.html']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.match(src, /<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">/, f);
    assert.match(src, /<meta property="og:image:alt" content="Sidekick: Your Android phone, on your Mac\.">/, f);
  }
});
