// The public pages describe what the Google Play build does: it has no SMS and no text-message reading, and the
// pictures use no contact names. The honest disclaimers ("the Google Play version doesn't read text messages")
// live in scripts/content-pages.mjs and are not .dc.html pages, so they are not checked here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pages = [
  ...fs.readdirSync(ROOT).filter(f => f.endsWith('.dc.html')),
  ...fs.readdirSync(path.join(ROOT, 'manual')).filter(f => f.endsWith('.dc.html')).map(f => 'manual/' + f),
];
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('no public page offers SMS, text messages or a contact\'s name', () => {
  assert.ok(pages.length > 10, `${pages.length} pages`);
  for (const f of pages) {
    const src = read(f);
    for (const bad of [/\bsms\b/i, /READ_SMS/, /Sam Okafor/, /\bMessages\b/, /notifications, messages/])
      assert.doesNotMatch(src, bad, `${f}: ${bad}`);
  }
});

test('home: the reply card is a chat app\'s notification answered inline, with a group, not a person', () => {
  const src = read('Home.dc.html');
  const card = src.slice(src.indexOf('Yes! 10am by the bakery') - 1500, src.indexOf('Yes! 10am by the bakery'));
  assert.match(card, />chat_bubble</);
  assert.match(card, /Chat · Market crew/);
  assert.match(card, />Reply</);
});

test('support: the permissions list only names what the Play build asks for, and contacts are not for messages', () => {
  const src = read('Support.dc.html');
  assert.doesNotMatch(src, /a: 'SMS'/);
  assert.match(src, /a: 'Contacts', mono: 'READ_CONTACTS', b: 'Shows names instead of numbers in calls\.'/);
  assert.match(src, /I\('Held in memory\.', 'Notification text and clipboard contents shown on the Mac/);
});
