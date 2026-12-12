const redis = require('../lib/redis');
const h = require('../lib/http');
const C = require('../lib/catalog');
const { sanitizeContent } = require('../lib/content');
const auth = require('../lib/auth');

const STATUSES = { enquiries: ['new', 'contacted', 'booked', 'archived'], bookings: ['pending', 'confirmed', 'cancelled'] };

// GET    /api/admin                              → { enquiries, bookings }
// PATCH  /api/admin { collection, id, status }   → update status (cancelling a booking frees its dates)
// GET    /api/admin?resource=content             → { content }  the saved site content (null = built-in defaults)
// PUT    /api/admin { content }                  → validate + publish site content (stays, categories, texts, legal)
// DELETE /api/admin?resource=content             → reset the site to the built-in defaults
// Requires a signed-in admin session (HttpOnly cookie set by /api/auth).

// Stays that still have live bookings can't be removed from the site (hide them instead).
async function stillBooked(keepIds) {
  const [current, bookings] = await Promise.all([C.getProperties(), redis.allRecords('bookings')]);
  const removed = new Set(current.filter((p) => !keepIds.has(p.id)).map((p) => p.id));
  if (!removed.size) return [];
  return [...new Set(bookings.filter((b) => b.status !== 'cancelled' && removed.has(b.propertyId)).map((b) => b.propertyTitle))];
}
module.exports = async (req, res) => {
  if (!h.methodGuard(req, res, ['GET', 'PATCH', 'PUT', 'DELETE'])) return;
  try { if (!(await auth.requireAdmin(req, res))) return; }
  catch (err) { return h.fail(res, err, 'Admin request failed.'); }

  const resource = (req.query || {}).resource;
  try {
    if (resource === 'content' || req.method === 'PUT') {
      if (req.method === 'GET') return h.send(res, 200, { content: await C.getContent() });
      if (req.method === 'DELETE') {
        const blocked = await stillBooked(new Set(C.properties.map((p) => p.id)));
        if (blocked.length) return h.send(res, 409, { error: `Can’t reset: ${blocked.join(', ')} still ha${blocked.length > 1 ? 've' : 's'} active bookings. Cancel them first.` });
        await redis.deleteRecord('content', 'main');
        C.invalidateContent();
        return h.send(res, 200, { ok: true });
      }
      if (req.method === 'PUT') {
        const { content, errors } = sanitizeContent((req.body || {}).content);
        if (errors.length) return h.send(res, 400, { error: 'Please fix the highlighted problems.', details: errors });
        const blocked = await stillBooked(new Set(content.properties.map((p) => p.id)));
        if (blocked.length) return h.send(res, 409, { error: `Can’t remove ${blocked.join(', ')}: active bookings exist. Hide the stay instead, or cancel its bookings first.` });
        await redis.putRecord('content', 'main', content);
        C.invalidateContent();
        return h.send(res, 200, { ok: true, content });
      }
      return h.send(res, 405, { error: 'Method not allowed.' });
    }

    if (req.method === 'GET') {
      const newest = (a, b) => b.createdAt.localeCompare(a.createdAt);
      const [enquiries, bookings] = await Promise.all([redis.allRecords('enquiries'), redis.allRecords('bookings')]);
      return h.send(res, 200, { enquiries: enquiries.sort(newest), bookings: bookings.sort(newest) });
    }

    if (req.method !== 'PATCH') return h.send(res, 405, { error: 'Method not allowed.' });
    const { collection, id, status } = req.body || {};
    if (!STATUSES[collection]?.includes(status)) return h.send(res, 400, { error: 'Invalid collection or status.' });
    const record = await redis.getRecord(collection, String(id));
    if (!record) return h.send(res, 404, { error: 'Record not found.' });

    if (collection === 'bookings' && status === 'cancelled' && record.status !== 'cancelled') {
      await C.releaseNights(record.propertyId, C.expandNights(record.checkIn, record.checkOut));
    }
    if (collection === 'bookings' && record.status === 'cancelled' && status !== 'cancelled') {
      const ok = await C.reserveNights(record.propertyId, C.expandNights(record.checkIn, record.checkOut), record.id);
      if (!ok) return h.send(res, 409, { error: 'Those dates have since been booked by someone else, so this booking can’t be restored.' });
    }
    record.status = status;
    record.updatedAt = new Date().toISOString();
    await redis.putRecord(collection, record.id, record);
    h.send(res, 200, { ok: true, record });
  } catch (err) { h.fail(res, err, 'Admin request failed.'); }
};
