const { head } = require('@vercel/blob');

const CUR = 'notif/current.json';
const HIST = 'notif/history.json';
const AUTH = 'notif/auth.json';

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

module.exports = async function handler(req, res) {
  res.setHeader('cache-control', 'no-store, max-age=0');
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET, HEAD, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-max-age', '86400');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ ok: false, error: 'method' });
    return;
  }
  const wantsList = !!(req.query && (req.query.list === '1' || req.query.list === 'true'));
  if (wantsList) {
    const h = await readJson(HIST);
    const items = (h && Array.isArray(h.items)) ? h.items : [];
    const out = items.filter(function (x) { return x && x.id && x.title; }).map(function (x) {
      return { id: String(x.id), title: String(x.title || ''), body: String(x.body || ''), at: Number(x.at) || 0 };
    });
    res.status(200).json({ items: out, count: out.length });
    return;
  }
  const [cur, auth] = await Promise.all([readJson(CUR), readJson(AUTH)]);
  const out = {};
  if (cur && cur.id) {
    out.id = String(cur.id);
    out.title = String(cur.title || '');
    out.body = String(cur.body || '');
    out.at = cur.at || 0;
  }
  out.pinSet = !!(auth && auth.hash);
  out.authAt = (auth && Number(auth.at)) || 0;
  res.status(200).json(out);
};
