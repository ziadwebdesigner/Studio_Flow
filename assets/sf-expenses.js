(function () {
  var S, sid, uid, name = '', items = [], paid = {p: [], w: []}, offs = [], errs = {}, editing = null;
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (_) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  function day(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function h(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function money(n) { return '\u200E' + (Math.round(n * 100) / 100) + ' ج.م'; }
  var out = function () { return get('sfx-out-' + sid) || []; };
  function all() {
    var m = {}; items.concat(out()).forEach(function (x) { m[x.id] = x; });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
  }
  var sum = function (l) { return l.reduce(function (s, x) { return s + (+x.amount || 0); }, 0); };
  function collected(d) {
    return paid.p.concat(paid.w).reduce(function (s, x) {
      var pd = x.paymentDate || (x.createdAt && x.createdAt.toDate ? day(x.createdAt.toDate()) : day());
      return pd === d ? s + (+(x.appliedAmount != null ? x.appliedAmount : x.amount) || 0) : s;
    }, 0);
  }
  function drop(id) { put('sfx-out-' + sid, out().filter(function (x) { return x.id !== id; })); delete errs[id]; }
  function send(x) {
    var d = {studioId: sid, amount: x.amount, description: x.description, takenBy: x.takenBy, date: x.date,
      createdByUid: x.createdByUid, createdByName: x.createdByName, createdAt: x.createdAt || S.now(), updatedAt: S.now()};
    S.set(S.doc(S.db, 'expenses', x.id), d).then(function () { items = items.filter(function (i) { return i.id !== x.id; }).concat([x]); drop(x.id); render(); })
      .catch(function () { errs[x.id] = 1; render(); });
  }
  function queue(x) { put('sfx-out-' + sid, out().filter(function (o) { return o.id !== x.id; }).concat([x])); send(x); render(); }

  var fab = h('button', 'sfx-fab', '💸 المصروفات'), back = h('div', 'sfx-back'), box = h('div', 'sfx-box');
  back.appendChild(box); back.hidden = true;
  box.innerHTML = '<div class="sfx-top"><b>المصروفات</b><button type="button" data-x>إغلاق</button></div><div class="sfx-cards"></div>' +
    '<form><input name="amount" type="number" min="0.01" step="0.01" placeholder="المبلغ" required>' +
    '<input name="description" maxlength="200" placeholder="الوصف" required>' +
    '<input name="takenBy" maxlength="60" placeholder="مين أخد الفلوس؟" list="sfx-names" required><datalist id="sfx-names"></datalist>' +
    '<input name="date" type="date" required><button>＋ إضافة مصروف</button></form><div class="sfx-list"></div>';
  var form = box.querySelector('form'), cards = box.querySelector('.sfx-cards'), list = box.querySelector('.sfx-list');
  function reset() { editing = null; form.reset(); form.date.value = day(); form.querySelector('button').textContent = '＋ إضافة مصروف'; }
  fab.onclick = function () { back.hidden = false; reset(); render(); };
  box.querySelector('[data-x]').onclick = function () { back.hidden = true; };
  form.onsubmit = function (e) {
    e.preventDefault();
    var a = +form.amount.value, ds = form.description.value.trim(), who = form.takenBy.value.trim();
    if (!(a > 0) || !ds || !who) return;
    if (editing && !navigator.onLine) return alert('التعديل محتاج نت');
    var o = editing || {id: S.doc(S.collection(S.db, 'expenses')).id, createdByUid: uid, createdByName: name.slice(0, 80)};
    queue(Object.assign({}, o, {amount: a, description: ds, takenBy: who, date: form.date.value}));
    reset();
  };
  function card(t, v, cls) { var c = h('div', 'sfx-card ' + (cls || '')); c.append(h('small', '', t), h('strong', '', v)); return c; }
  function row(x) {
    var r = h('div', 'sfx-row'), i = h('div');
    i.append(h('b', '', x.description), h('small', '', 'أخدها: ' + x.takenBy + ' · سجّلها: ' + (x.createdByName || '') + ' · ' + x.date +
      (errs[x.id] ? ' · ⚠️ اترفض، راجع الـ Rules' : out().some(function (o) { return o.id === x.id; }) ? ' · ⏳ لسه ما اتبعتش' : '')));
    r.append(i, h('strong', 'sfx-red', money(-x.amount)));
    return r;
  }
  function render() {
    if (!sid) return;
    var t = day(), l = all(), td = sum(l.filter(function (x) { return x.date === t; })), net = collected(t) - td;
    cards.replaceChildren(card('مصروفات النهارده', money(td), 'sfx-big'),
      card('مصروفات الشهر', money(sum(l.filter(function (x) { return x.date.slice(0, 7) === t.slice(0, 7); })))),
      card('صافي النهارده', money(net), net < 0 ? 'sfx-red' : ''));
    var names = box.querySelector('datalist'); names.replaceChildren();
    Array.from(new Set(l.map(function (x) { return x.takenBy; }))).forEach(function (n) { var o = h('option'); o.value = n; names.appendChild(o); });
    list.replaceChildren.apply(list, l.map(function (x) {
      var r = row(x);
      if (uid === sid) {
        var ed = h('button', '', 'تعديل'), del = h('button', '', '×');
        ed.onclick = function () {
          editing = x; form.amount.value = x.amount; form.description.value = x.description;
          form.takenBy.value = x.takenBy; form.date.value = x.date;
          form.querySelector('button').textContent = 'حفظ التعديل'; box.scrollTop = 0;
        };
        del.onclick = function () {
          if (!del.dataset.ok) { del.dataset.ok = 1; del.textContent = 'تأكيد الحذف؟'; return; }
          drop(x.id); items = items.filter(function (i) { return i.id !== x.id; });
          S.del(S.doc(S.db, 'expenses', x.id)).catch(function () { alert('الحذف اترفض'); }); render();
        };
        r.append(ed, del);
      }
      return r;
    }));
    report();
  }
  // يضيف مصروفات اليوم جوه كارت حركة التحصيل في التقارير
  function report() {
    var head = Array.from(document.querySelectorAll('h2,h3,h4')).find(function (e) { return e.textContent.indexOf('حركة التحصيل المالي') >= 0; });
    if (!head || !sid) return;
    var m = head.textContent.match(/(\d{2})-(\d{2})-(\d{4})/); if (!m) return;
    var d = m[3] + '-' + m[2] + '-' + m[1], l = all().filter(function (x) { return x.date === d; });
    var host = head.parentElement.parentElement, old = host.querySelector('.sfx-report');
    var key = d + '|' + collected(d) + '|' + JSON.stringify(l.map(function (x) { return [x.id, x.amount, x.description, x.takenBy]; }));
    if (old && old.dataset.key === key) return;
    if (old) old.remove();
    if (!l.length) return;
    var w = h('div', 'sfx-report'); w.dataset.key = key;
    var net = collected(d) - sum(l);
    w.append(h('b', '', 'المصروفات'));
    l.forEach(function (x) { w.appendChild(row(x)); });
    w.append(card('الصافي بعد المصروفات', money(net), net < 0 ? 'sfx-red' : ''));
    head.parentElement.after(w);
  }

  // يحط الزرار في القايمة الجانبية تحت التقارير، ولو مفيش قايمة يفضل زرار عايم
  var nav = null, icon = '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>';
  function place() {
    var rep = sid && Array.from(document.querySelectorAll('button')).find(function (b) {
      return b !== nav && (b.textContent.trim() || b.title || b.getAttribute('aria-label')) === 'التقارير' &&
        b.className.indexOf('flex-col') < 0 && b.getClientRects().length;
    });
    if (!rep) { if (nav) nav.remove(); nav = null; fab.hidden = false; return; }
    fab.hidden = true;
    var others = Array.from(rep.parentElement.children).filter(function (b) { return b !== nav && b.tagName === 'BUTTON'; });
    var idle = others.find(function (b) { return others.filter(function (o) { return o.className === b.className; }).length > 1; }) || rep;
    var key = idle.className + rep.innerHTML.length;
    if (nav && nav.dataset.key === key && rep.nextElementSibling === nav) return;
    if (nav) nav.remove();
    nav = rep.cloneNode(true); nav.className = idle.className; nav.dataset.key = key;
    var svg = nav.querySelector('svg'); if (svg) svg.innerHTML = icon;
    var walk = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode())) n.nodeValue = n.nodeValue.replace('التقارير', 'المصروفات');
    if (nav.title) nav.title = 'المصروفات';
    if (nav.hasAttribute('aria-label')) nav.setAttribute('aria-label', 'المصروفات');
    nav.onclick = fab.onclick;
    rep.after(nav);
  }

  function stop() { offs.forEach(function (f) { f(); }); offs = []; sid = null; items = []; paid = {p: [], w: []}; fab.remove(); if (nav) nav.remove(); nav = null; back.hidden = true; }
  function start(id) {
    if (sid === id) return;
    offs.splice(1).forEach(function (f) { f(); });
    sid = id; if (!id) { fab.remove(); back.hidden = true; return; }
    items = get('sfx-' + id) || []; paid = get('sfx-pay-' + id) || {p: [], w: []};
    document.body.append(fab, back); place(); window.onresize = place;
    function watch(ref, cb) { offs.push(S.on(S.query(ref, S.where('studioId', '==', sid)), cb, function (e) { console.warn('[sfx]', e.code); })); }
    watch(S.collection(S.db, 'expenses'), function (s) {
      if (s.metadata.fromCache) return;
      items = s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; });
      s.docs.forEach(function (d) { if (!d.metadata.hasPendingWrites) drop(d.id); });
      put('sfx-' + sid, items.map(function (x) { return Object.assign({}, x, {createdAt: null, updatedAt: null}); }));
      // الوقت الأصلي لازم يفضل في الذاكرة عشان التعديل
      render();
    });
    [['p', 'payments'], ['w', 'weddingPayments']].forEach(function (c) {
      watch(S.group(S.db, c[1]), function (s) {
        if (s.metadata.fromCache && s.empty) return;
        paid[c[0]] = s.docs.map(function (d) { var x = d.data(); return {paymentDate: x.paymentDate || (x.createdAt && day(x.createdAt.toDate())), appliedAmount: x.appliedAmount, amount: x.amount}; });
        put('sfx-pay-' + sid, paid); render();
      });
    });
    out().forEach(send); render();
  }
  function boot() {
    S = window.__sf;
    S.auth.onAuthStateChanged(function (u) {
      stop(); if (!u) return;
      uid = u.uid; name = u.displayName || u.email || '';
      var cached = get('sfx-me-' + uid); if (cached) { name = cached.name; }
      offs.push(S.on(S.doc(S.db, 'staffMemberships', uid), function (s) {
        if (s.metadata.fromCache && !s.exists()) { if (cached) start(cached.sid); return; }
        var m = s.exists() ? s.data() : null;
        name = m ? m.displayName : 'المدير';
        var id = m ? (m.isActive ? m.studioId : null) : uid;
        put('sfx-me-' + uid, {sid: id, name: name}); start(id);
      }));
    });
    var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { place(); report(); }, 200); }).observe(document.body, {childList: true, subtree: true});
  }
  var css = h('style');
  css.textContent = '.sfx-fab{position:fixed;left:16px;bottom:80px;z-index:40;background:#162032;color:#fff;padding:12px 18px;border-radius:999px;font-weight:700}' +
    '.sfx-fab[hidden]{display:none}.sfx-back{position:fixed;inset:0;z-index:60;background:#0f172a99;display:flex;align-items:center;justify-content:center;padding:12px}.sfx-back[hidden]{display:none}' +
    '.sfx-box{background:#fff;color:#0f172a;border-radius:20px;padding:20px;width:min(640px,100%);max-height:92vh;overflow:auto}' +
    '.sfx-top,.sfx-row{display:flex;gap:10px;align-items:center;justify-content:space-between}.sfx-row{border-bottom:1px solid #e2e8f0;padding:8px 0}.sfx-row>div{flex:1}' +
    '.sfx-row small{display:block;color:#64748b}.sfx-cards{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.sfx-card{flex:1;min-width:140px;border:1px solid #e2e8f0;border-radius:14px;padding:12px}' +
    '.sfx-card small{display:block}.sfx-card strong{font-size:20px}.sfx-big strong{font-size:30px}.sfx-red,.sfx-red strong{color:#dc2626}' +
    '.sfx-box form{display:grid;gap:8px}.sfx-box input{border:1px solid #cbd5e1;border-radius:12px;padding:10px}.sfx-box form button{background:#2563eb;color:#fff;border-radius:12px;padding:11px}' +
    '.sfx-box button{cursor:pointer}.sfx-row button:hover{color:#dc2626}.sfx-report{margin:10px 0;color:#0f172a}';
  document.head.appendChild(css);
  var wait = setInterval(function () { if (window.__sf) { clearInterval(wait); boot(); } }, 100);
})();
