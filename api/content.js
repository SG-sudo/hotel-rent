const { send, fail, methodGuard } = require('../lib/http');
const { getContent } = require('../lib/catalog');

// GET /api/content → { content: null | { site, categories, properties, legal, updatedAt } }
// Public. `null` means the admin has not saved anything yet, so the storefront keeps its built-in data.js content.
// Stays marked "hidden" in the admin are never exposed here.
module.exports = async (req, res) => {
  if (!methodGuard(req, res, ['GET'])) return;
  try {
    const c = await getContent();
    res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=30');
    res.status(200).json({ content: c ? { ...c, properties: (c.properties || []).filter((p) => !p.hidden) } : null });
  } catch (err) { fail(res, err, 'Could not load site content.'); }
};
