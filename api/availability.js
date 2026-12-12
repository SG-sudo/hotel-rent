const { send, fail, methodGuard } = require('../lib/http');
const { getProperties, blockedNights } = require('../lib/catalog');

// GET /api/availability → { blocked: { "sf-101": ["2026-12-14", ...], ... } }
module.exports = async (req, res) => {
  if (!methodGuard(req, res, ['GET'])) return;
  try {
    const properties = (await getProperties()).filter((p) => !p.hidden);
    const entries = await Promise.all(properties.map(async (p) => [p.id, await blockedNights(p.id)]));
    res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=20');
    res.status(200).json({ blocked: Object.fromEntries(entries) });
  } catch (err) { fail(res, err, 'Could not load availability.'); }
};
