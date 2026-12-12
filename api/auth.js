const h = require('../lib/http');
const auth = require('../lib/auth');

// GET  /api/auth                                          → { authenticated, configured, id?, passwordSource?, passwordChangedAt? }
// POST /api/auth { action:'login', id, password }         → signs in (sets an HttpOnly session cookie)
// POST /api/auth { action:'logout' }                      → signs out
// POST /api/auth { action:'change-password', currentPassword, newPassword }   (signed in)
// POST /api/auth { action:'recover', id, secret, newPassword }                → "Forgot password": ID + secret set a new password

const BAD_LOGIN = 'Those details don’t match. Check the admin ID and password.';
const BAD_RECOVERY = 'The admin ID or admin secret is incorrect.';
const text = (v, max = 256) => String(v ?? '').slice(0, max);
const retryMsg = (what, mins) => `Too many ${what}. Please wait ${mins} minutes and try again.`;

async function status(req, res) {
  const cfg = auth.config();
  if (!cfg.ok) return h.send(res, 200, { authenticated: false, configured: false });
  const s = await auth.currentSession(req);
  if (!s) return h.send(res, 200, { authenticated: false, configured: true });
  h.send(res, 200, {
    authenticated: true, configured: true, id: s.id,
    passwordSource: s.state.source, passwordChangedAt: s.state.rec ? s.state.rec.changedAt : null,
    minPassword: auth.MIN_PASSWORD
  });
}

async function login(req, res, body) {
  const cfg = auth.config();
  if (!cfg.ok) return h.send(res, 503, { error: cfg.error });
  if (await h.rateLimited(req, 'admin-login', 8, 900)) return h.send(res, 429, { error: retryMsg('sign-in attempts', 15) });

  const state = await auth.credState(cfg);
  // Check both every time so a wrong ID or password takes the same time and gives the same answer.
  const okId = auth.safeEqual(text(body.id), cfg.id);
  const okPassword = await auth.passwordMatches(cfg, state, body.password);
  if (!(okId && okPassword)) return h.send(res, 401, { error: BAD_LOGIN });

  auth.setSessionCookie(req, res, cfg, state.version);
  h.send(res, 200, { ok: true, redirect: '/admin/dashboard' });
}

async function logout(req, res) {
  auth.clearSessionCookie(req, res);
  h.send(res, 200, { ok: true });
}

async function changePassword(req, res, body) {
  const s = await auth.requireAdmin(req, res);
  if (!s) return;
  if (await h.rateLimited(req, 'admin-change', 6, 900)) return h.send(res, 429, { error: retryMsg('attempts', 15) });

  const current = text(body.currentPassword, 1024);
  if (!(await auth.passwordMatches(s.cfg, s.state, current))) return h.send(res, 400, { error: 'Your current password is incorrect.', field: 'currentPassword' });
  const next = typeof body.newPassword === 'string' ? body.newPassword : '';
  const problem = auth.passwordProblem(s.cfg, next, current);
  if (problem) return h.send(res, 400, { error: problem, field: 'newPassword' });

  const state = await auth.storePassword(s.cfg, next);
  auth.setSessionCookie(req, res, s.cfg, state.version); // keep this device signed in; every other session ends
  h.send(res, 200, { ok: true, changedAt: state.rec.changedAt });
}

async function recover(req, res, body) {
  const cfg = auth.config();
  if (!cfg.ok) return h.send(res, 503, { error: cfg.error });
  if (await h.rateLimited(req, 'admin-recover', 5, 3600)) return h.send(res, 429, { error: retryMsg('recovery attempts', 60) });

  const okId = auth.safeEqual(text(body.id), cfg.id);
  const okSecret = auth.safeEqual(text(body.secret), cfg.secret);
  if (!(okId && okSecret)) return h.send(res, 401, { error: BAD_RECOVERY });
  const next = typeof body.newPassword === 'string' ? body.newPassword : '';
  const problem = auth.passwordProblem(cfg, next);
  if (problem) return h.send(res, 400, { error: problem, field: 'newPassword' });

  await auth.storePassword(cfg, next); // also signs out every existing session
  auth.clearSessionCookie(req, res);
  h.send(res, 200, { ok: true });
}

module.exports = async (req, res) => {
  if (!h.methodGuard(req, res, ['GET', 'POST'])) return;
  if (!auth.sameOrigin(req)) return h.send(res, 403, { error: 'Cross-site request blocked.' });
  try {
    if (req.method === 'GET') return await status(req, res);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    switch (body.action) {
      case 'login': return await login(req, res, body);
      case 'logout': return await logout(req, res);
      case 'change-password': return await changePassword(req, res, body);
      case 'recover': return await recover(req, res, body);
      default: return h.send(res, 400, { error: 'Unknown action.' });
    }
  } catch (err) { h.fail(res, err, 'Sign-in service error. Please try again.'); }
};
