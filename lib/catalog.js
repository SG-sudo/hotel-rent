const redis = require('./redis');
const defaults = require('./properties.json'); // build-time snapshot of public/js/data.js (used until the admin saves content)

const DAY = 86400000;
const toISO = (ms) => new Date(ms).toISOString().slice(0, 10);
const startOfTodayUTC = () => { const n = new Date(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()); };

// ── Editable content (saved from /admin into Redis) ───────────────────────
let cache = { at: 0, value: undefined };
async function getContent() {
  if (cache.value !== undefined && Date.now() - cache.at < 5000) return cache.value;
  const value = await redis.getRecord('content', 'main');
  cache = { at: Date.now(), value };
  return value;
}
const invalidateContent = () => { cache = { at: 0, value: undefined }; };

// Properties come from the admin's saved content, or from the built-in defaults if nothing was saved yet.
async function getProperties() {
  const c = await getContent();
  return c && Array.isArray(c.properties) ? c.properties : defaults;
}
async function getFees() {
  const s = (await getContent())?.site || {};
  return { cleaningFeePct: s.cleaningFeePct ?? 18, serviceFeePct: s.serviceFeePct ?? 11 };
}

const findProperty = async (id) => (await getProperties()).find((p) => p.id === id);
const nightsBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const expandNights = (a, b) => { const out = []; for (let t = Date.parse(a); t < Date.parse(b); t += DAY) out.push(toISO(t)); return out; };

// Same formula as the storefront (calcFees in data.js).
function priceFor(prop, nights, fees = {}) {
  const subtotal = prop.pricePerNight * nights;
  const cleaningFee = Math.round(prop.pricePerNight * (fees.cleaningFeePct ?? 18) / 100);
  const serviceFee = Math.round(subtotal * (fees.serviceFeePct ?? 11) / 100);
  return { nights, nightly: prop.pricePerNight, subtotal, cleaningFee, serviceFee, total: subtotal + cleaningFee + serviceFee, currency: 'USD' };
}

// Nights the owner blocked: manual date ranges (inclusive) + the demo rolling offsets.
function seededNights(prop) {
  const base = startOfTodayUTC();
  const out = new Set((prop.bookedOffsets || []).map((o) => toISO(base + o * DAY)));
  for (const r of prop.blockedRanges || []) for (let t = Date.parse(r.from); t <= Date.parse(r.to); t += DAY) out.add(toISO(t));
  return [...out];
}

// All blocked nights for a property: owner blocks + live bookings stored in Redis.
async function blockedNights(propertyId) {
  const prop = await findProperty(propertyId);
  if (!prop) return [];
  const live = (await redis.cmd(['SMEMBERS', `sf:booked:${propertyId}`])) || [];
  return [...new Set([...seededNights(prop), ...live])].sort();
}

const nightKey = (propertyId, night) => `sf:night:${propertyId}:${night}`;

// Atomically reserves every night with SET NX so two guests can never book the same night.
// Returns true on success; on any conflict it releases what it took and returns false.
async function reserveNights(propertyId, nights, bookingId) {
  const prop = await findProperty(propertyId);
  if (!prop) return false;
  const seeded = new Set(seededNights(prop));
  if (nights.some((n) => seeded.has(n))) return false;
  const taken = [];
  for (const n of nights) {
    const ok = await redis.cmd(['SET', nightKey(propertyId, n), bookingId, 'NX']);
    if (ok === null) { await releaseNights(propertyId, taken); return false; }
    taken.push(n);
  }
  for (const n of nights) await redis.cmd(['SADD', `sf:booked:${propertyId}`, n]);
  return true;
}

async function releaseNights(propertyId, nights) {
  for (const n of nights) {
    await redis.cmd(['DEL', nightKey(propertyId, n)]);
    await redis.cmd(['SREM', `sf:booked:${propertyId}`, n]);
  }
}

module.exports = { properties: defaults, getProperties, getFees, getContent, invalidateContent, findProperty, nightsBetween, expandNights, priceFor, blockedNights, reserveNights, releaseNights, todayISO: () => toISO(startOfTodayUTC()), toISO, DAY };
