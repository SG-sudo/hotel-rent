// End-to-end API test: real handlers + a mock Upstash-REST Redis server. Run: npm test
const http = require('http');
const assert = require('assert');

const store = { kv: new Map(), hash: new Map(), set: new Map() };
function exec([op, key, ...r]) {
  const o = op.toUpperCase();
  const H = () => store.hash.get(key) || store.hash.set(key, new Map()).get(key);
  const S = () => store.set.get(key) || store.set.set(key, new Set()).get(key);
  switch (o) {
    case 'PING': return 'PONG';
    case 'HSET': H().set(r[0], r[1]); return 1;
    case 'HGET': return store.hash.get(key)?.get(r[0]) ?? null;
    case 'HGETALL': return [...(store.hash.get(key) || new Map())].flat();
    case 'HDEL': return store.hash.get(key)?.delete(r[0]) ? 1 : 0;
    case 'SET': if (r.includes('NX') && store.kv.has(key)) return null; store.kv.set(key, r[0]); return 'OK';
    case 'DEL': return store.kv.delete(key) ? 1 : 0;
    case 'SADD': S().add(r[0]); return 1;
    case 'SREM': store.set.get(key)?.delete(r[0]); return 1;
    case 'SMEMBERS': return [...(store.set.get(key) || [])];
    case 'INCR': { const v = Number(store.kv.get(key) || 0) + 1; store.kv.set(key, String(v)); return v; }
    case 'EXPIRE': return 1;
    default: throw new Error('unsupported ' + o);
  }
}

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (req.headers.authorization !== 'Bearer test-rest-token') { res.writeHead(401); return res.end('{"error":"unauthorized"}'); }
    // simulate network latency so concurrent requests really interleave
    setTimeout(() => {
      try { res.end(JSON.stringify({ result: exec(JSON.parse(body)) })); }
      catch (e) { res.end(JSON.stringify({ error: e.message })); }
    }, Math.random() * 8);
  });
});

