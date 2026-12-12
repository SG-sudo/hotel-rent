const redis = require('../lib/redis');
const { send } = require('../lib/http');
const auth = require('../lib/auth');

module.exports = async (req, res) => {
  const cfg = auth.config();
  const out = {
    ok: true,
    redisMode: redis.mode,
    adminConfigured: cfg.ok,
    ...(cfg.ok ? {} : { adminProblem: cfg.error }),
    emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL)
  };
  try { out.redisReachable = (await redis.cmd(['PING'])) === 'PONG'; }
  catch (e) { out.ok = false; out.redisReachable = false; out.redisError = e.message; }
  send(res, out.ok ? 200 : 503, out);
};
