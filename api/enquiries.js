const redis = require('../lib/redis');
const h = require('../lib/http');

// POST /api/enquiries  — body matches the storefront's concierge form:
// { customer: { fullName, email, phone }, trip: { destination, checkIn, guests, budgetRange, notes }, website? }
module.exports = async (req, res) => {
  if (!h.methodGuard(req, res, ['POST'])) return;
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const c = body.customer || {};
  const t = body.trip || {};

  if (body.website) return h.send(res, 200, { ok: true }); // honeypot: bots fill hidden fields

  const fullName = h.clean(c.fullName, 80);
  const email = h.clean(c.email, 120);
  const phone = h.clean(c.phone, 30);
  const fields = {};
  if (fullName.length < 2) fields.fullName = 'Enter your full name.';
  if (!h.isEmail(email)) fields.email = 'Enter a valid email address.';
  if (!h.isPhone(phone)) fields.phone = 'Enter a valid phone number.';
  if (Object.keys(fields).length) return h.send(res, 400, { error: 'Please check your details.', fields });

  try {
    if (await h.rateLimited(req, 'enquiry', 5)) return h.send(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });

    const record = {
      id: h.newId('ENQ'),
      status: 'new',
      source: 'concierge_form',
      createdAt: new Date().toISOString(),
      customer: { fullName, email, phone },
      trip: {
        destination: h.clean(t.destination, 100) || 'Flexible',
        checkIn: h.isISODate(t.checkIn) ? t.checkIn : 'Flexible',
        guests: Math.min(20, Math.max(1, Math.round(Number(t.guests)) || 2)),
        budgetRange: h.clean(t.budgetRange, 30),
        notes: h.clean(t.notes, 800)
      }
    };
    await redis.putRecord('enquiries', record.id, record);
    await h.notify(`New enquiry ${record.id} — ${fullName}`, [
      `${fullName} · ${email} · ${phone}`,
      `Destination: ${record.trip.destination} · Check-in: ${record.trip.checkIn} · Guests: ${record.trip.guests} · Budget: ${record.trip.budgetRange}`,
      `Notes: ${record.trip.notes || '—'}`
    ]);
    h.send(res, 201, { ok: true, id: record.id });
  } catch (err) { h.fail(res, err, 'We could not save your enquiry. Please message us on WhatsApp.'); }
};