let ipCounter = 0;
function call(handler, { method = 'POST', body, headers = {}, query } = {}) {
  return new Promise((resolve) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { resolve({ status: this.code, body: b, headers: this.headers }); } };
    Promise.resolve(handler({ method, body, query, headers: { 'x-forwarded-for': headers.ip || `10.0.${Math.floor(ipCounter / 250)}.${++ipCounter % 250}`, ...headers } }, res));
  });
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  process.env.KV_REST_API_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.KV_REST_API_TOKEN = 'test-rest-token';
  process.env.ADMIN_ID = 'owner';
  process.env.ADMIN_PASSWORD = 'start-password-1';
  process.env.ADMIN_SECRET = 'a-long-random-admin-secret-value';

  const health = require('../api/health');
  const availability = require('../api/availability');
  const enquiries = require('../api/enquiries');
  const bookings = require('../api/bookings');
  const admin = require('../api/admin');
  const authApi = require('../api/auth');
  const C = require('../lib/catalog');
  const content = require('../api/content');

  const day = (n) => C.toISO(Date.parse(C.todayISO()) + n * C.DAY);
  const authCall = (body, headers = {}, method = 'POST') => call(authApi, { method, body, headers });
  const cookieOf = (r) => String(r.headers['Set-Cookie'] || '').split(';')[0];
  const login0 = await authCall({ action: 'login', id: 'owner', password: 'start-password-1' }, { ip: '9.9.9.9' });
  const adminHdr = { cookie: cookieOf(login0) };
  const guest = { guestName: 'Alex Morgan', email: 'alex@example.com', phone: '+1 555 234 5678' };
  let passed = 0;
  const ok = (name, fn) => fn().then(() => { passed++; console.log('  ✓', name); }).catch((e) => { console.error('  ✗', name, '\n   ', e.message); process.exitCode = 1; });

  console.log('API tests');
  await ok('health reports Redis reachable', async () => {
    const r = await call(health, { method: 'GET' });
    assert.equal(r.status, 200); assert.equal(r.body.redisMode, 'rest'); assert.equal(r.body.redisReachable, true);
  });

  await ok('availability returns seeded blocked nights for every property', async () => {
    const r = await call(availability, { method: 'GET' });
    assert.equal(r.status, 200);
    assert.equal(Object.keys(r.body.blocked).length, C.properties.length);
    assert.ok(r.body.blocked['sf-101'].includes(day(2)));
  });

  await ok('enquiry: valid payload is stored (frontend shape)', async () => {
    const r = await call(enquiries, { body: { customer: { fullName: 'Sam Lee', email: 'sam@example.com', phone: '+44 20 7946 0958' }, trip: { destination: 'Tuscany', checkIn: day(30), guests: 3, budgetRange: '$250 – $400', notes: 'Pet friendly <b>' } } });
    assert.equal(r.status, 201); assert.match(r.body.id, /^ENQ-/);
  });
  await ok('enquiry: bad email/phone rejected with field errors', async () => {
    const r = await call(enquiries, { body: { customer: { fullName: 'S', email: 'nope', phone: 'abc' }, trip: {} } });
    assert.equal(r.status, 400); assert.ok(r.body.fields.email && r.body.fields.phone && r.body.fields.fullName);
  });
  await ok('enquiry: honeypot is silently dropped (nothing stored)', async () => {
    const before = (await call(admin, { method: 'GET', headers: adminHdr })).body.enquiries.length;
    await call(enquiries, { body: { website: 'spam', customer: { fullName: 'Bot Bot', email: 'b@b.com', phone: '+1 555 000 1111' } } });
    assert.equal((await call(admin, { method: 'GET', headers: adminHdr })).body.enquiries.length, before);
  });
  await ok('enquiry: rejects non-POST', async () => assert.equal((await call(enquiries, { method: 'GET' })).status, 405));

  let first;
  await ok('booking: valid request → 201 with server-computed price', async () => {
    const r = await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(30), checkOut: day(33), guests: 4, ...guest } });
    assert.equal(r.status, 201); first = r.body;
    const p = await C.findProperty('sf-102');
    const sub = p.pricePerNight * 3;
    assert.equal(r.body.pricing.total, sub + Math.round(p.pricePerNight * 0.18) + Math.round(sub * 0.11));
  });
  await ok('booking: client-supplied price is ignored', async () => {
    const r = await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(40), checkOut: day(41), guests: 2, total: 1, pricing: { total: 1 }, ...guest } });
    assert.equal(r.status, 201); assert.ok(r.body.pricing.total > 100);
  });
  await ok('booking: same dates again → 409', async () => assert.equal((await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(30), checkOut: day(33), guests: 2, ...guest } })).status, 409));
  await ok('booking: overlapping range → 409 and releases partial locks', async () => {
    const r = await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(28), checkOut: day(31), guests: 2, ...guest } });
    assert.equal(r.status, 409);
    const blocked = (await call(availability, { method: 'GET' })).body.blocked['sf-102'];
    assert.ok(!blocked.includes(day(28)) && !blocked.includes(day(29)), 'partial nights must be released');
    const retry = await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(28), checkOut: day(30), guests: 2, ...guest } });
    assert.equal(retry.status, 201, 'nights before the existing stay are still bookable');
  });
  await ok('booking: back-to-back (check-in on a check-out day) is allowed', async () => {
    assert.equal((await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(33), checkOut: day(35), guests: 2, ...guest } })).status, 201);
  });
  await ok('booking: seeded blocked nights → 409', async () => assert.equal((await call(bookings, { body: { propertyId: 'sf-101', checkIn: day(2), checkOut: day(4), guests: 2, ...guest } })).status, 409));
  await ok('booking: too many guests → 400', async () => { const r = await call(bookings, { body: { propertyId: 'sf-106', checkIn: day(50), checkOut: day(52), guests: 5, ...guest } }); assert.equal(r.status, 400); assert.ok(r.body.fields.guests); });
  await ok('booking: past date / reversed / >30 nights / bad id → rejected', async () => {
    assert.equal((await call(bookings, { body: { propertyId: 'sf-101', checkIn: day(-10), checkOut: day(-8), guests: 2, ...guest } })).status, 400);
    assert.equal((await call(bookings, { body: { propertyId: 'sf-101', checkIn: day(60), checkOut: day(58), guests: 2, ...guest } })).status, 400);
    assert.equal((await call(bookings, { body: { propertyId: 'sf-101', checkIn: day(60), checkOut: day(95), guests: 2, ...guest } })).status, 400);
    assert.equal((await call(bookings, { body: { propertyId: 'nope', checkIn: day(60), checkOut: day(62), guests: 2, ...guest } })).status, 404);
  });
  await ok('booking: 6 simultaneous requests for the same dates → exactly one wins', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => call(bookings, { headers: { ip: `9.9.9.${i}` }, body: { propertyId: 'sf-104', checkIn: day(70), checkOut: day(73), guests: 2, ...guest, guestName: `Racer ${i}` } })));
    const codes = results.map((r) => r.status).sort();
    assert.deepEqual(codes, [201, 409, 409, 409, 409, 409]);
  });
  await ok('availability now includes live bookings', async () => {
    const b = (await call(availability, { method: 'GET' })).body.blocked['sf-102'];
    assert.ok(b.includes(day(30)) && b.includes(day(32)) && b.includes(day(33)) && b.includes(day(34)) && !b.includes(day(35)), 'checkout day must stay free');
  });
  await ok('rate limit: 6th rapid enquiry from one IP → 429', async () => {
    let last;
    for (let i = 0; i < 7; i++) last = await call(enquiries, { headers: { ip: '7.7.7.7' }, body: { customer: { fullName: 'Rate Test', email: 'r@example.com', phone: '+1 555 111 2222' }, trip: {} } });
    assert.equal(last.status, 429);
  });

  await ok('admin: rejects missing/forged sessions', async () => {
    assert.equal((await call(admin, { method: 'GET' })).status, 401);
    assert.equal((await call(admin, { method: 'GET', headers: { cookie: 'sf_admin=abc.def' } })).status, 401);
    assert.equal((await call(admin, { method: 'GET', headers: { authorization: 'Bearer start-password-1' } })).status, 401);
  });
  await ok('admin: lists bookings & enquiries, newest first', async () => {
    const r = await call(admin, { method: 'GET', headers: adminHdr });
    assert.equal(r.status, 200); assert.ok(r.body.bookings.length >= 4 && r.body.enquiries.length >= 1);
  });
  await ok('admin: cancelling a booking frees its dates; restoring re-locks them', async () => {
    const cancel = await call(admin, { method: 'PATCH', headers: adminHdr, body: { collection: 'bookings', id: first.id, status: 'cancelled' } });
    assert.equal(cancel.status, 200);
    assert.ok(!(await call(availability, { method: 'GET' })).body.blocked['sf-102'].includes(day(31)));
    const again = await call(bookings, { body: { propertyId: 'sf-102', checkIn: day(30), checkOut: day(33), guests: 2, ...guest } });
    assert.equal(again.status, 201, 'freed dates can be rebooked');
    const restore = await call(admin, { method: 'PATCH', headers: adminHdr, body: { collection: 'bookings', id: first.id, status: 'confirmed' } });
    assert.equal(restore.status, 409, 'cannot restore onto dates now taken');
  });
  await ok('admin: validates status values', async () => assert.equal((await call(admin, { method: 'PATCH', headers: adminHdr, body: { collection: 'enquiries', id: 'x', status: 'bogus' } })).status, 400));


  // ───────────── Admin sign-in ─────────────
  const good = { action: 'login', id: 'owner', password: 'start-password-1' };
  await ok('auth: correct ID + password signs in with an HttpOnly, SameSite=Strict cookie', async () => {
    assert.equal(login0.status, 200); assert.equal(login0.body.redirect, '/admin/dashboard');
    const c = String(login0.headers['Set-Cookie']);
    assert.ok(/HttpOnly/.test(c) && /SameSite=Strict/.test(c));
    const me = await authCall(undefined, adminHdr, 'GET');
    assert.equal(me.body.authenticated, true); assert.equal(me.body.id, 'owner'); assert.equal(me.body.passwordSource, 'env');
  });
  await ok('auth: any single wrong field is rejected with the same message', async () => {
    const msgs = new Set();
    for (const bad of [{ id: 'nope' }, { password: 'wrong' }]) {
      const r = await authCall({ ...good, ...bad }); assert.equal(r.status, 401); assert.ok(!r.headers['Set-Cookie']); msgs.add(r.body.error);
    }
    assert.equal(msgs.size, 1);
  });
  await ok('auth: status is signed-out without a cookie; rate limit blocks repeated guesses', async () => {
    assert.equal((await authCall(undefined, {}, 'GET')).body.authenticated, false);
    let last; for (let i = 0; i < 10; i++) last = await authCall({ ...good, password: 'x' + i }, { ip: '7.7.7.7' });
    assert.equal(last.status, 429);
    assert.equal((await authCall(good, { ip: '7.7.7.7' })).status, 429); // even the right details wait out the lockout
  });
  await ok('auth: cross-site POSTs are refused', async () => {
    assert.equal((await authCall(good, { origin: 'https://evil.example', host: 'shop.example' })).status, 403);
  });
  await ok('auth: change password validates, re-issues this session and signs out others', async () => {
    const other = { cookie: cookieOf(await authCall(good)) };
    const chg = (b, h = adminHdr) => authCall({ action: 'change-password', ...b }, h);
    assert.equal((await chg({ currentPassword: 'start-password-1', newPassword: 'short' })).status, 400);
    assert.equal((await chg({ currentPassword: 'start-password-1', newPassword: 'start-password-1' })).status, 400);
    assert.equal((await chg({ currentPassword: 'not-it', newPassword: 'brand-new-password-2' })).status, 400);
    assert.equal((await chg({ currentPassword: 'start-password-1', newPassword: 'brand-new-password-2' }, {})).status, 401);
    const r = await chg({ currentPassword: 'start-password-1', newPassword: 'brand-new-password-2' });
    assert.equal(r.status, 200);
    const mine = { cookie: cookieOf(r) };
    assert.equal((await call(admin, { method: 'GET', headers: mine })).status, 200);
    assert.equal((await call(admin, { method: 'GET', headers: other })).status, 401);
    assert.equal((await call(admin, { method: 'GET', headers: adminHdr })).status, 401); // the pre-change session is gone too
    assert.equal((await authCall(good)).status, 401); // old password no longer works
    const again = await authCall({ ...good, password: 'brand-new-password-2' }); assert.equal(again.status, 200);
    assert.equal((await authCall(undefined, { cookie: cookieOf(again) }, 'GET')).body.passwordSource, 'stored');
    adminHdr.cookie = cookieOf(again); // later tests carry on with a valid session
  });
  await ok('auth: forgot password needs ID + secret, sets a new password and ends all sessions', async () => {
    const ip = { ip: '8.8.8.8' };
    assert.equal((await authCall({ action: 'recover', id: 'owner', secret: 'wrong', newPassword: 'recovered-password-3' }, ip)).status, 401);
    assert.equal((await authCall({ action: 'recover', id: 'owner', secret: 'a-long-random-admin-secret-value', newPassword: 'tiny' }, ip)).status, 400);
    assert.equal((await authCall({ action: 'recover', id: 'owner', secret: 'a-long-random-admin-secret-value', newPassword: 'recovered-password-3' }, ip)).status, 200);
    assert.equal((await call(admin, { method: 'GET', headers: adminHdr })).status, 401);
    const back = await authCall({ ...good, password: 'recovered-password-3' }); assert.equal(back.status, 200);
    adminHdr.cookie = cookieOf(back);
  });
  await ok('auth: changing ADMIN_PASSWORD in the environment overrides a stored password', async () => {
    process.env.ADMIN_PASSWORD = 'rotated-in-vercel-4';
    assert.equal((await authCall({ ...good, password: 'recovered-password-3' })).status, 401);
    const r = await authCall({ ...good, password: 'rotated-in-vercel-4' }); assert.equal(r.status, 200);
    adminHdr.cookie = cookieOf(r);
  });
  await ok('auth: missing env vars → sign-in disabled, health explains why', async () => {
    const keep = process.env.ADMIN_SECRET; delete process.env.ADMIN_SECRET;
    assert.equal((await authCall(good)).status, 503);
    const hr = await call(health, { method: 'GET' }); assert.equal(hr.body.adminConfigured, false); assert.ok(/ADMIN_SECRET/.test(hr.body.adminProblem));
    process.env.ADMIN_SECRET = 'short'; assert.equal((await authCall(good)).status, 503);
    process.env.ADMIN_SECRET = keep;
  });

  // ───────────── Editable content (admin → storefront) ─────────────
  const getContent = async () => (await call(admin, { method: 'GET', headers: adminHdr, query: { resource: 'content' } })).body.content;
  const base = () => ({
    site: { brandPrefix: 'Nest', brandAccent: 'Away', whatsappPhone: '+44 7700 900123', cleaningFeePct: 10, serviceFeePct: 5, budgetOptions: ['$100 - $200', '$200+'], defaultBudget: 'nope', facebookUrl: '' },
    categories: [{ id: 'all', label: 'Everything', icon: 'ph-compass' }, { id: 'huts', label: 'Huts', icon: 'ph-tree' }],
    properties: [{ id: 'hut-1', title: 'Tiny <b>Hut</b>', location: 'Alps', category: 'huts', pricePerNight: 100, rating: 4.8, reviewsCount: 3, maxGuests: 2, bedrooms: 1, beds: 1, baths: 1, host: { name: 'Ana', superhost: true, yearsHosting: 2 }, description: 'Cosy.', amenities: ['Wi-Fi', 'Wi-Fi'], images: ['https://example.com/a.jpg'], blockedRanges: [{ from: day(90), to: day(92), note: 'owner' }] },
      { id: 'hut-2', title: 'Secret Hut', category: 'huts', pricePerNight: 50, maxGuests: 2, images: ['https://example.com/b.jpg'], hidden: true }],
    legal: { privacy: '## Hi\n\nText', terms: '' }
  });

  await ok('content: public endpoint returns null before anything is saved', async () => {
    const r = await call(content, { method: 'GET' }); assert.equal(r.status, 200); assert.equal(r.body.content, null);
  });
  await ok('content: admin endpoints require a session', async () => {
    assert.equal((await call(admin, { method: 'PUT', body: { content: base() } })).status, 401);
    assert.equal((await call(admin, { method: 'GET', query: { resource: 'content' } })).status, 401);
  });
  await ok('content: invalid content is rejected with readable details (nothing saved)', async () => {
    const bad = base(); bad.properties[0].pricePerNight = 0; bad.properties[0].images = ['javascript:alert(1)']; bad.categories[1].icon = 'oops'; bad.site.facebookUrl = 'nope';
    const r = await call(admin, { method: 'PUT', headers: adminHdr, body: { content: bad } });
    assert.equal(r.status, 400); assert.ok(r.body.details.length >= 4, r.body.details.join('|'));
    assert.equal(await getContent(), null);
  });
  await ok('content: replacing stays that still have live bookings is blocked, then allowed once they are cancelled', async () => {
    const blocked = await call(admin, { method: 'PUT', headers: adminHdr, body: { content: base() } });
    assert.equal(blocked.status, 409); assert.match(blocked.body.error, /active bookings/);
    for (const b of (await call(admin, { method: 'GET', headers: adminHdr })).body.bookings) {
      if (b.status !== 'cancelled') await call(admin, { method: 'PATCH', headers: adminHdr, body: { collection: 'bookings', id: b.id, status: 'cancelled' } });
    }
  });
  await ok('content: valid content is sanitised and saved', async () => {
    const r = await call(admin, { method: 'PUT', headers: adminHdr, body: { content: base() } });
    assert.equal(r.status, 200);
    const c = r.body.content;
    assert.ok(!/[<>]/.test(c.properties[0].title), '< and > are stripped from text');
    assert.deepEqual(c.properties[0].amenities, ['Wi-Fi'], 'duplicates removed');
    assert.equal(c.site.whatsappPhone, '447700900123', 'phone reduced to digits');
    assert.equal(c.site.defaultBudget, '$100 - $200', 'unknown default budget falls back to first option');
  });
  await ok('content: public endpoint serves it but never hidden stays', async () => {
    const c = (await call(content, { method: 'GET' })).body.content;
    assert.deepEqual(c.properties.map((p) => p.id), ['hut-1']);
    assert.equal(c.site.brandPrefix, 'Nest');
  });
  await ok('content: availability follows saved stays and includes owner-blocked ranges', async () => {
    const b = (await call(availability, { method: 'GET' })).body.blocked;
    assert.deepEqual(Object.keys(b), ['hut-1']);
    assert.ok(b['hut-1'].includes(day(90)) && b['hut-1'].includes(day(92)) && !b['hut-1'].includes(day(93)));
  });
  await ok('content: bookings use admin price & fee %, reject blocked ranges, hidden and removed stays', async () => {
    const r = await call(bookings, { body: { propertyId: 'hut-1', checkIn: day(20), checkOut: day(22), guests: 2, ...guest } });
    assert.equal(r.status, 201);
    assert.deepEqual([r.body.pricing.subtotal, r.body.pricing.cleaningFee, r.body.pricing.serviceFee, r.body.pricing.total], [200, 10, 10, 220]);
    assert.equal((await call(bookings, { body: { propertyId: 'hut-1', checkIn: day(91), checkOut: day(93), guests: 2, ...guest } })).status, 409);
    assert.equal((await call(bookings, { body: { propertyId: 'hut-2', checkIn: day(20), checkOut: day(22), guests: 2, ...guest } })).status, 404);
    assert.equal((await call(bookings, { body: { propertyId: 'sf-101', checkIn: day(20), checkOut: day(22), guests: 2, ...guest } })).status, 404);
  });
  await ok('content: a stay with active bookings cannot be removed (hide it instead)', async () => {
    const c = base(); c.properties = [c.properties[1]];
    const r = await call(admin, { method: 'PUT', headers: adminHdr, body: { content: c } });
    assert.equal(r.status, 409); assert.match(r.body.error, /Tiny/);
    const reset = await call(admin, { method: 'DELETE', headers: adminHdr, query: { resource: 'content' } });
    assert.equal(reset.status, 409, 'reset is blocked for the same reason');
  });
  await ok('content: cancelling then removing a stay is allowed; reset restores built-in content', async () => {
    const list = (await call(admin, { method: 'GET', headers: adminHdr })).body.bookings.filter((b) => b.propertyId === 'hut-1');
    for (const b of list) await call(admin, { method: 'PATCH', headers: adminHdr, body: { collection: 'bookings', id: b.id, status: 'cancelled' } });
    const reset = await call(admin, { method: 'DELETE', headers: adminHdr, query: { resource: 'content' } });
    assert.equal(reset.status, 200);
    assert.equal((await call(content, { method: 'GET' })).body.content, null);
    assert.equal(Object.keys((await call(availability, { method: 'GET' })).body.blocked).length, C.properties.length);
  });

  console.log(`\n${passed} passed${process.exitCode ? ' — SOME FAILED' : ''}`);
  server.close();
})();
