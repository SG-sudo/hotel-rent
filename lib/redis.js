// One tiny Redis abstraction: cmd(['HSET', key, field, value]) → result.
//
// Works with either of the two ways Redis is attached on Vercel:
//   1. Upstash REST  — KV_REST_API_URL + KV_REST_API_TOKEN   (or UPSTASH_REDIS_REST_URL/_TOKEN)
//   2. Standard URL  — REDIS_URL  (redis://… or rediss://…)  e.g. Redis Cloud, Railway, self-hosted
//
// In production a missing Redis is an error (never silently lose bookings).
// Locally (no VERCEL env) it falls back to an in-memory store so `vercel dev` works with zero setup.

const REST_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REST_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_URL = process.env.REDIS_URL || process.env.KV_URL;

const mode = REST_URL && REST_TOKEN ? 'rest' : REDIS_URL ? 'tcp' : 'memory';
const isProd = Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== 'development';

class RedisNotConfigured extends Error {}

/* ---------- REST (Upstash) ---------- */
async function restCmd(args) {
  const res = await fetch(REST_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REST_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args.map(String))
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || `Redis REST ${res.status}`);
  return data.result;
}

/* ---------- TCP (node-redis), connection reused across warm invocations ---------- */
async function tcpClient() {
  if (!globalThis.__sfRedis) {
    const { createClient } = require('redis');
    const client = createClient({ url: REDIS_URL, socket: { connectTimeout: 5000, reconnectStrategy: (n) => Math.min(n * 100, 1000) } });
    client.on('error', (e) => console.error('redis error:', e.message));
    globalThis.__sfRedis = client.connect().then(() => client);
  }
  return globalThis.__sfRedis;
}
async function tcpCmd(args) {
  const client = await tcpClient();
  return client.sendCommand(args.map(String));
}

/* ---------- In-memory (local dev only) ---------- */
const mem = globalThis.__sfMem || (globalThis.__sfMem = { kv: new Map(), hash: new Map(), set: new Map() });
async function memCmd([op, key, ...rest]) {
  const o = op.toUpperCase();
  const h = () => mem.hash.get(key) || mem.hash.set(key, new Map()).get(key);
  const s = () => mem.set.get(key) || mem.set.set(key, new Set()).get(key);
  switch (o) {
    case 'HSET': h().set(rest[0], rest[1]); return 1;
    case 'HGET': return mem.hash.get(key)?.get(rest[0]) ?? null;
    case 'HGETALL': return [...(mem.hash.get(key) || new Map())].flat();
    case 'HDEL': return mem.hash.get(key)?.delete(rest[0]) ? 1 : 0;
    case 'SET': { // SET key value NX
      if (rest.includes('NX') && mem.kv.has(key)) return null;
      mem.kv.set(key, rest[0]); return 'OK';
    }
    case 'DEL': return mem.kv.delete(key) ? 1 : 0;
    case 'SADD': s().add(rest[0]); return 1;
    case 'SREM': mem.set.get(key)?.delete(rest[0]); return 1;
    case 'SMEMBERS': return [...(mem.set.get(key) || [])];
    case 'INCR': { const v = Number(mem.kv.get(key) || 0) + 1; mem.kv.set(key, String(v)); return v; }
    case 'EXPIRE': return 1;
    case 'PING': return 'PONG';
    default: throw new Error(`memory redis: unsupported ${o}`);
  }
}

async function cmd(args) {
  if (mode === 'memory' && isProd) {
    throw new RedisNotConfigured('Redis is not configured. Add KV_REST_API_URL/KV_REST_API_TOKEN or REDIS_URL in Vercel → Settings → Environment Variables.');
  }
  if (mode === 'rest') return restCmd(args);
  if (mode === 'tcp') return tcpCmd(args);
  return memCmd(args);
}

const parseAll = (flat) => { const out = []; for (let i = 1; i < (flat || []).length; i += 2) out.push(JSON.parse(flat[i])); return out; };

module.exports = {
  mode,
  RedisNotConfigured,
  cmd,
  // records are stored as JSON strings in a hash per collection
  putRecord: (collection, id, record) => cmd(['HSET', `sf:${collection}`, id, JSON.stringify(record)]),
  getRecord: async (collection, id) => { const raw = await cmd(['HGET', `sf:${collection}`, id]); return raw ? JSON.parse(raw) : null; },
  allRecords: async (collection) => parseAll(await cmd(['HGETALL', `sf:${collection}`])),
  deleteRecord: (collection, id) => cmd(['HDEL', `sf:${collection}`, id])
};
