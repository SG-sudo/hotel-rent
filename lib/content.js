// Validates and sanitises the editable site content that the admin panel saves.
// Everything stored in Redis (key sf:content → field "main") passes through sanitizeContent().
const { clean, isISODate } = require('./http');

const multiline = (v, max) => String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, ' ').trim().slice(0, max);
const num = (v, min, max, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };
const int = (v, min, max, fallback) => Math.round(num(v, min, max, fallback));
const isUrl = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(u) && u.length <= 800;
const isImage = (u) => isUrl(u) || /^\/(?!\/)[^\s"'<>]+$/.test(u);
const list = (v, maxItems, maxLen) => [...new Set((Array.isArray(v) ? v : []).map((x) => clean(x, maxLen)).filter(Boolean))].slice(0, maxItems);

const SITE_TEXT = {
  brandPrefix: 20, brandAccent: 20, pageTitle: 120, metaDescription: 200,
  searchPlaceholder: 80, enquireButtonLabel: 30, totalToggleLabel: 60,
  emptyTitle: 80, emptyText: 240, bookingNote: 160,
  footerText: 160, footerEnquiryLabel: 40, whatsappGreeting: 200,
  enquiryBadge: 40, enquiryTitle: 80, enquirySubtitle: 240, enquirySubmitLabel: 40, defaultBudget: 30
};
const SITE_URLS = ['facebookUrl', 'instagramUrl', 'youtubeUrl'];

function sanitizeSite(s, errors) {
  s = s && typeof s === 'object' ? s : {};
  const out = {};
  for (const [k, max] of Object.entries(SITE_TEXT)) if (k in s) out[k] = clean(s[k], max);
  for (const k of SITE_URLS) {
    if (!(k in s)) continue;
    const u = clean(s[k], 300);
    if (u && !isUrl(u)) errors.push(`Site: ${k} must be a full http(s) link or empty.`);
    else out[k] = u;
  }
  if ('whatsappPhone' in s) {
    const digits = String(s.whatsappPhone ?? '').replace(/\D/g, '');
    if (digits && (digits.length < 7 || digits.length > 15)) errors.push('Site: WhatsApp number must be 7–15 digits including country code.');
    else out.whatsappPhone = digits;
  }
  if ('cleaningFeePct' in s) out.cleaningFeePct = num(s.cleaningFeePct, 0, 100, 18);
  if ('serviceFeePct' in s) out.serviceFeePct = num(s.serviceFeePct, 0, 100, 11);
  if ('enquiryPopupDelaySec' in s) out.enquiryPopupDelaySec = int(s.enquiryPopupDelaySec, 0, 600, 5);
  if ('priceMin' in s) out.priceMin = int(s.priceMin, 0, 100000, 150);
  if ('priceMax' in s) out.priceMax = int(s.priceMax, 1, 100000, 600);
  if (out.priceMin !== undefined && out.priceMax !== undefined && out.priceMin >= out.priceMax) errors.push('Site: slider minimum must be lower than the maximum.');
  if ('budgetOptions' in s) {
    out.budgetOptions = list(s.budgetOptions, 8, 30);
    if (!out.budgetOptions.length) errors.push('Site: add at least one budget option.');
    if (out.defaultBudget && !out.budgetOptions.includes(out.defaultBudget)) out.defaultBudget = out.budgetOptions[0];
  }
  if ('filterAmenities' in s) out.filterAmenities = list(s.filterAmenities, 12, 40);
  return out;
}

function sanitizeCategories(input, errors) {
  if (!Array.isArray(input)) { errors.push('Categories must be a list.'); return []; }
  const seen = new Set();
  const out = [];
  input.slice(0, 20).forEach((c, i) => {
    const id = clean(c?.id, 30).toLowerCase();
    const label = clean(c?.label, 40);
    const icon = clean(c?.icon, 40);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return errors.push(`Category ${i + 1}: id may only use a–z, 0–9 and dashes.`);
    if (seen.has(id)) return errors.push(`Category id "${id}" is used twice.`);
    if (!label) return errors.push(`Category "${id}" needs a label.`);
    if (!/^ph-[a-z0-9-]+$/.test(icon)) return errors.push(`Category "${label}": icon must look like ph-compass (see phosphoricons.com).`);
    seen.add(id);
    out.push({ id, label, icon });
  });
  if (!seen.has('all')) errors.push('The "all" category is required.');
  else out.sort((a, b) => (b.id === 'all') - (a.id === 'all'));
  return out;
}

function sanitizeProperties(input, categoryIds, errors) {
  if (!Array.isArray(input)) { errors.push('Stays must be a list.'); return []; }
  if (input.length > 100) errors.push('Maximum 100 stays.');
  const seen = new Set();
  const out = [];
  input.slice(0, 100).forEach((p, i) => {
    const label = `Stay ${i + 1}${p?.title ? ` (${clean(p.title, 40)})` : ''}`;
    const bad = (m) => errors.push(`${label}: ${m}`);
    const id = clean(p?.id, 40).toLowerCase();
    const title = clean(p?.title, 120);
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(id)) return bad('id is invalid.');
    if (seen.has(id)) return bad(`id "${id}" is used twice.`);
    if (!title) return bad('title is required.');
    const category = clean(p.category, 30);
    if (!categoryIds.has(category) || category === 'all') bad('choose one of your categories.');
    const price = Number(p.pricePerNight);
    if (!Number.isFinite(price) || price < 1 || price > 100000) bad('nightly price must be between 1 and 100000.');
    const images = (Array.isArray(p.images) ? p.images : []).map((u) => clean(u, 800)).filter(Boolean).slice(0, 8);
    if (!images.length) bad('add at least one image.');
    images.forEach((u) => { if (!isImage(u)) bad(`image link "${u.slice(0, 40)}" must start with https://`); });

    const ranges = [];
    for (const r of (Array.isArray(p.blockedRanges) ? p.blockedRanges : []).slice(0, 50)) {
      if (!isISODate(r?.from) || !isISODate(r?.to) || r.from > r.to) { bad('a blocked date range is invalid.'); continue; }
      if ((Date.parse(r.to) - Date.parse(r.from)) / 86400000 > 730) { bad('a blocked date range is longer than 2 years.'); continue; }
      ranges.push({ from: r.from, to: r.to, note: clean(r.note, 60) });
    }
    seen.add(id);
    out.push({
      id, title,
      location: clean(p.location, 120),
      category,
      pricePerNight: Math.round(price) || 0,
      rating: num(p.rating, 0, 5, 5),
      reviewsCount: int(p.reviewsCount, 0, 1000000, 0),
      guestFavorite: Boolean(p.guestFavorite),
      hidden: Boolean(p.hidden),
      maxGuests: int(p.maxGuests, 1, 30, 2),
      bedrooms: int(p.bedrooms, 0, 20, 1),
      beds: int(p.beds, 0, 30, 1),
      baths: Math.round(num(p.baths, 0, 20, 1) * 2) / 2,
      host: { name: clean(p.host?.name, 60), superhost: Boolean(p.host?.superhost), yearsHosting: int(p.host?.yearsHosting, 0, 80, 1) },
      description: multiline(p.description, 1500),
      amenities: list(p.amenities, 30, 40),
      images,
      bookedOffsets: (Array.isArray(p.bookedOffsets) ? p.bookedOffsets : []).map(Number).filter((n) => Number.isInteger(n) && n >= -365 && n <= 730).slice(0, 60),
      blockedRanges: ranges
    });
  });
  return out;
}

// → { content, errors }.  `content` is only safe to store when errors is empty.
function sanitizeContent(input) {
  const errors = [];
  const src = input && typeof input === 'object' ? input : {};
  const categories = sanitizeCategories(src.categories, errors);
  const content = {
    site: sanitizeSite(src.site, errors),
    categories,
    properties: sanitizeProperties(src.properties, new Set(categories.map((c) => c.id)), errors),
    legal: { privacy: multiline(src.legal?.privacy, 20000), terms: multiline(src.legal?.terms, 20000) },
    updatedAt: new Date().toISOString()
  };
  return { content, errors };
}

module.exports = { sanitizeContent };
