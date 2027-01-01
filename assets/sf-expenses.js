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
    var by = {}; orders.concat(weds).forEach(function (o) { by[o.id] = o; });
    return paid.p.concat(paid.w).filter(function (p) {
      var o = by[p.orderId || p.weddingId];
      return o && !/طريقة الدفع: تحويل/.test(o.notes || '');
    }).reduce(function (s, x) {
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
  // تعديل كروت الرئيسية والتقارير من غير ما نغيّر عناصر البرنامج نفسها (بنخفيها ونحط بدالها)
  var orders = [], weds = [], ready = false, rows = [], view = h('div', 'sfx-back'), vbox = h('div', 'sfx-box'), pageDay = day();
  view.appendChild(vbox); view.hidden = true;
  view.onclick = function (e) { if (e.target === view) view.hidden = true; };
  var clean = function (s) { return (s || '').replace(/[\u064B-\u0652]/g, '').trim(); };
  var num = function (e) { return parseFloat(e.textContent.replace(/[^\d.\-]/g, '')) || 0; };
  function labelled(text) {
    return Array.from(document.querySelectorAll('p,span,div,h3,h4')).find(function (e) {
      return !e.children.length && !e.closest('.sfx-back,.sfx-own') && clean(e.textContent) === clean(text);
    });
  }
  function own(parent, after, key, build) {
    var old = parent.querySelector(':scope > .sfx-own');
    if (old && old.dataset.key === key) return;
    if (old) old.remove();
    var w = h('div', 'sfx-own'); w.dataset.key = key; build(w);
    if (after) after.after(w); else parent.appendChild(w);
  }
  function minus(valueEl, exp, cls) {
    var card = valueEl.parentElement, net = num(valueEl) - exp;
    if (!exp) { var o = card.querySelector(':scope > .sfx-own'); if (o) o.remove(); valueEl.classList.remove('sfx-hide'); return; }
    valueEl.classList.add('sfx-hide');
    own(card, valueEl, net + '|' + exp, function (w) {
      var v = h('div', valueEl.className.replace('sfx-hide', ''), money(net)); if (net < 0) v.classList.add('sfx-red');
      w.append(v, h('small', 'sfx-red', money(-exp) + ' مصروفات'));
    });
  }
  function dateIn(t) {
    var m = t.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
    m = t.match(/(\d{2})-(\d{2})-(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null;
  }
  function transfers(d) {
    var by = {}; orders.concat(weds).forEach(function (o) { by[o.id] = o; });
    return paid.p.concat(paid.w).filter(function (p) {
      var o = by[p.orderId || p.weddingId];
      return p.paymentDate === d && o && /طريقة الدفع: تحويل/.test(o.notes || '');
    }).map(function (p) {
      var o = by[p.orderId || p.weddingId], how = (o.notes.match(/طريقة الدفع: تحويل - ([^|\n]+)/) || [])[1];
      return {title: o.clientName || o.groomName, sub: (o.receiptNumber || o.bookingNumber || '') + (how ? ' · ' + how.trim() : ''),
        amount: +(p.appliedAmount != null ? p.appliedAmount : p.amount) || 0};
    });
  }
  // كروت الرئيسية: على التاريخ المختار بس
  function homeCards() {
    var intro = Array.from(document.querySelectorAll('p')).find(function (e) { return e.textContent.indexOf('ملخص شغل اليوم') >= 0; });
    var lb = labelled('إجمالي حساب اليوم'); if (!intro || !lb || !ready) return;
    var d = dateIn(intro.textContent); if (!d) return;
    pageDay = d;
    var card = lb.parentElement, grid = card.parentElement;
    var exp = sum(all().filter(function (x) { return x.date === d; })), net = collected(d) - exp;
    Array.from(card.children).forEach(function (k) { if (k !== lb && !k.classList.contains('sfx-own')) k.classList.add('sfx-hide'); });
    card.dataset.sfx = 'paid';
    own(card, lb, net + '|' + exp, function (w) {
      w.appendChild(h('div', 'sfx-num' + (net < 0 ? ' sfx-red' : ''), money(net)));
      if (exp) w.appendChild(h('small', 'sfx-red', money(-exp) + ' مصروفات'));
    });
    var t = sum(transfers(d)), tc = grid.querySelector(':scope > .sfx-tr');
    if (!tc) {
      tc = h('div', card.className + ' sfx-tr'); tc.dataset.sfx = 'transfer';
      tc.append(h('span', lb.className, 'تحويل'), h('div', 'sfx-num'), h('small', '', 'كاش وانستا'));
      grid.insertBefore(tc, card); grid.classList.add('sfx-five');
    }
    var v = tc.children[1]; if (v.textContent !== money(t)) v.textContent = money(t);
  }
  function report() {
    if (!sid) return;
    var head = Array.from(document.querySelectorAll('h2,h3,h4')).find(function (e) { return e.textContent.indexOf('حركة التحصيل المالي') >= 0; });
    var m = head && dateIn(head.textContent);
    homeCards();
    if (!m) return;
    pageDay = m;
    var l = all().filter(function (x) { return x.date === pageDay; }), exp = sum(l);
    [['إجمالي العملاء', 'clients'], ['إجمالي طلبات التصوير', 'reg'], ['الطلبات التي تم تصويرها', 'shot'],
      ['المحصّل خلال اليوم', 'paid'], ['المتبقي على العملاء', 'due'], ['إجمالي قيمة الطلبات', 'exp']].forEach(function (c) {
      var lb = labelled(c[0]); if (!lb) return;
      var card = lb.parentElement; card.dataset.sfx = c[1];
      if (c[1] === 'paid' && lb.nextElementSibling) minus(lb.nextElementSibling, exp);
      if (c[1] === 'exp') {
        Array.from(card.children).forEach(function (k) { if (!k.classList.contains('sfx-own')) k.classList.add('sfx-hide'); });
        own(card, null, String(exp), function (w) {
          w.append(h('div', lb.className.replace('sfx-hide', ''), 'المصروفات'), h('div', 'sfx-num sfx-red', money(exp)), h('small', '', l.length + ' مصروف'));
        });
      }
    });
    var box2 = head; while (box2.parentElement && String(box2.className).indexOf('rounded') < 0) box2 = box2.parentElement;
    var header = Array.from(box2.children).find(function (k) { return k.contains(head); });
    var body = header && header.nextElementSibling; if (!body) return;
    var total = Array.from(header.querySelectorAll('span,div,p,strong')).find(function (e) { return !e.children.length && !e.closest('.sfx-own') && e.textContent.indexOf('ج') >= 0; });
    if (total) minus(total, exp);
    if (/^P$/.test(body.tagName)) body.classList.toggle('sfx-hide', !!l.length);
    var host = /^P$/.test(body.tagName) ? box2 : body;
    var key = pageDay + JSON.stringify(l.map(function (x) { return [x.id, x.amount, x.description, x.takenBy]; }));
    own(host, host === box2 ? header : null, key, function (w) { l.forEach(function (x) { w.appendChild(row(x)); }); });
    var mine = host.querySelector(':scope > .sfx-own'); if (mine && host.firstChild !== mine && host !== box2) host.prepend(mine);
  }

  function entries(type) {
    var d = pageDay, byId = {}; orders.forEach(function (o) { byId[o.id] = o; });
    var pays = paid.p.concat(paid.w).filter(function (p) { return p.paymentDate === d; });
    var name = function (o, id) { return o ? o.clientName : 'طلب محذوف ' + String(id || '').slice(-6); };
    var line = function (o, amount, note) { return {title: o.clientName, sub: o.receiptNumber + (note ? ' · ' + note : ''), amount: amount}; };
    var reg = orders.filter(function (o) { return o.orderDate === d; });
    var shot = orders.filter(function (o) { return (o.shootDate || o.orderDate) === d; });
    if (type === 'transfer') return transfers(d);
    if (type === 'reg') return reg.map(function (o) { return line(o, o.totalPrice); });
    if (type === 'shot') return shot.map(function (o) { return line(o, o.totalPrice); });
    if (type === 'due') return reg.concat(shot.filter(function (o) { return reg.indexOf(o) < 0; }))
      .filter(function (o) { return o.remainingAmount > 0; }).map(function (o) { return line(o, o.remainingAmount, 'باقي'); });
    var ex = all().filter(function (x) { return x.date === d; }).map(function (x) { return {title: x.description, sub: 'أخدها: ' + x.takenBy, amount: -x.amount}; });
    if (type === 'exp') return ex;
    if (type === 'paid') return pays.map(function (p) {
      var id = p.orderId || p.weddingId, o = byId[id];
      return {title: p.weddingId ? 'حجز عرسان' : name(o, id), sub: o ? o.receiptNumber : '', amount: +(p.appliedAmount != null ? p.appliedAmount : p.amount)};
    }).concat(ex);
    var seen = {}; reg.concat(shot).forEach(function (o) { seen[o.id] = 1; }); pays.forEach(function (p) { if (p.orderId) seen[p.orderId] = 1; });
    return Object.keys(seen).map(function (id) { return {title: name(byId[id], id), sub: byId[id] ? byId[id].receiptNumber : ''}; });
  }
  var titles = {transfer: 'التحويلات', clients: 'عملاء اليوم', reg: 'طلبات التصوير', shot: 'الطلبات اللي اتصورت', paid: 'المحصّل والمصروفات', due: 'المتبقي على العملاء', exp: 'المصروفات'};
  function open(type) {
    var l = entries(type), x = h('button', '', 'إغلاق'), top = h('div', 'sfx-top'), q = h('input'), box3 = h('div');
    x.onclick = function () { view.hidden = true; };
    top.append(h('b', '', titles[type] + ' (' + l.length + ') · ' + pageDay), x);
    q.placeholder = 'بحث بالاسم أو رقم الطلب'; q.className = 'sfx-q';
    function draw() {
      var f = l.filter(function (i) { return (i.title + ' ' + i.sub).indexOf(q.value.trim()) >= 0; });
      box3.replaceChildren.apply(box3, f.map(function (i) {
        var r = h('div', 'sfx-row'), t = h('div'); t.append(h('b', '', i.title), h('small', '', i.sub)); r.appendChild(t);
        if (i.amount != null) r.appendChild(h('strong', i.amount < 0 ? 'sfx-red' : '', money(i.amount)));
        return r;
      }));
      if (!f.length) box3.appendChild(h('p', '', 'مفيش حاجة'));
    }
    q.oninput = draw; vbox.replaceChildren(top, q, box3); draw(); view.hidden = false;
  }
  document.addEventListener('click', function (e) { var c = e.target.closest('[data-sfx]'); if (c && sid) open(c.dataset.sfx); });

  // يحط الزرار في القايمة الجانبية تحت التقارير، ولو مفيش قايمة يفضل زرار عايم
  var nav = null, icon = '<path d="M12 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01M19 22v-6M16 19l3-3 3 3"/>';
  function place() {
    // التقارير متشالة من كل القوايم
    Array.from(document.querySelectorAll('#root button')).forEach(function (b) {
      if (b !== nav && (b.textContent.trim() || b.title || b.getAttribute('aria-label')) === 'التقارير') b.setAttribute('data-sfx-rep', '');
    });
    var rep = sid && Array.from(document.querySelectorAll('button')).find(function (b) {
      return b !== nav && (b.textContent.trim() || b.title || b.getAttribute('aria-label')) === 'التقارير' &&
        b.className.indexOf('flex-col') < 0 && b.parentElement.getClientRects().length;
    });
    if (!rep) { if (nav) nav.remove(); nav = null; fab.hidden = false; return; }
    fab.hidden = true;
    var others = Array.from(rep.parentElement.children).filter(function (b) { return b !== nav && b.tagName === 'BUTTON'; });
    var idle = others.find(function (b) { return others.filter(function (o) { return o.className === b.className; }).length > 1; }) || rep;
    var key = idle.className + rep.innerHTML.length;
    if (nav && nav.dataset.key === key && rep.nextElementSibling === nav) return;
    if (nav) nav.remove();
    nav = rep.cloneNode(true); nav.removeAttribute('data-sfx-rep'); nav.className = idle.className; nav.dataset.key = key;
    var svg = nav.querySelector('svg'); if (svg) svg.innerHTML = icon;
    var walk = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode())) n.nodeValue = n.nodeValue.replace('التقارير', 'المصروفات');
    if (nav.title) nav.title = 'المصروفات';
    if (nav.hasAttribute('aria-label')) nav.setAttribute('aria-label', 'المصروفات');
    nav.onclick = fab.onclick;
    rep.after(nav);
  }

  function stop() { offs.forEach(function (f) { f(); }); offs = []; sid = null; items = []; orders = []; weds = []; ready = false; view.hidden = true; paid = {p: [], w: []}; fab.remove(); if (nav) nav.remove(); nav = null; back.hidden = true; }
  function start(id) {
    if (sid === id) return;
    offs.splice(1).forEach(function (f) { f(); });
    sid = id; if (!id) { fab.remove(); back.hidden = true; return; }
    items = get('sfx-' + id) || []; paid = get('sfx-pay-' + id) || {p: [], w: []};
    orders = get('sfx-orders-' + id) || []; weds = []; ready = !!get('sfx-pay-' + id); document.body.append(fab, back, view); place(); window.onresize = place;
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
        paid[c[0]] = s.docs.map(function (d) { var x = d.data(); return {orderId: x.orderId, weddingId: x.weddingId, paymentDate: x.paymentDate || (x.createdAt && day(x.createdAt.toDate())), appliedAmount: x.appliedAmount, amount: x.amount}; });
        put('sfx-pay-' + sid, paid); if (c[0] === 'p') ready = true; render();
      });
    });
    offs.push(S.on(S.query(S.collection(S.db, 'orders'), S.where('ownerId', '==', sid)), function (s) {
      if (s.metadata.fromCache && s.empty) return;
      orders = s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); put('sfx-orders-' + sid, orders); report();
    }, function (e) { console.warn('[sfx]', e.code); }));
    offs.push(S.on(S.query(S.collection(S.db, 'weddings'), S.where('ownerId', '==', sid)), function (s) {
      weds = s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); report();
    }, function (e) { console.warn('[sfx]', e.code); }));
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
    var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { place(); report(); }, 200); }).observe(document.body, {childList: true, subtree: true, characterData: true});
  }
  var css = h('style');
  css.textContent = '.sfx-hide,[data-sfx-rep]{display:none!important}[data-sfx]{cursor:pointer}.sfx-num{font-size:28px;font-weight:700}.sfx-own small{display:block}.sfx-q{width:100%;margin:10px 0}' +
    '.sfx-fab{position:fixed;left:16px;bottom:80px;z-index:40;background:#162032;color:#fff;padding:12px 18px;border-radius:999px;font-weight:700}' +
    '.sfx-fab[hidden]{display:none}.sfx-back{position:fixed;inset:0;z-index:60;background:#0f172a99;display:flex;align-items:center;justify-content:center;padding:12px}.sfx-back[hidden]{display:none}' +
    '.sfx-box{background:#fff;color:#0f172a;border-radius:20px;padding:20px;width:min(640px,100%);max-height:92vh;overflow:auto}' +
    '.sfx-top,.sfx-row{display:flex;gap:10px;align-items:center;justify-content:space-between}.sfx-row{border-bottom:1px solid #e2e8f0;padding:8px 0}.sfx-row>div{flex:1}' +
    '.sfx-row small{display:block;color:#64748b}.sfx-cards{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.sfx-card{flex:1;min-width:140px;border:1px solid #e2e8f0;border-radius:14px;padding:12px}' +
    '.sfx-card small{display:block}.sfx-card strong{font-size:20px}.sfx-big strong{font-size:30px}.sfx-red,.sfx-red strong{color:#dc2626}' +
    '.sfx-box form{display:grid;gap:8px}.sfx-box input{border:1px solid #cbd5e1;border-radius:12px;padding:10px}.sfx-box form button{background:#2563eb;color:#fff;border-radius:12px;padding:11px}' +
    '.sfx-box button{cursor:pointer}@media(min-width:1024px){.sfx-five{grid-template-columns:repeat(5,minmax(0,1fr))!important}}.sfx-tr .sfx-num{margin-top:8px}.sfx-row button:hover{color:#dc2626}.sfx-report{margin:10px 0;color:#0f172a}';
  document.head.appendChild(css);
  var wait = setInterval(function () { if (window.__sf) { clearInterval(wait); boot(); } }, 100);
})();
