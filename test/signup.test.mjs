import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, cookieOf, ORIGIN } from './helpers.mjs';
import { MSG } from '../server/validate.mjs';

test('valid signup: 200 only after the row exists, form session cookie, confirm email queued', async () => {
  const h = setup();
  const res = await h.signup();
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, stage: 'check_email' }, 'the pool is empty here: the email flow');
  const sc = res.headers.get('set-cookie');
  assert.match(sc, /^sk_session=/);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=86400']) assert.ok(sc.includes(flag), flag);
  const row = await h.repo.getSignupByEmail('alex@example.com');
  assert.equal(row.state, 'pending_email');
  assert.equal(row.macChip, 'apple');
  assert.ok(h.linkFrom('alex@example.com'), 'a confirm link was queued');
});

test('400 field errors use the Handoff strings', async () => {
  const h = setup();
  const res = await h.signup({ name: ' ', email: 'alex@example', macChip: 'x64', phoneModel: '', privacyAccepted: false });
  assert.equal(res.status, 400);
  const b = await res.json();
  assert.equal(b.ok, false);
  assert.deepEqual(b.fieldErrors, { name: MSG.name, email: MSG.email, macChip: MSG.chip, phoneModel: MSG.phone, privacyAccepted: MSG.privacy });
  assert.equal(MSG.email, 'Enter an email address like name@example.com.');
  assert.equal(MSG.chip, "Choose your Mac's chip, or Not sure.");
  assert.equal((await h.signup({ email: '' })).status, 400);
  assert.equal((await h.signup({ macChip: 'intel' })).status, 400);
  assert.equal(h.repo.debugCount('signups'), 0, 'nothing written for invalid input');
});

test('idempotent: same email twice → one row, identical response, no leak', async () => {
  const h = setup();
  const a = await h.signup();
  const b = await h.signup({ name: 'Someone Else', email: '  ALEX@example.com ', phoneModel: 'Other' });
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.deepEqual(await a.json(), await b.json());
  assert.equal(h.repo.debugCount('signups'), 1);
  const row = await h.repo.getSignupByEmail('alex@example.com');
  assert.equal(row.name, 'Alex Rivera', 'a second signup cannot change stored details');
  // An unknown email and a known one produce the same headers apart from the cookie value.
  const c = await h.signup({ email: 'new@example.com' });
  assert.equal(c.status, 200);
  assert.deepEqual([...b.headers.keys()].sort(), [...c.headers.keys()].sort());
});

test('rate limit per IP: 429 with retryAfter, nothing written', async () => {
  const h = setup({ env: { RATE_LIMIT_SIGNUP_IP: '2/3600' } });
  assert.equal((await h.signup({ email: 'a1@example.com' })).status, 200);
  assert.equal((await h.signup({ email: 'a2@example.com' })).status, 200);
  const r = await h.signup({ email: 'a3@example.com' });
  assert.equal(r.status, 429);
  const b = await r.json();
  assert.equal(b.error, 'RATE_LIMITED');
  assert.ok(Number.isInteger(b.retryAfter) && b.retryAfter > 0 && b.retryAfter <= 3600);
  assert.equal(r.headers.get('retry-after'), String(b.retryAfter));
  assert.equal(await h.repo.getSignupByEmail('a3@example.com'), null);
  // Another IP is unaffected; the window passes.
  assert.equal((await h.signup({ email: 'a4@example.com' }, { ip: '198.51.100.9' })).status, 200);
  h.clock.advance(3600 * 1000);
  assert.equal((await h.signup({ email: 'a5@example.com' })).status, 200);
});

test('rate limit per email applies to every address alike', async () => {
  const h = setup({ env: { RATE_LIMIT_SIGNUP_EMAIL: '2/3600' } });
  for (let i = 0; i < 2; i++) assert.equal((await h.signup({}, { ip: `198.51.100.${i}` })).status, 200);
  assert.equal((await h.signup({}, { ip: '198.51.100.50' })).status, 429);
});

for (const mode of ['fail', 'timeout', 'error', 'hostname', 'throw']) {
  test(`Turnstile ${mode} → fails closed (403), nothing written`, async () => {
    const h = setup();
    h.botCheck.mode = mode;
    const r = await h.signup();
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error, 'BOT_CHECK_FAILED');
    assert.equal(r.headers.get('set-cookie'), null);
    assert.equal(h.repo.debugCount('signups'), 0);
  });
}

test('missing captcha token fails closed', async () => {
  const h = setup();
  const r = await h.signup({ captchaToken: undefined });
  assert.equal(r.status, 403);
});

