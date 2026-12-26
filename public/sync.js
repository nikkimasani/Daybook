/* Optional account: the same planner on every device. The app works fully without it.
   Every entry is saved on the device first. Changes made in two places are merged, not overwritten. */
"use strict";
const DaybookSync = (() => {
  const URL_ = window.DAYBOOK_API || 'https://bazjlrualnmbanmhiuau.supabase.co';
  const KEY = 'sb_publishable_ez3TVctnbFIUHqr_dMOUeQ_5WpsYEHs'; // publishable: safe in the browser. Row-level security protects each planner
  const SESS = 'daybook.session', J = JSON.stringify;
  let ses = null, base = new Map(), meta = { cursor: 0, files: {} }, cand = new Set(), state = 'off', busy = false, again = false, timer = 0, back = 0, live = false;
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  const sort = v => Array.isArray(v) ? v.map(sort) : plain(v) ? Object.fromEntries(Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => [k, sort(v[k])])) : v;
  const key = v => v == null ? '' : J(sort(v)), same = (a, b) => a === b || key(a) === key(b);
  const cur = () => sample ? keep : M;

  /* What each side changed since they last agreed. Lists (pen strokes, stickers, steps) keep both sides' additions. */
  function merge(b, mine, theirs) {
    if (same(mine, theirs) || same(b, mine)) return theirs;
    if (b !== undefined && same(b, theirs)) return mine;
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      if ([mine, theirs].every(l => l.every(x => typeof x === 'number'))) return mine.length === theirs.length && Array.isArray(b) && b.length === mine.length ? mine.map((x, i) => x === b[i] ? theirs[i] : x) : b === undefined ? theirs : mine;
      const nm = x => plain(x) && (x.i ?? x.t), uniq = [b, mine, theirs].every(l => !Array.isArray(l) || new Set(l.map(nm)).size === l.length && l.every(nm)), id = uniq ? nm : key;
      const B = new Map((Array.isArray(b) ? b : []).map(x => [id(x), x])), m = new Map(mine.map(x => [id(x), x])), t = new Map(theirs.map(x => [id(x), x])), out = [];
      t.forEach((v, k) => { if (m.has(k)) out.push(merge(B.get(k), m.get(k), v)); else if (!B.has(k) || !same(B.get(k), v)) out.push(v); });
      m.forEach((v, k) => { if (!t.has(k) && (!B.has(k) || !same(B.get(k), v))) out.push(v); });
      return out;
    }
    if (plain(mine) && plain(theirs)) {
      const o = {}, p = plain(b) ? b : {};
      for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge(k in p ? p[k] : undefined, mine[k], theirs[k]); if (v !== undefined) o[k] = v; }
      return o;
    }
    return b === undefined ? (theirs === undefined ? mine : theirs) : mine;
  }

  async function api(path, { method = 'GET', body, type, auth = true, blob, retry } = {}) {
    const h = { apikey: KEY }; if (auth) h.Authorization = 'Bearer ' + await token(); if (body !== undefined) h['Content-Type'] = type || 'application/json';
    if (type) h['x-upsert'] = 'true';
    const r = await fetch(URL_ + path, { method, headers: h, body: body === undefined ? undefined : type ? body : J(body) });
    if (r.status === 401 && auth && !retry && ses) { ses.x = 0; try { localStorage.setItem(SESS, J(ses)); } catch {} return api(path, { method, body, type, auth, blob, retry: true }); } // ended early, or this device's clock is off
    if (blob && r.ok) return r.blob();
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
    if (!r.ok) throw Object.assign(new Error(j?.msg || j?.error_description || j?.message || 'Request failed'), { status: r.status, code: j?.error_code || j?.code });
    return j;
  }
  const hold = s => { ses = { a: s.access_token, r: s.refresh_token, x: Date.now() + (s.expires_in - 60) * 1000, uid: s.user.id, email: s.user.email }; try { localStorage.setItem(SESS, J(ses)); } catch {} };
  let fresh = null;
  async function token() {
    try { const l = JSON.parse(localStorage.getItem(SESS)); if (l && l.uid === ses?.uid && l.x > ses.x) ses = l; } catch {} // another window may have renewed it
    if (!ses) throw Object.assign(new Error('Signed out'), { status: 401 });
    if (Date.now() < ses.x) return ses.a;
    fresh ??= api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: ses.r }, auth: false }).then(hold).catch(e => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { set_('expired'); e.status = 401; } throw e; }).finally(() => fresh = null);
    await fresh; return ses.a;
  }

  const set_ = s => { state = s; status(); if (typeof Dash !== 'undefined') Dash.draw(); };
  const TX = { off: 'Saved on this device, and it works without internet. Sign in to see the same planner everywhere.', sync: 'Syncing…', ok: 'Synced to your account.', offline: 'You’re offline. Changes are saved here and sync when you’re back.', error: 'Can’t reach your account right now. Changes are saved here and will sync.', expired: 'Sign in again to keep syncing. Everything is still saved here.', full: 'Your account is out of space. New changes stay on this device.' };

  const files = () => DaybookStore.table('meta');
  const saveMeta = () => files().put('meta', { ...meta, uid: ses?.uid });
  const mark = (id, row) => { base.set(id, row); return DaybookStore.table('base').put(id, row); };

  /* take one row from the account into this device */
  function take(row) {
    const b = base.get(row.id); if (b && b.rev >= row.rev) return false;
    const m = cur(), mine = m.get(row.id), theirs = row.deleted ? undefined : row.data, old = b?.data, touched = b ? !same(mine, old ?? undefined) && !(mine === undefined && old == null) : mine !== undefined;
    let v = theirs;
    if (touched) { if (theirs === undefined) v = mine; else if (mine === undefined) v = same(theirs, old) ? undefined : theirs; else v = merge(b ? old : undefined, mine, theirs); }
    mark(row.id, { rev: row.rev, data: theirs ?? null });
    if (!same(v, theirs)) cand.add(row.id);
    if (same(v, mine)) return false;
    if (v === undefined) m.delete(row.id); else m.set(row.id, v);
    return true;
  }
  async function pull() {
    let n = 0, got;
    do {
      got = await api(`/rest/v1/daybook_docs?select=id,data,deleted,rev&rev=gt.${meta.cursor}&order=rev.asc&limit=300`);
      if (state === 'off') return;
      for (const r of got) { if (/^[\w-]{2,80}$/.test(r.id) && (r.deleted || plain(r.data) && typeof r.data.k === 'string') && take(r)) n++; meta.cursor = Math.max(meta.cursor, r.rev); }
      if (got.length) await saveMeta();
    } while (got.length === 300);
    if (n) { await DaybookStore.save(cur()); if (!sample) { if (planOpen) applyLook(); soft(); } }
  }
  async function push() {
    const m = cur(), out = [];
    for (const id of [...cand]) { const d = m.get(id), b = base.get(id); if (d ? same(d, b?.data) : !b || b.data == null) { cand.delete(id); continue; } out.push({ id, rev: b?.rev || 0, data: d ?? null, deleted: !d }); }
    if (!out.length) return false;
    await sendPhotos(out.filter(o => o.data).map(o => o.data));
    let i = 0, conflict = false;
    while (i < out.length) {
      const part = []; let size = 0; while (i < out.length && part.length < 50 && size < 9e5) { size += J(out[i]).length; part.push(out[i++]); }
      const by = new Map(part.map(p => [p.id, p]));
      for (const r of await api('/rest/v1/rpc/daybook_push', { method: 'POST', body: { changes: part } })) {
        if (r.ok) { const d = by.get(r.doc_id).data; mark(r.doc_id, { rev: r.doc_rev, data: d }); if (same(cur().get(r.doc_id) ?? null, d)) cand.delete(r.doc_id); }
        else { conflict = true; if (take({ id: r.doc_id, rev: r.doc_rev, data: r.doc_data, deleted: r.doc_deleted })) await DaybookStore.save(cur()); }
      }
    }
    if (conflict && !sample) soft();
    return cand.size > 0;
  }
  const at = id => `/storage/v1/object/daybook/${ses.uid}/${encodeURIComponent(id)}`;
  async function sendPhotos(docs) {
    for (const id of fileKeys(docs)) { if (meta.files[id]) continue; const b = await DaybookFiles.get(id); if (!b) continue; await api(at(id), { method: 'POST', body: b, type: b.type || 'image/jpeg' }); meta.files[id] = 1; await saveMeta(); }
  }
  async function getPhotos() {
    let n = 0; for (const id of fileKeys([...cur().values()])) { if (DaybookFiles.has(id) || !/^[\w-]+$/.test(id)) continue; try { const b = await api(at(id).replace('/object/', '/object/authenticated/'), { blob: true }); await DaybookFiles.put(id, b); meta.files[id] = 1; n++; } catch (e) { if (!e.status || e.status === 401) throw e; } }
    if (n) { await saveMeta(); if (!sample) { applyLook(); soft(); } }
  }

  async function run() {
    clearTimeout(timer); if (!ses || state === 'expired') return; if (busy) { again = true; return; }
    busy = true; let next = 20000;
    try {
      if (!navigator.onLine) throw new TypeError('offline');
      if (state !== 'ok' || cand.size) set_('sync');
      await pull(); let k = 0; while (await push() && ++k < 6) await pull(); await getPhotos(); back = 0; if (ses) set_('ok');
    } catch (e) {
      if (state !== 'expired' && ses) { set_(e.status === 413 || e.code === '53100' ? 'full' : !navigator.onLine ? 'offline' : 'error'); next = Math.min(3e5, 4000 * 2 ** back++); }
    }
    busy = false; if (again) { again = false; next = 300; }
    if (ses && !document.hidden) timer = setTimeout(run, next);
  }
  const soon = ms => { clearTimeout(timer); if (ses) timer = setTimeout(run, ms); };
  addEventListener('online', () => { back = 0; soon(200); }); addEventListener('offline', () => ses && state !== 'expired' && set_('offline'));
  addEventListener('focus', () => soon(200)); document.addEventListener('visibilitychange', () => document.hidden ? cand.size && run() : soon(200));

  async function signedIn(s) {
    hold(s); if (meta.uid && meta.uid !== ses.uid) { base = new Map(); meta = { cursor: 0, files: {} }; await DaybookStore.table('base').clear(); }
    meta.uid = ses.uid; await saveMeta(); cur().forEach((_, id) => cand.add(id)); state = 'sync'; if (sample) A.mine?.(); await run(); return state;
  }
  async function begin() {
    const [k, v, m] = await Promise.all([DaybookStore.table('base').keys(), DaybookStore.table('base').all(), files().get('meta')]);
    k.forEach((id, i) => base.set(id, v[i])); if (m) meta = { cursor: 0, files: {}, ...m };
    const h = new URLSearchParams(location.hash.slice(1)); // a sign-in link opened in this browser
    if (h.get('access_token') && h.get('refresh_token')) { history.replaceState(null, '', location.pathname + location.search); try { const u = await fetch(URL_ + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + h.get('access_token') } }).then(r => r.ok ? r.json() : null); if (u?.id) { await signedIn({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600, user: u }); toast('Signed in'); return; } } catch {} }
    try { ses = JSON.parse(localStorage.getItem(SESS)); } catch {}
    if (!ses?.r) { ses = null; return; }
    const c = cur(); c.forEach((d, id) => { if (!same(d, base.get(id)?.data)) cand.add(id); }); base.forEach((b, id) => { if (b.data != null && !c.has(id)) cand.add(id); });
    state = 'sync'; run();
  }

  /* ---- screens ---- */
  const say = (h, wait) => { const d = $('#dlg'); d.innerHTML = h; if (!d.open) d.showModal(); if (!wait) d.querySelector('input')?.focus(); };
  const field = (n, l, x) => `<label class="fl">${l}<input name="${n}" required ${x}></label>`, close = '<button type="button" class="bt" data-a="shut">Not now</button>';
  let mail = '';
  const forms = {
    in: (n = '') => say(`<h3>Sign in to sync</h3><p style="color:var(--soft)">${n || 'The same planner on every device. Use the email and password from Pocketbook or your other apps, or create an account.'}</p><br><form data-y="in">${field('email', 'Email', `type="email" autocomplete="username" value="${esc(mail)}"`)}${field('pw', 'Password', 'type="password" autocomplete="current-password"')}<p class="yerr" role="alert"></p><div class="bs"><button class="bt main">Sign in</button>${close}</div></form><div class="bs"><button class="bt" data-a="syUp">Create an account</button><button class="bt" data-a="syMail">Email me a link instead</button></div>`),
    up: () => say(`<h3>Create an account</h3><p style="color:var(--soft)">Free. It works in your other apps too.</p><br><form data-y="up">${field('email', 'Email', `type="email" autocomplete="username" value="${esc(mail)}"`)}${field('pw', 'Password', 'type="password" autocomplete="new-password" minlength="12" placeholder="12 or more characters"')}<p class="yerr" role="alert"></p><div class="bs"><button class="bt main">Create account</button><button type="button" class="bt" data-a="sync">Back</button></div></form>`),
    mail: () => say(`<h3>Email me a link</h3><p style="color:var(--soft)">For an account you already have.</p><br><form data-y="mail">${field('email', 'Email', `type="email" autocomplete="username" value="${esc(mail)}"`)}<p class="yerr" role="alert"></p><div class="bs"><button class="bt main">Send it</button><button type="button" class="bt" data-a="sync">Back</button></div></form>`),
    code: () => say(`<h3>Check your email</h3><p style="color:var(--soft)">Don’t open the link. Press and hold it, copy it, and paste it here. If the email shows a code, type that.</p><br><form data-y="code">${field('code', 'Link or code', 'autocomplete="one-time-code" autocapitalize="off" spellcheck="false"')}<p class="yerr" role="alert"></p><div class="bs"><button class="bt main">Finish signing in</button><button type="button" class="bt" data-a="syMail">Back</button></div></form>`),
    me: () => say(`<h3>Sync</h3><p>${esc(ses.email || '')}</p><p id="sync" style="color:var(--soft)">${TX[state]}</p><br><div class="bs"><button class="bt main" data-a="syNow">Sync now</button><button class="bt" data-a="syOut">Sign out</button></div><button class="bt" style="width:100%" data-a="shut">Done</button>`, 1),
    out: () => say(`<h3>Sign out on this device?</h3><p>Your planner stays in your account${cand.size ? ', but some changes here haven’t synced yet' : ''}. Keep a copy on this device?</p><br><div class="bs"><button class="bt main" data-a="syOutK">Sign out, keep a copy</button><button class="bt red" data-a="syOutR">Sign out and remove it</button></div><button class="bt" style="width:100%" data-a="sync">Cancel</button>`, 1)
  };
  const go = {
    async in(f) { return signedIn(await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: f.email.value.trim(), password: f.pw.value }, auth: false })); },
    async up(f) { const r = await api('/auth/v1/signup', { method: 'POST', body: { email: f.email.value.trim(), password: f.pw.value }, auth: false }); if (r?.access_token) return signedIn(r); forms.in('Almost there. Tap the link in the email we sent you, then come back and sign in here.'); return 'more'; },
    async mail(f) { await api('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { method: 'POST', body: { email: f.email.value.trim(), create_user: false }, auth: false }); forms.code(); return 'more'; },
    async code(f) { const t = f.code.value.trim(); let b = { type: 'email', email: mail, token: t.replace(/\s/g, '') }; if (/^https?:/.test(t)) { const q = new URL(t).searchParams; if (!q.get('token') && !q.get('token_hash')) throw Object.assign(new Error(), { say: 'That link doesn’t have a sign-in key in it. Copy the whole link from the email.' }); b = { type: q.get('type') || 'email', token_hash: q.get('token_hash') || q.get('token') }; } return signedIn(await api('/auth/v1/verify', { method: 'POST', body: b, auth: false })); }
  };
  const why = e => e.say || (!e.status ? 'Can’t connect. Check the internet and try again.' : e.code === 'email_not_confirmed' ? 'Tap the link in the email we sent you first, then sign in.' : e.code === 'user_already_exists' || /already registered/i.test(e.message) ? 'You already have an account with that email. Go back and sign in.' : e.status === 429 ? 'Too many tries. Wait a minute, then try again.' : e.code === 'weak_password' ? 'Pick a longer or less common password.' : e.code === 'otp_expired' || e.code === 'otp_disabled' || e.code === 'signup_disabled' ? 'That didn’t work. The link may have expired, or there’s no account with that email.' : e.status < 500 ? 'That email or password didn’t work.' : 'Your account can’t be reached right now. Try again in a minute.');
  document.addEventListener('submit', async e => {
    const f = e.target, y = f.dataset.y; if (!y) return; e.preventDefault(); e.stopImmediatePropagation();
    const b = $('.main', f), t = b.textContent, err = $('.yerr', f); if (b.disabled) return; if (f.email) mail = f.email.value.trim(); b.disabled = true; b.textContent = 'One moment…'; err.textContent = '';
    try { const r = await go[y](f); if (r !== 'more') { $('#dlg').close(); toast(r === 'ok' ? 'Signed in. Your planner is up to date' : 'Signed in'); render(); } } catch (x) { err.textContent = why(x); } finally { b.disabled = false; b.textContent = t; }
  }, true);
  async function leave(remove) {
    const a = ses?.a; ses = null; clearTimeout(timer); state = 'off'; try { localStorage.removeItem(SESS); } catch {}
    if (a) fetch(URL_ + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + a } }).catch(() => {});
    base = new Map(); meta = { cursor: 0, files: {} }; cand = new Set(); await DaybookStore.table('base').clear(); await files().clear();
    if (remove) { cur().clear(); hist = []; future = []; await DaybookStore.save(cur()); await DaybookFiles.clear(); }
    $('#dlg').close(); render(); toast('Signed out');
  }
  return {
    begin, run,
    touch(ids) { if (!ses) return; ids.forEach(i => cand.add(i)); if (state !== 'expired') soon(900); },
    text: () => TX[state], on: () => !!ses, label: () => !ses ? 'Sync devices' : { ok: 'Synced', sync: 'Syncing', offline: 'Offline', expired: 'Sign in again' }[state] || 'Not synced',
    async wiped() { if (!ses) return; meta.files = {}; try { await run(); const l = await api('/storage/v1/object/list/daybook', { method: 'POST', body: { prefix: ses.uid, limit: 1000 } }); if (l?.length) await api('/storage/v1/object/daybook', { method: 'DELETE', body: { prefixes: l.map(x => ses.uid + '/' + x.name) } }); } catch {} },
    acts: { sync() { closePop(); if (ses && state !== 'expired') forms.me(); else forms.in(state === 'expired' ? TX.expired : ''); }, syUp: () => forms.up(), syMail: () => forms.mail(), syNow() { back = 0; run().then(() => { const p = $('#sync'); if (p) p.textContent = TX[state]; }); }, syOut: () => forms.out(), syOutK: () => leave(false), syOutR: () => leave(true) },
    merge
  };
})();
