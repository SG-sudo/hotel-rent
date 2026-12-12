const crypto = require('crypto');
const redis = require('./redis');

function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}

function methodGuard(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  res.setHeader('Allow', allowed.join(', '));
  send(res, 405, { error: 'Method not allowed.' });
  return false;
}

// Turns thrown errors into safe JSON responses.
function fail(res, err, fallback = 'Something went wrong. Please try again.') {
  if (err instanceof redis.RedisNotConfigured) return send(res, 503, { error: 'The booking service is not set up yet. Please contact us on WhatsApp.' });
  console.error(err);
  return send(res, 500, { error: fallback });
}

// Fixed-window rate limit stored in Redis so it holds across serverless instances.
async function rateLimited(req, bucket, limit, windowSec = 60) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  const key = `sf:rl:${bucket}:${ip}:${Math.floor(Date.now() / (windowSec * 1000))}`;
  const count = Number(await redis.cmd(['INCR', key]));
  if (count === 1) await redis.cmd(['EXPIRE', key, windowSec * 2]);
  return count > limit;
}

const clean = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const isPhone = (v) => /^[+\d][\d\s().-]{6,20}$/.test(v);
const isISODate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const newId = (prefix) => `${prefix}-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

// Optional email alert via Resend. Never blocks or fails the request.
async function notify(subject, lines) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.NOTIFY_FROM || 'StayFinder <onboarding@resend.dev>', to: to.split(',').map((s) => s.trim()), subject, text: lines.join('\n') })
    });
  } catch (err) {
    console.error('notify failed:', err.message);
  }
}

module.exports = { send, fail, methodGuard, rateLimited, clean, isEmail, isPhone, isISODate, newId, notify };
