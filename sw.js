/* شباب المسيح، service worker v371: الصفحة تشتغل من غير نت بعد أول فتح */
var C = 'shabab-offline-v589';
var PFX = 'shabab-offline-';
var DOC = './app.html';
var MIN_DOC = 2500000;
var PRE = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './a/kd/pgs.js', './a/yb/ybs.js'];

async function killIfOff() {
  try {
    var r = await fetch('./sw-off.json', { cache: 'no-store' });
    if (!r || !r.ok) return false;
    var j = await r.json();
    if (j && j.off === true) {
      var ks = await caches.keys();
      for (var i = 0; i < ks.length; i++) { if (ks[i].indexOf(PFX) === 0) { try { await caches.delete(ks[i]); } catch (_) {} } }
      try { await self.registration.unregister(); } catch (_) {}
      return true;
    }
  } catch (_) {}
  return false;
}

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    try {
      var c = await caches.open(C);
      try {
        var r = await fetch(new Request(DOC, { cache: 'reload' }));
        if (r && r.ok) { var b = await r.clone().blob(); if (b.size >= MIN_DOC) await c.put(DOC, r); }
      } catch (_) {}
      for (var i = 0; i < PRE.length; i++) {
        try { var x = await fetch(new Request(PRE[i], { cache: 'reload' })); if (x && x.ok) await c.put(PRE[i], x); } catch (_) {}
      }
    } catch (_) {}
    try { self.skipWaiting(); } catch (_) {}
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    try {
      var ks = await caches.keys();
      for (var i = 0; i < ks.length; i++) {
        if (ks[i].indexOf(PFX) === 0 && ks[i] !== C) { try { await caches.delete(ks[i]); } catch (_) {} }
      }
    } catch (_) {}
    var off = await killIfOff();
    if (!off) { try { await self.clients.claim(); } catch (_) {} }
  })());
});

function timeoutFetch(req, ms) {
  return new Promise(function (res, rej) {
    var done = false;
    var t = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, ms);
    fetch(req).then(function (r) { if (!done) { done = true; clearTimeout(t); res(r); } }, function (er) { if (!done) { done = true; clearTimeout(t); rej(er); } });
  });
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u;
  try { u = new URL(r.url); } catch (_) { return; }
  if (u.origin !== self.location.origin) return;
  var p = u.pathname;
  if (/\/(version|sw-off)\.json$/.test(p)) return;
  if (/^\/a\/(q|s|v)\//.test(p) || /^\/_vercel\//.test(p) || /\/sw\.js$/.test(p)) return;
  if (/^\/a\/au\//.test(p)) {
    e.respondWith((async function () {
      try { var c0 = await caches.open(C); var h0 = await c0.match(r, { ignoreSearch: true }); if (h0) return h0; } catch (_) {}
      try {
        var rs = await fetch(r);
        if (rs && rs.ok && rs.status === 200) { try { var c1 = await caches.open(C); c1.put(r, rs.clone()); } catch (_) {} }
        return rs;
      } catch (_) {
        try { var c2 = await caches.open(C); var h2 = await c2.match(r, { ignoreSearch: true }); if (h2) return h2; } catch (_) {}
        return new Response('', { status: 504, statusText: 'offline' });
      }
    })());
    return;
  }

  if (r.mode === 'navigate') {
    e.respondWith((async function () {
      try {
        var resp = await timeoutFetch(new Request(r.url, { cache: 'no-cache', credentials: r.credentials, redirect: 'follow' }), 8000);
        if (resp && resp.ok) {
          try { var cl = resp.clone(); var b = await cl.clone().blob(); if (b.size >= MIN_DOC) { var c = await caches.open(C); await c.put(DOC, resp.clone()); } } catch (_) {}
          e.waitUntil(killIfOff());
          return resp;
        }
        if (resp && resp.status < 500) return resp;
      } catch (_) {}
      try {
        var c2 = await caches.open(C);
        var hit = await c2.match(DOC);
        if (hit) return hit;
      } catch (_) {}
      try { return await fetch(r); } catch (_) {}
      return new Response('<!doctype html><meta charset="utf-8"><title>محتاج نت</title><body style="font-family:sans-serif;text-align:center;padding:44px 22px;direction:rtl;color:#0b1f4d"><h2>محتاج نت أول مرة</h2><p>افتح البرنامج مرة واحدة والنت شغال، وبعدها هيشتغل من غير نت.</p></body>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    })());
    return;
  }

  e.respondWith((async function () {
    try {
      var resp = await fetch(r);
      if (resp && resp.ok && resp.status === 200) {
        try { var c = await caches.open(C); await c.put(r, resp.clone()); } catch (_) {}
      }
      return resp;
    } catch (_) {
      try {
        var c3 = await caches.open(C);
        var h = await c3.match(r, { ignoreSearch: true });
        if (h) return h;
      } catch (_) {}
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
