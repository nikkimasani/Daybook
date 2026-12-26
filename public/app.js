/* The installed version of Daybook: keeps the planner and its photos on this device (IndexedDB),
   works without internet, and helps put the app on a home screen or desktop. */
"use strict";
(() => {
  const LAST = 'daybook.last', urls = new Map(), saved = new Map();
  let db, bc;
  const done = t => new Promise((y, n) => { t.oncomplete = () => y(); t.onerror = t.onabort = () => n(t.error); });
  const ask = r => new Promise((y, n) => { r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
  const show = (id, b) => { if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.set(id, URL.createObjectURL(b)); };
  const full = () => toast('This device is out of space. Download a backup, then free some up.');

  async function load() {
    const r = indexedDB.open('daybook', 2);
    r.onupgradeneeded = () => { const has = r.result.objectStoreNames; if (!has.contains('docs')) r.result.createObjectStore('docs', { keyPath: 'id' }); for (const n of ['files', 'base', 'meta']) if (!has.contains(n)) r.result.createObjectStore(n); };
    db = await ask(r);
    db.onversionchange = () => db.close();
    const t = db.transaction(['docs', 'files']), f = t.objectStore('files');
    const [docs, keys, blobs] = await Promise.all([ask(t.objectStore('docs').getAll()), ask(f.getAllKeys()), ask(f.getAll())]);
    const m = new Map(docs.map(o => [o.id, o]));
    docs.forEach(o => saved.set(o.id, o));
    // changes that were still being written when the app closed
    try { const j = JSON.parse(localStorage.getItem(LAST)); j?.set.forEach(o => m.set(o.id, o)); j?.del.forEach(id => m.delete(id)); } catch {}
    keys.forEach((k, i) => show(k, blobs[i]));
    DaybookStore.docs = [...m.values()];
    try { bc = new BroadcastChannel('daybook'); bc.onmessage = hear; } catch {}
  }

  // another window of the app changed something
  function hear({ data }) {
    const cur = sample ? keep : M, mine = id => cur.get(id) !== saved.get(id);
    data.files?.forEach(([id, b]) => show(id, b));
    data.set?.forEach(o => { if (!mine(o.id)) { cur.set(o.id, o); saved.set(o.id, o); } });
    data.del?.forEach(id => { if (!mine(id)) { cur.delete(id); saved.delete(id); } });
    if (!sample) soft();
  }

  const table = n => { const s = m => db.transaction(n, m).objectStore(n); return { get: k => ask(s('readonly').get(k)), all: () => ask(s('readonly').getAll()), keys: () => ask(s('readonly').getAllKeys()), put: (k, v) => ask(s('readwrite').put(v, k)), clear: () => ask(s('readwrite').clear()) }; };
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  window.DaybookStore = {
    table,
    docs: null,
    async save(m) {
      const set = [], del = [];
      m.forEach((o, id) => { if (saved.get(id) !== o) set.push(o); });
      saved.forEach((_, id) => { if (!m.has(id)) del.push(id); });
      dirty.clear();
      if (!set.length && !del.length) return;
      if (document.hidden) try { localStorage.setItem(LAST, JSON.stringify({ set, del })); } catch {}
      const was = new Map([...set.map(o => o.id), ...del].map(id => [id, saved.get(id)]));
      set.forEach(o => saved.set(o.id, o)); del.forEach(id => saved.delete(id));
      try {
        const t = db.transaction('docs', 'readwrite'), s = t.objectStore('docs');
        set.forEach(o => s.put(o)); del.forEach(id => s.delete(id));
        await done(t);
        localStorage.removeItem(LAST);
        bc?.postMessage({ set, del });
        DaybookSync.touch([...was.keys()]);
      } catch {
        was.forEach((o, id) => { if (o) saved.set(id, o); else saved.delete(id); });
        full();
      }
    },
    // called once the planner has its entries: move an older copy over, then tidy up
    open(m) {
      this.docs = null;
      storeNow();
      try { localStorage.removeItem('daybook.v1'); } catch {}
      const used = new Set(fileKeys([...m.values()])), old = Date.now() - 864e5;
      const gone = [...urls.keys()].filter(id => /^f-/.test(id) && !used.has(id) && parseInt(id.split('-')[1], 36) < old);
      if (gone.length) { const s = db.transaction('files', 'readwrite').objectStore('files'); gone.forEach(id => { s.delete(id); urls.delete(id); }); }
      navigator.storage?.persist?.().catch(() => {});
      setTimeout(() => { extras(); DaybookSync.begin(); }, 0); // after the planner has set up its own screens
    }
  };
  window.DaybookFiles = {
    url: id => urls.get(id) || BLANK, has: id => urls.has(id),
    async clear() { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); await table('files').clear(); },
    get: id => ask(db.transaction('files').objectStore('files').get(id)),
    async put(id, b) {
      try { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(b, id); await done(t); } catch (e) { full(); throw e; }
      show(id, b); bc?.postMessage({ files: [[id, b]] });
    },
    async save(b) { const id = 'f-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); await this.put(id, b); return id; }
  };
  DaybookStore.ready = load().catch(() => { window.DaybookStore = window.DaybookFiles = null; });

  /* ---------- installing ---------- */
  let offer = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone, framed = window.top !== window;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; });
  addEventListener('appinstalled', () => { offer = null; toast('Daybook is installed'); });
  function extras() {
    const settings = A.settings, erase = A.wipeYes, apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    A.settings = function () {
      settings.apply(this, arguments);
      if (!sample) { const b = document.createElement('button'); b.className = 'bt' + (DaybookSync.on() ? '' : ' main'); b.style.width = '100%'; b.dataset.a = 'sync'; b.textContent = DaybookSync.on() ? 'Sync and account' : 'Sync across your devices'; $('#sync').after(b); }
      if (installed() || framed || sample || !(offer || apple)) return;
      const p = document.createElement('div');
      p.innerHTML = offer ? '<button class="bt" style="width:100%" data-a="install">Install Daybook on this device</button>' : '<p style="color:var(--soft)">To install Daybook: tap Share in Safari, then Add to Home Screen.</p>';
      $('#sync').before(p.firstChild);
    };
    Object.assign(A, DaybookSync.acts);
    A.install = async () => { const o = offer; offer = null; $('#dlg').close(); await o?.prompt(); };
    A.wipeYes = function () { erase.apply(this, arguments); DaybookFiles.clear(); DaybookSync.wiped(); };
  }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