test('database failure → 5xx, no cookie, never a 200', async () => {
  const h = setup();
  h.repo.failNext = 'upsertSignup';
  const r = await h.signup();
  assert.equal(r.status, 503);
  assert.equal(r.headers.get('set-cookie'), null);
  assert.equal((await r.json()).ok, false);
});

test('cross-site Origin is refused', async () => {
  const h = setup();
  const r = await h.call('POST', '/api/get-sidekick', { json: h.signupBody(), headers: { origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
});

test('wrong content type and oversized bodies are refused', async () => {
  const h = setup();
  assert.equal((await h.call('POST', '/api/get-sidekick', { raw: 'x', headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await h.call('POST', '/api/get-sidekick', { raw: '{"a":"' + 'x'.repeat(20000) + '"}', headers: { 'content-type': 'application/json' } })).status, 413);
  assert.equal((await h.call('POST', '/api/get-sidekick', { raw: '{bad', headers: { 'content-type': 'application/json' } })).status, 400);
  assert.equal((await h.call('GET', '/api/get-sidekick')).status, 405);
});

test('no-JS form: errors come back as an accessible HTML page with the Handoff strings', async () => {
  const h = setup();
  const r = await h.call('POST', '/api/get-sidekick', { form: { name: '', email: 'nope', phoneModel: 'Pixel 8', 'cf-turnstile-response': 'x' }, headers: { origin: ORIGIN, accept: 'text/html' } });
  assert.equal(r.status, 400);
  assert.match(r.headers.get('content-type'), /text\/html/);
  const page = await r.text();
  for (const m of [MSG.name, MSG.email, MSG.privacy]) assert.ok(page.includes(m.replace(/'/g, '&#39;')), m);
  assert.ok(!page.includes(MSG.chip.replace(/'/g, '&#39;')), 'the chip is no longer asked (launch log Part 7)');
  assert.match(page, /role="alert"/);
  assert.match(page, /aria-invalid="true"/);
  assert.match(page, /aria-describedby="e-email"/);
  assert.match(page, /value="nope"/, 'answers are kept');
  assert.match(page, /action="\/api\/get-sidekick"/);
});

test('no-JS form: Turnstile cannot run without JavaScript, so it fails closed with a plain explanation', async () => {
  const h = setup();
  h.botCheck.mode = 'fail';
  const r = await h.call('POST', '/api/get-sidekick', { form: { name: 'Alex', email: 'alex@example.com', macChip: 'apple', phoneModel: 'Pixel 8', googleEmail: 'alex@gmail.com', privacyAccepted: 'on' }, headers: { origin: ORIGIN, accept: 'text/html' } });
  assert.equal(r.status, 403);
  const page = await r.text();
  assert.match(page, /needs JavaScript/);
  assert.equal(h.repo.debugCount('signups'), 0);
});

test('no-JS form: success is a 303 redirect to a fixed page with the session cookie', async () => {
  const h = setup();
  const r = await h.call('POST', '/api/get-sidekick', { form: { name: 'Alex', email: 'alex@example.com', macChip: 'unsure', phoneModel: 'Pixel 8', googleEmail: 'alex@gmail.com', privacyAccepted: 'on', 'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX', next: 'https://evil.example/' }, headers: { origin: ORIGIN, accept: 'text/html' } });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/check-email.html');
  assert.ok(cookieOf(r));
});

// "Android phone model" is the model name, not a phone number (owner, 2026-10-16). A number is digits with phone
// punctuation only, or 7+ digits with at most one letter; real model codes like SM-G991B or 2201117TG still pass.
const PHONE_NUMBERS = ['07700 900123', '+44 7700 900123', '(555) 123-4567', '555.123.4567', '8', '12345', '+91-98765-43210', '07700900123x', '+1 555 1234567 m'];
const MODEL_NAMES = ['Pixel 8', 'Galaxy S23', 'SM-G991B', '2201117TG', '21091116AG', 'Redmi Note 11', 'OnePlus 12', 'CPH2449', 'Moto G 5G (2023)', 'Nothing Phone (2)'];

test('phone model: phone numbers are refused with a plain message; model names (and model codes) pass', async () => {
  const { looksLikePhoneNumber } = await import('../server/validate.mjs');
  assert.equal(MSG.phoneNumber, "Enter the phone's model name, for example Pixel 8, not its number.");
  for (const n of PHONE_NUMBERS) assert.equal(looksLikePhoneNumber(n), true, n);
  for (const n of MODEL_NAMES) assert.equal(looksLikePhoneNumber(n), false, n);
  const h = setup();
  for (const n of PHONE_NUMBERS.slice(0, 3)) {
    const r = await h.signup({ phoneModel: n });
    assert.equal(r.status, 400, n);
    assert.deepEqual((await r.json()).fieldErrors, { phoneModel: MSG.phoneNumber });
  }
  assert.equal(h.repo.debugCount('signups'), 0, 'nothing written');
  assert.equal((await h.signup({ phoneModel: 'SM-G991B' })).status, 200);
  assert.equal((await h.repo.getSignupByEmail('alex@example.com')).phoneModel, 'SM-G991B');
});

test('phone model: the page checks the same rule with the same message, and the hint asks for the model name', async () => {
  const fs = await import('node:fs');
  const { looksLikePhoneNumber } = await import('../server/validate.mjs');
  const page = fs.readFileSync(new URL('../Get Sidekick.dc.html', import.meta.url), 'utf8');
  const m = page.match(/const phoneLike = (\(s\) => [^\n]*?);\n/);
  assert.ok(m, 'Get Sidekick.dc.html defines phoneLike');
  const phoneLike = new Function(`return ${m[1]}`)();
  for (const n of [...PHONE_NUMBERS, ...MODEL_NAMES, '', ' ']) assert.equal(phoneLike(n), looksLikePhoneNumber(n), n);
  assert.ok(page.includes(MSG.phoneNumber.replace(/'/g, "\\'")), 'page uses the server message');
  const HINT = 'The model name, like Pixel 8 or Galaxy S23 — not your phone number. Settings › About phone shows it.';
  // 2026-12-02: the phone model field left both forms with the Android tester box; the server rule stays.
  const { signupFormHtml } = await import('../server/pages.mjs');
  assert.ok(!page.includes(HINT) && !signupFormHtml().includes(HINT), 'no phone model field on either form');
  const r = await setup().call('POST', '/api/get-sidekick', { form: { name: 'Alex', email: 'alex@example.com', macChip: 'apple', phoneModel: '07700 900123', googleEmail: 'alex@gmail.com', privacyAccepted: 'on', 'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX' }, headers: { origin: ORIGIN, accept: 'text/html' } });
  assert.equal(r.status, 400);
  const html = await r.text();
  assert.ok(html.includes(MSG.phoneNumber.replace(/'/g, '&#39;')), 'no-JS error message');
});

// The owner sends the emails from his Mac (the signer), so the site says they can take up to a day (2026-10-16).
// What happens after confirming, in the same words on the page, the no-JS landing page and the confirm email.
// The email flow (no token on the page): what happens after confirming (launch log Part 7).
const NEXT = 'After you confirm, we email you your beta invitation, usually within a day.';

test('timing copy: check-your-email and the invitation flow say emails can take up to a day', async () => {
  const fs = await import('node:fs');
  const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const UP_TO_A_DAY = 'We send our emails ourselves, so they can take up to a day to arrive. Check your spam folder too.';
  for (const f of ['check-email.html', 'Download.dc.html']) {
    const t = read(f);
    assert.ok(t.includes(UP_TO_A_DAY), `${f}: up to a day`);
    assert.ok(t.includes('Nothing after a day?'), `${f}: Nothing after a day?`);
    assert.ok(t.includes(NEXT), `${f}: what happens next`);
    for (const old of ['a few minutes', 'Nothing after an hour']) assert.ok(!t.includes(old), `${f}: still says ${old}`);
  }
  assert.ok(read('Get Sidekick.dc.html').includes("Right now we can't finish your sign-up on this page, so we'll do it by email."), 'Get Sidekick says so when it falls back');
  for (const f of ['check-email.html', 'Download.dc.html', 'Get Sidekick.dc.html']) assert.ok(!/beta token/i.test(read(f)), `${f}: no token line (Mac 2.0.2)`);
  assert.ok(read('Support.dc.html').includes("{ a: 'Where do I get the Android app?', b: 'From Google Play: "), 'Support: the Android help row points to Google Play');
  for (const f of ['Download.dc.html', 'Support.dc.html', 'Get Sidekick.dc.html', 'check-email.html']) assert.ok(!/few hours/.test(read(f)), `${f}: few hours`);
  const { emails } = await import('../server/emails.mjs');
  const c = emails.confirm({ name: 'Alex', confirmUrl: 'https://x/c', updatesUrl: null, downloadUrl: 'https://x/download/mac' }).text;
  assert.ok(c.includes(NEXT), 'confirm email says what happens next');
});
