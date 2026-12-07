const { put, head } = require('@vercel/blob');
const crypto = require('crypto');

const CUR = 'notif/current.json';
const HIST = 'notif/history.json';
const AUTH = 'notif/auth.json';
const FAILS = new Map();
const SETUP_HASH = 'd5d81d526d9c3d7e16d315cd8a113ea93592d11680bfc1ee0cd3621296eaf359'; // sha256('notif-setup|'+SETUP_KEY); operator only
const RESET_HASH = '0dd4ba639a5c57c5af1b84485c2319c480da236d40ecf5be7559d00321e240a9'; // sha256('notif-reset|'+RESET_KEY); key held by the operator only

async function readJson(pathname) {
  try {
    const h = await head(pathname);
    const r = await fetch(h.url + (h.url.indexOf('?') < 0 ? '?' : '&') + 'v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function writeJson(pathname, obj) {
  await put(pathname, JSON.stringify(obj), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 0
  });
}

function hash(salt, pin) {
  return crypto.createHash('sha256').update(salt + '|' + pin).digest('hex');
}

function ipOf(req) {
  const f = req.headers['x-forwarded-for'] || '';
  return String(f).split(',')[0].trim() || 'unknown';
}

function tooMany(ip) {
  const now = Date.now();
  const rec = FAILS.get(ip);
  if (!rec || now - rec.ts > 10 * 60 * 1000) return false;
  return rec.n >= 8;
}

function noteFail(ip) {
  const now = Date.now();
  const rec = FAILS.get(ip);
  if (!rec || now - rec.ts > 10 * 60 * 1000) FAILS.set(ip, { n: 1, ts: now });
  else { rec.n += 1; rec.ts = now; }
}

module.exports = async function handler(req, res) {
  res.setHeader('cache-control', 'no-store, max-age=0');
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};

  const ip = ipOf(req);
  if (tooMany(ip)) {
    res.status(429).json({ ok: false, error: 'too_many' });
    return;
  }

  const pin = String(body.pin || '').trim();
  const action = String(body.action || 'publish');
  const auth = await readJson(AUTH);

  if (action === 'reset') {
    const rk = String(req.headers['x-reset-key'] || body.resetKey || '').trim();
    const rh = crypto.createHash('sha256').update('notif-reset|' + rk).digest('hex');
    if (!rk || rh !== RESET_HASH) {
      noteFail(ip);
      await new Promise(function (r) { setTimeout(r, 700); });
      res.status(403).json({ ok: false, error: 'bad_reset_key' });
      return;
    }
    if (body.dryRun === true) {
      res.status(200).json({ ok: true, wouldReset: true });
      return;
    }
    await writeJson(AUTH, { salt: '', hash: '', at: Date.now() });
    res.status(200).json({ ok: true, reset: true });
    return;
  }


  if (!auth || !auth.hash) {
    const sk = String(req.headers['x-setup-key'] || body.setupKey || '').trim();
    const sh = crypto.createHash('sha256').update('notif-setup|' + sk).digest('hex');
    if (!sk || sh !== SETUP_HASH) {
      noteFail(ip);
      await new Promise(function (r) { setTimeout(r, 700); });
      res.status(403).json({ ok: false, error: 'setup_locked', pinSet: false });
      return;
    }
    if (pin.length < 4) {
      res.status(400).json({ ok: false, error: 'pin_short', pinSet: false });
      return;
    }
    const salt = crypto.randomBytes(8).toString('hex');
    await writeJson(AUTH, { salt: salt, hash: hash(salt, pin), at: Date.now() });
    res.status(200).json({ ok: true, setup: true, pinSet: true });
    return;
  }

  if (!pin || hash(auth.salt, pin) !== auth.hash) {
    noteFail(ip);
    await new Promise(function (r) { setTimeout(r, 700); });
    res.status(403).json({ ok: false, error: 'bad_pin', pinSet: true });
    return;
  }

  if (action === 'clearPin') {
    await writeJson(AUTH, { salt: '', hash: '', at: Date.now() });
    res.status(200).json({ ok: true, cleared: true });
    return;
  }

  if (action === 'changePin') {
    const np = String(body.newPin || '').trim();
    if (np.length < 4) {
      res.status(400).json({ ok: false, error: 'pin_short' });
      return;
    }
    const salt = crypto.randomBytes(8).toString('hex');
    await writeJson(AUTH, { salt: salt, hash: hash(salt, np), at: Date.now() });
    res.status(200).json({ ok: true, changed: true });
    return;
  }

  const title = String(body.title || '').trim().slice(0, 120);
  const text = String(body.body || '').trim().slice(0, 1200);
  if (!title || !text) {
    res.status(400).json({ ok: false, error: 'empty' });
    return;
  }
  const id = 'n' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const at = Date.now();
  const rec = { id: id, title: title, body: text, at: at };
  await writeJson(CUR, rec);
  try {
    const h = await readJson(HIST);
    const items = (h && Array.isArray(h.items)) ? h.items.slice() : [];
    items.unshift(rec);
    await writeJson(HIST, { items: items.slice(0, 50) });
  } catch (e) {}
  res.status(200).json({ ok: true, id: id });
};
