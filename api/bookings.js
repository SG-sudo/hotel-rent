const redis = require('../lib/redis');
const h = require('../lib/http');
const C = require('../lib/catalog');

// POST /api/bookings
// { propertyId, checkIn, checkOut, guests, guestName, email, phone, notes?, website? }
module.exports = async (req, res) => {
  if (!h.methodGuard(req, res, ['POST'])) return;
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  if (b.website) return h.send(res, 200, { ok: true });

  let prop;
  try { prop = await C.findProperty(b.propertyId); } catch (err) { return h.fail(res, err, 'We could not check that stay. Please try again.'); }
  if (!prop || prop.hidden) return h.send(res, 404, { error: 'That stay is no longer listed.' });

  const guestName = h.clean(b.guestName, 80);
  const email = h.clean(b.email, 120);
  const phone = h.clean(b.phone, 30);
  const guests = Number(b.guests);
  const fields = {};
  if (guestName.length < 2) fields.guestName = 'Enter your full name.';
  if (!h.isEmail(email)) fields.email = 'Enter a valid email address.';
  if (!h.isPhone(phone)) fields.phone = 'Enter a valid phone number.';
  if (!Number.isInteger(guests) || guests < 1 || guests > prop.maxGuests) fields.guests = `This stay sleeps up to ${prop.maxGuests} guests.`;
  if (!h.isISODate(b.checkIn) || !h.isISODate(b.checkOut)) fields.dates = 'Choose check-in and check-out dates.';
  else {
    const nights = C.nightsBetween(b.checkIn, b.checkOut);
    // allow one day of slack so guests in any timezone can book "today"
    if (Date.parse(b.checkIn) < Date.parse(C.todayISO()) - C.DAY) fields.dates = 'Check-in can’t be in the past.';
    else if (nights < 1) fields.dates = 'Check-out must be after check-in.';
    else if (nights > 30) fields.dates = 'Stays are limited to 30 nights.';
  }
  if (Object.keys(fields).length) return h.send(res, 400, { error: 'Please check the highlighted details.', fields });

  try {
    if (await h.rateLimited(req, 'booking', 5)) return h.send(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });

    const id = h.newId('BKG');
    const nights = C.expandNights(b.checkIn, b.checkOut);
    if (!(await C.reserveNights(prop.id, nights, id))) {
      return h.send(res, 409, { error: 'Sorry, some of those nights were just booked. Please choose different dates.' });
    }

    const booking = {
      id, status: 'pending', createdAt: new Date().toISOString(),
      propertyId: prop.id, propertyTitle: prop.title,
      checkIn: b.checkIn, checkOut: b.checkOut, nights: nights.length, guests,
      guest: { name: guestName, email, phone },
      notes: h.clean(b.notes, 600),
      pricing: C.priceFor(prop, nights.length, await C.getFees()) // always computed on the server
    };
    try {
      await redis.putRecord('bookings', id, booking);
    } catch (err) {
      await C.releaseNights(prop.id, nights); // don't leave dates locked without a booking
      throw err;
    }
    await h.notify(`New booking request ${id} — ${prop.title}`, [
      `${guestName} · ${email} · ${phone}`,
      `${b.checkIn} → ${b.checkOut} (${nights.length} nights) · ${guests} guests · Total $${booking.pricing.total}`,
      `Notes: ${booking.notes || '—'}`
    ]);
    h.send(res, 201, { ok: true, id, pricing: booking.pricing });
  } catch (err) { h.fail(res, err, 'We could not save your request. Please try again or message us on WhatsApp.'); }
};
