// Admin authentication.
//
// Three credentials, all set as Vercel environment variables:
//   ADMIN_ID        the admin's login name
//   ADMIN_PASSWORD  the starting password
//   ADMIN_SECRET    a long random string stored on Vercel: the key that signs session
//                   cookies, and the recovery key for "Forgot password".
//
// Password changes made from the dashboard are stored in Redis (`sf:admin` → `credentials`) as a
// salted scrypt hash. That stored password stays in force until ADMIN_PASSWORD or ADMIN_SECRET is
// changed in Vercel; the environment always wins when you change it.
//
// A session is a signed, HttpOnly cookie. It carries a version that changes whenever the password
// changes, so changing the password signs out every other device.

const crypto = require('crypto');
const { promisify } = require('util');
const redis = require('./redis');
const h = require('./http');

const scrypt = promisify(crypto.scrypt);

const COOKIE = 'sf_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const MIN_SECRET = 16;
const MIN_PASSWORD = 10;
const MAX_PASSWORD = 128;

/* ───────── helpers ───────── */
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest();
// Constant-time comparison that doesn't leak length.
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const b64 = (buf) => Buffer.from(buf).toString('base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

function config() {
  const id = process.env.ADMIN_ID || '';
  const password = process.env.ADMIN_PASSWORD || '';
  const secret = process.env.ADMIN_SECRET || '';
  const missing = [['ADMIN_ID', id], ['ADMIN_PASSWORD', password], ['ADMIN_SECRET', secret]].filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return { ok: false, missing, error: `Admin login is not set up. Add ${missing.join(', ')} in Vercel → Settings → Environment Variables, then redeploy.` };
  if (secret.length < MIN_SECRET) return { ok: false, missing: [], error: `ADMIN_SECRET must be at least ${MIN_SECRET} characters. Use a long random string.` };
  return { ok: true, id, password, secret };
}

const signingKey = (cfg) => hmac(cfg.secret, 'stayfinder-admin-session:' + cfg.id);
// Fingerprint of the env password; a stored password only counts while this still matches.
const envFingerprint = (cfg) => hmac(cfg.secret, 'env-password:' + cfg.password).toString('hex');

/* ───────── password state ───────── */
async function credState(cfg) {
  const rec = await redis.getRecord('admin', 'credentials');
  if (rec && rec.envFp === envFingerprint(cfg) && rec.hash && rec.salt) return { source: 'stored', rec, version: String(rec.changedAt) };
  return { source: 'env', rec: null, version: 'env' };
}

async function hashPassword(password, salt = crypto.randomBytes(16)) {
  const key = await scrypt(password, salt, 64);
  return { salt: salt.toString('hex'), hash: key.toString('hex') };
}

async function passwordMatches(cfg, state, given) {
  const pw = String(given ?? '').slice(0, 1024);
  if (state.source === 'stored') {
    const key = await scrypt(pw, Buffer.from(state.rec.salt, 'hex'), 64);
    const want = Buffer.from(state.rec.hash, 'hex');
    return key.length === want.length && crypto.timingSafeEqual(key, want);
  }
  return safeEqual(pw, cfg.password);
}

// Returns an error message, or '' when the password is acceptable.
function passwordProblem(cfg, pw, current) {
  if (typeof pw !== 'string' || pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (pw.length > MAX_PASSWORD) return `Use at most ${MAX_PASSWORD} characters.`;
  if (/^(.)\1+$/.test(pw)) return 'Choose something less repetitive.';
  if (safeEqual(pw, cfg.id)) return 'The password can’t be the same as the admin ID.';
  if (current !== undefined && safeEqual(pw, current)) return 'The new password must be different from the current one.';
  return '';
}

async function storePassword(cfg, password) {
  const { salt, hash } = await hashPassword(password);
  const rec = { salt, hash, envFp: envFingerprint(cfg), changedAt: Date.now() };
  await redis.putRecord('admin', 'credentials', rec);
  return { source: 'stored', rec, version: String(rec.changedAt) };
}

/* ───────── sessions ───────── */
function issueToken(cfg, version) {
  const payload = b64(JSON.stringify({ sub: cfg.id, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS, v: version }));
  return `${payload}.${b64(hmac(signingKey(cfg), payload))}`;
}

function readToken(cfg, token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const good = b64(hmac(signingKey(cfg), payload));
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data && data.exp > Date.now() / 1000 ? data : null;
  } catch { return null; }
}

function cookieFrom(req) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.cookie || '');
  return m ? m[1] : '';
}

const isHttps = (req) => (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' || Boolean(process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'development');

function setSessionCookie(req, res, cfg, version) {
  res.setHeader('Set-Cookie', `${COOKIE}=${issueToken(cfg, version)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}${isHttps(req) ? '; Secure' : ''}`);
}
function clearSessionCookie(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${isHttps(req) ? '; Secure' : ''}`);
}

// Who is signed in? → { cfg, state, id } or null. Never throws for bad cookies; Redis errors propagate.
async function currentSession(req) {
  const cfg = config();
  if (!cfg.ok) return null;
  const data = readToken(cfg, cookieFrom(req));
  if (!data || !safeEqual(data.sub, cfg.id)) return null;
  const state = await credState(cfg);
  if (data.v !== state.version) return null; // password changed since this session began
  return { cfg, state, id: cfg.id };
}

// State-changing requests must come from this site (belt and braces on top of SameSite=Strict).
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin || req.method === 'GET' || req.method === 'HEAD') return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

// For protected endpoints. Sends the error response itself and returns null when not allowed.
async function requireAdmin(req, res) {
  const cfg = config();
  if (!cfg.ok) { h.send(res, 503, { error: cfg.error }); return null; }
  if (!sameOrigin(req)) { h.send(res, 403, { error: 'Cross-site request blocked.' }); return null; }
  const session = await currentSession(req);
  if (!session) { h.send(res, 401, { error: 'Please sign in again.' }); return null; }
  return session;
}

module.exports = {
  config, credState, passwordMatches, passwordProblem, storePassword, safeEqual,
  setSessionCookie, clearSessionCookie, currentSession, requireAdmin, sameOrigin,
  MIN_PASSWORD, SESSION_SECONDS
};
