/* 수고했어 앨범 · 데이터 다루기 (Firebase Realtime Database, REST)
   - 로그인 없이 익명 인증 1회 → uid 를 브라우저에 기억
   - 앨범 만들기/고치기는 만든 사람(uid)만, 보기는 링크를 아는 사람 누구나
*/
(function () {
  'use strict';

  var CFG = window.HA_CONFIG || {};
  var KEY = CFG.apiKey;
  var DB = (CFG.db || '').replace(/\/$/, '');
  var AUTH_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + KEY;
  var TOKEN_URL = 'https://securetoken.googleapis.com/v1/token?key=' + KEY;
  var LS_AUTH = 'ha.auth';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escAttr(s) { return esc(s).replace(/"/g, '&quot;'); }

  function readAuth() {
    try { return JSON.parse(localStorage.getItem(LS_AUTH) || 'null'); } catch (e) { return null; }
  }
  function writeAuth(a) {
    try {
      localStorage.setItem(LS_AUTH, JSON.stringify(a));
      localStorage.setItem('ha.uid', a.uid);
    } catch (e) {}
  }

  function jsonFetch(url, opts, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 60000) : null;
    var o = opts || {};
    if (ctl) o.signal = ctl.signal;
    return fetch(url, o).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) {
        var err = new Error('http ' + r.status);
        err.status = r.status;
        return r.text().then(function (t) { err.body = t; throw err; });
      }
      var txt = r.text();
      return txt.then(function (t) { try { return JSON.parse(t); } catch (e) { return t; } });
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  /* ---------- 인증 ---------- */
  var authPromise = null;
  function auth() {
    var a = readAuth();
    if (a && a.token && a.exp && a.exp - 90000 > Date.now()) return Promise.resolve(a);

    if (a && a.refresh) {
      return jsonFetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refresh)
      }).then(function (r) {
        var next = {
          uid: r.user_id,
          token: r.id_token,
          refresh: r.refresh_token,
          exp: Date.now() + (parseInt(r.expires_in, 10) || 3600) * 1000
        };
        writeAuth(next);
        return next;
      }).catch(function () {
        try { localStorage.removeItem(LS_AUTH); } catch (e) {}
        return signIn();
      });
    }
    return signIn();
  }

  function signIn() {
    if (authPromise) return authPromise;
    authPromise = jsonFetch(AUTH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true })
    }).then(function (r) {
      var a = {
        uid: r.localId,
        token: r.idToken,
        refresh: r.refreshToken,
        exp: Date.now() + (parseInt(r.expiresIn, 10) || 3600) * 1000
      };
      writeAuth(a);
      authPromise = null;
      return a;
    }, function (e) {
      authPromise = null;
      throw e;
    });
    return authPromise;
  }

  /* ---------- 앨범 ---------- */
  function newId() {
    var abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    var out = '';
    var buf = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < 12; i++) out += abc[buf[i] % abc.length];
    return out;
  }

  function stripPhotos(data) {
    var d = JSON.parse(JSON.stringify(data));
    (d.seasons || []).forEach(function (s) {
      (s.photos || []).forEach(function (p) { delete p.src; });
    });
    return d;
  }

  function collectPhotos(data) {
    var list = [];
    (data.seasons || []).forEach(function (s, si) {
      (s.photos || []).forEach(function (p, pi) {
        if (p && p.src) list.push({ si: si, pi: pi, src: p.src });
      });
    });
    return list;
  }

  function payloadSize(data) {
    var n = 0;
    collectPhotos(data).forEach(function (p) { n += p.src.length; });
    return n;
  }

  /**
   * 앨범 저장(새로 만들기 또는 고치기)
   * @param {string} id  기존 id (새로 만들 때는 null)
   * @param {object} data  앨범 데이터
   * @param {object} extra { title: string, createdAt: number }
   * @param {function} onProgress (done, total, label)
   */
  function save(id, data, extra, onProgress) {
    var existingId = id || null;
    return auth().then(function (a) {
      var albumId = existingId || newId();
      var now = Date.now();
      var record = {
        owner: a.uid,
        createdAt: (extra && extra.createdAt) || now,
        updatedAt: now,
        ver: 1,
        title: String((extra && extra.title) || '').slice(0, 100),
        data: stripPhotos(data)
      };
      var base = DB + '/albums/' + albumId;

      return jsonFetch(base + '.json?auth=' + encodeURIComponent(a.token), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      }).catch(function (err) {
        if (err.status === 401 && !existingId) {         // 아주 드문 id 충돌 → 새 id 로 한 번 더
          albumId = newId();
          base = DB + '/albums/' + albumId;
          return jsonFetch(base + '.json?auth=' + encodeURIComponent(a.token), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          });
        }
        if (err.status === 401) {
          var e2 = new Error('owner');
          e2.code = 'not-owner';
          throw e2;
        }
        throw err;
      }).then(function () {
        var photos = collectPhotos(data);
        var total = photos.length + 1;
        if (onProgress) onProgress(1, total, '표지와 글 저장');
        var chain = Promise.resolve();
        photos.forEach(function (p, idx) {
          chain = chain.then(function () {
            var path = base + '/data/seasons/' + p.si + '/photos/' + p.pi + '/src.json?auth=' + encodeURIComponent(a.token);
            return jsonFetch(path, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(p.src)
            }).then(function () {
              if (onProgress) onProgress(idx + 2, total, '사진 ' + (idx + 1) + ' / ' + photos.length);
            });
          });
        });
        return chain.then(function () {
          return { id: albumId, owner: a.uid, url: albumUrl(albumId) };
        });
      });
    });
  }

  function albumUrl(id) {
    var loc = window.location;
    var dir = loc.pathname.replace(/[^/]*$/, '');
    return loc.origin + dir + '?id=' + encodeURIComponent(id);
  }

  function load(id) {
    return jsonFetch(DB + '/albums/' + encodeURIComponent(id) + '.json', { cache: 'no-store' });
  }

  /* ---------- 내 앨범 목록(이 브라우저) ---------- */
  function mine() {
    try { return JSON.parse(localStorage.getItem('ha.mine') || '[]'); } catch (e) { return []; }
  }
  function addMine(item) {
    var list = mine().filter(function (x) { return x.id !== item.id; });
    list.unshift(item);
    try { localStorage.setItem('ha.mine', JSON.stringify(list.slice(0, 12))); } catch (e) {}
  }

  /* ---------- 사진 줄이기 ---------- */
  function compressImage(file, maxSide, quality) {
    maxSide = maxSide || 1280; quality = quality || 0.78;
    return new Promise(function (resolve, reject) {
      var done = false;
      function finish(canvas, q) {
        if (done) return;
        var url;
        try { url = canvas.toDataURL('image/jpeg', q); } catch (e) { done = true; return reject(e); }
        if (url.length > 420000 && canvas.width > 1000) {
          // 아직 크면 한 단계 더 줄여서 다시
          var scale = 0.82;
          var cv = document.createElement('canvas');
          cv.width = Math.round(canvas.width * scale);
          cv.height = Math.round(canvas.height * scale);
          cv.getContext('2d').drawImage(canvas, 0, 0, cv.width, cv.height);
          return finish(cv, Math.max(0.55, q - 0.12));
        }
        done = true;
        resolve(url);
      }
      function draw(src, w, h) {
        var scale = Math.min(1, maxSide / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        var cx = cv.getContext('2d');
        cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
        cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cw, ch);
        cx.drawImage(src, 0, 0, cw, ch);
        finish(cv, quality);
      }
      function legacy() {
        if (done) return;
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          draw(img, img.naturalWidth, img.naturalHeight);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image load failed')); };
        img.src = url;
      }
      if (window.createImageBitmap) {
        createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
          draw(bmp, bmp.width, bmp.height);
          if (bmp.close) bmp.close();
        }).catch(function () { legacy(); });
      } else { legacy(); }
    });
  }

  window.HA = window.HA || {};
  window.HA.store = {
    auth: auth,
    save: save,
    load: load,
    newId: newId,
    albumUrl: albumUrl,
    mine: mine,
    addMine: addMine,
    compressImage: compressImage,
    payloadSize: payloadSize,
    collectPhotos: collectPhotos,
    $: $, $$: $$, esc: esc, escAttr: escAttr,
    config: CFG
  };
})();
