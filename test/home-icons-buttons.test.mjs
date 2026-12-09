// Two things a visitor saw on the 2026-12-09 preview: an icon name the subset font lacks prints as its word
// ("PERSON" across the call card), and the hero's Google Play pill didn't lift on hover like Get Sidekick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// The ligatures in fonts/MaterialSymbolsRounded-subset.woff2, measured 2026-12-09 by rendering each name in Chrome
// with only that font (a name in the font draws one 1em glyph; a missing one spells itself out). Adding an icon
// means adding it to the font first, then here.
const IN_SUBSET = new Set(`add arrow_back battery_full call chat_bubble check chevron_right close content_copy content_paste
download error expand_more folder image info lan link lock mail monitor_heart music_note north_east open_in_new pause
refresh reply schedule screen_share search send settings skip_next skip_previous sms travel_explore upload_file
volume_up wifi`.split(/\s+/));
// MacWindow.dc.html swaps this one for north_east before it is shown.
const REMAPPED = new Set(['local_shipping']);

test('every Material Symbols icon a page uses is in the subset font (a missing one prints its name)', () => {
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.dc.html'))
    .concat(fs.readdirSync(path.join(ROOT, 'manual')).filter(f => f.endsWith('.dc.html')).map(f => 'manual/' + f));
  const missing = [];
  for (const f of pages) {
    const src = read(f);
    const names = [...src.matchAll(/font-family:'Material Symbols Rounded'[^>]*>([a-z_]+)</g), ...src.matchAll(/\bicon:\s*['"]([a-z_]+)['"]/g)].map(m => m[1]);
    for (const n of names) if (!IN_SUBSET.has(n) && !REMAPPED.has(n)) missing.push(`${f}: ${n}`);
  }
  assert.deepEqual(missing, []);
});

test('every 56px pill link on Home lifts on hover like Get Sidekick', () => {
  const pills = (read('Home.dc.html').match(/<a\b[^>]*style="min-height:56px;[^"]*border-radius:999px[^"]*"[^>]*>/g) || []);
  assert.ok(pills.length >= 4, 'hero and closing Get Sidekick + Google Play');
  for (const a of pills) {
    assert.match(a, /transition:transform \.15s, box-shadow \.15s/, a.slice(0, 90));
    assert.match(a, /style-hover="transform:translateY\(-2px\);box-shadow:0 3px 0 #17142E;color:#17142E;"/, a.slice(0, 90));
  }
});
