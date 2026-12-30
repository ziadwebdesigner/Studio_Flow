(function () {
  var TAG = 'طريقة الدفع: ';
  function load(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (_) { return []; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} push(); }
  // مزامنة الاختصارات بين الأجهزة
  var KEYS = ['sf-cash-options', 'sf-desc-shortcuts', 'sf-receivers', 'sf-wa-templates'], ref = null, off = [];
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function push() {
    if (!ref) return;
    var d = {};
    KEYS.forEach(function (k) { d[k] = load(k); });
    window.__sf.set(ref, d).catch(function () { toast('المزامنة اترفضت، راجع الـ Rules'); });
  }
  function sync(uid) {
    var S = window.__sf;
    off.push(S.on(S.doc(S.db, 'staffMemberships', uid), function (m) {
      if (m.metadata.fromCache && !m.exists()) return;
      var id = m.exists() ? (m.data().isActive ? m.data().studioId : null) : uid;
      if (!id || ref) return;
      off.push(S.on(S.query(S.collection(S.db, 'orders'), S.where('ownerId', '==', id)), function (q) {
        orders = q.docs.map(function (d) { return d.data(); });
      }, function () {}));
      off.push(S.on(S.doc(S.db, 'studioProfiles', id), function (d) { studio = d.exists() ? d.data().studioName : ''; }, function () {}));
      ref = S.doc(S.db, 'studioShortcuts', id);
      off.push(S.on(ref, function (d) {
        if (d.metadata.fromCache && !d.exists()) return;
        // أول مرة على الجهاز: ندمج اختصاراته مع اللي على النت
        var data = d.exists() ? d.data() : {}, first = !load('sf-synced-' + id).length;
        KEYS.forEach(function (k) {
          var list = (data[k] || []).slice();
          if (first) load(k).forEach(function (x) { if (list.indexOf(x) < 0) list.push(x); });
          keep(k, list);
        });
        if (first) { keep('sf-synced-' + id, [1]); push(); }
        document.dispatchEvent(new Event('sf-sync'));
      }, function () { toast('المزامنة اترفضت، راجع الـ Rules'); }));
    }));
  }
  var wait = setInterval(function () {
    if (!window.__sf) return;
    clearInterval(wait);
    window.__sf.auth.onAuthStateChanged(function (u) {
      off.forEach(function (f) { f(); }); off = []; ref = null;
      if (u) sync(u.uid);
    });
  }, 100);
  function label(x) { return x.split('|')[0]; }
  function write(el, text) {
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text.slice(0, el.maxLength > 0 ? el.maxLength : 1000));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function btn(text, cls, click) {
    var b = el('button', 'sf-btn ' + (cls || ''), text);
    b.type = 'button';
    b.onclick = click;
    return b;
  }
  function toast(text) {
    var t = el('div', 'sf-toast', text);
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  // نافذة إدارة الاختصارات لمكان واحد
  function manage(key, title, done) {
    var back = el('div', 'sf-back'), panel = el('div', 'sf-panel');
    var input = el('input', 'sf-input'), list = el('div', 'sf-row sf-list');
    var picked = [], editing = null, priced = key === 'sf-desc-shortcuts';
    var price = el('input', 'sf-input');
    price.type = 'number'; price.min = '0'; price.placeholder = 'السعر';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', title);
    input.maxLength = 60;
    function close() { back.remove(); done(); }
    function reset() { picked = []; editing = null; input.value = ''; price.value = ''; draw(); }
    function submit() {
      var name = input.value.trim(), items = load(key);
      if (!name) return input.focus();
      name = name.split('|').join(' ');
      if (priced && price.value) name += '|' + price.value;
      if (name !== editing && items.indexOf(name) >= 0) return toast('الاختصار موجود بالفعل');
      if (editing) items[items.indexOf(editing)] = name; else items.push(name);
      save(key, items);
      toast(editing ? 'تم التعديل' : 'تمت الإضافة');
      reset();
    }
    var add = btn('إضافة', 'sf-on', submit);
    var edit = btn('تعديل', '', function () {
      editing = picked[0];
      input.value = editing.split('|')[0];
      price.value = editing.split('|')[1] || '';
      add.textContent = 'حفظ';
      input.focus();
    });
    var del = btn('حذف', 'sf-del', function () {
      // تأكيد بضغطة تانية على نفس الزر
      if (!del.dataset.ok) { del.dataset.ok = '1'; del.textContent = 'تأكيد حذف ' + picked.length + '؟'; return; }
      save(key, load(key).filter(function (x) { return picked.indexOf(x) < 0; }));
      toast('تم الحذف');
      reset();
    });
    function draw() {
      list.textContent = '';
      var items = load(key);
      if (!items.length) list.appendChild(el('p', 'sf-empty', 'مفيش اختصارات لسه. اكتب أول واحد فوق.'));
      items.forEach(function (name) {
        var on = picked.indexOf(name) >= 0;
        var b = btn(label(name), on ? 'sf-on' : '', function () {
          if (on) picked.splice(picked.indexOf(name), 1); else picked.push(name);
          editing = null; input.value = ''; draw();
        });
        b.setAttribute('aria-pressed', on);
        list.appendChild(b);
      });
      add.textContent = 'إضافة';
      edit.disabled = picked.length !== 1;
      del.disabled = !picked.length;
      del.textContent = 'حذف';
      delete del.dataset.ok;
    }
    input.placeholder = priced ? 'الوصف' : key === 'sf-receivers' ? 'اسم جديد' : 'اختصار جديد';
    input.onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    };
    back.onclick = function (e) { e.stopPropagation(); if (e.target === back) close(); };
    back.onkeydown = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    var top = el('div', 'sf-line'), head = el('div', 'sf-line'), foot = el('div', 'sf-line sf-foot');
    head.appendChild(el('strong', 'sf-title', title));
    head.appendChild(btn('إغلاق', '', close));
    top.appendChild(input); if (priced) top.appendChild(price); top.appendChild(add);
    foot.appendChild(edit); foot.appendChild(del);
    [head, top, list, foot].forEach(function (n) { panel.appendChild(n); });
    back.appendChild(panel);
    document.body.appendChild(back);
    draw();
    input.focus();
  }

  function chips(box, key, title, isOn, pick, redraw) {
    load(key).forEach(function (name) {
      box.appendChild(btn(label(name), isOn(name) ? 'sf-on' : '', function () { pick(name); }));
    });
    box.appendChild(btn('⚙️ إدارة الاختصارات', 'sf-manage', function () { manage(key, title, redraw); }));
  }

  function payment(notes, after) {
    var SEP = notes.tagName === 'TEXTAREA' ? '\n' : ' | ';
    var box = el('div', 'sf-pay');
    // قبل حالة الحجز، ولو مش موجودة يتحط عند الملاحظات
    var status = Array.prototype.filter.call((notes.form || document).querySelectorAll('span'), function (x) {
      return x.textContent === 'حالة الحجز';
    })[0];
    if (after) after.parentElement.insertBefore(box, after.nextSibling);
    else if (status) status.parentElement.parentElement.insertBefore(box, status.parentElement);
    else notes.parentElement.appendChild(box);
    function current() {
      var line = notes.value.split(SEP).filter(function (l) { return l.indexOf(TAG) === 0; })[0];
      return line ? line.slice(TAG.length).split(' - ') : [];
    }
    var type = current()[0] || '';
    function set(value) {
      var rest = notes.value.split(SEP).filter(function (l) { return l && l.indexOf(TAG) !== 0; }).join(SEP);
      write(notes, TAG + value + (rest ? SEP + rest : ''));
      draw();
    }
    function draw() {
      var sub = current().slice(1).join(' - ');
      box.textContent = '';
      box.appendChild(el('span', 'sf-title', 'طريقة الدفع'));
      var main = el('div', 'sf-two');
      [['استلام نقدي', '💵 نقدي'], ['تحويل', '📲 تحويل']].forEach(function (t) {
        main.appendChild(btn(t[1], 'sf-big ' + (type === t[0] ? 'sf-on' : ''), function () { type = t[0]; set(type); }));
      });
      box.appendChild(main);
      var second = el('div', 'sf-row');
      if (type === 'تحويل') {
        ['كاش', 'انستا'].forEach(function (s) {
          second.appendChild(btn(s, sub === s ? 'sf-on' : '', function () { set(type + ' - ' + s); }));
        });
      } else if (type === 'استلام نقدي') {
        chips(second, 'sf-cash-options', 'اختصارات النقدي', function (n) { return sub === n; },
          function (n) { set(type + ' - ' + n); }, draw);
      }
      box.appendChild(second);
    }
    document.addEventListener('sf-sync', draw);
    draw();
  }

  function shortcuts(input) {
    var box = el('div', 'sf-row');
    input.parentElement.appendChild(box);
    function draw() {
      box.textContent = '';
      chips(box, 'sf-desc-shortcuts', 'اختصارات الوصف', function () { return false; }, function (n) {
        var parts = input.value.trim() ? input.value.trim().split('، ') : [];
        var text = n.split('|')[0], cost = +n.split('|')[1] || 0, total = input.form.querySelector('input[type="number"]');
        if (parts.indexOf(text) >= 0) return;
        parts.push(text);
        write(input, parts.join('، '));
        if (cost && total) write(total, String((+total.value || 0) + cost));
      }, draw);
    }
    document.addEventListener('sf-sync', draw);
    draw();
  }


  // رسائل واتساب مربوطة ببيانات العميل
  var orders = [], studio = '';
  var VARS = {'الاسم': 'clientName', 'رقم_الإيصال': 'receiptNumber', 'السعر': 'totalPrice', 'المدفوع': 'paidAmount', 'الباقي': 'remainingAmount', 'الوصف': 'description', 'موعد_التسليم': 'deliveryDate', 'اسم_الاستوديو': ''};
  function fill(t, o) {
    return t.replace(/\{([^}]+)\}/g, function (all, k) {
      if (!(k in VARS)) return all;
      var v = k === 'اسم_الاستوديو' ? studio : o[VARS[k]];
      return v == null ? '' : String(v);
    });
  }
  function message(o, url) {
    var back = el('div', 'sf-back'), panel = el('div', 'sf-panel'), head = el('div', 'sf-line'), list = el('div', 'sf-msgs');
    var body = el('textarea', 'sf-input sf-area'), editing = -1, K = 'sf-wa-templates';
    body.placeholder = 'اكتب الرسالة هنا...'; body.maxLength = 600;
    // الرسايل القديمة كان أول سطر فيها اسم الاختصار
    function textOf(t) { return t.charAt(0) === '\u0002' ? t.slice(1) : t.split('\n').slice(1).join('\n'); }
    function grow() { body.style.height = 'auto'; body.style.height = body.scrollHeight + 2 + 'px'; }
    body.oninput = grow;
    // اسم العميل بيتحط في أول الرسالة لوحده
    function send(t) {
      var m = (t.indexOf('{الاسم}') < 0 ? 'أهلًا ' + o.clientName + '،\n' : '') + fill(t, o);
      window.open(url.split('?')[0] + '?text=' + encodeURIComponent(m), '_blank', 'noopener');
      back.remove();
    }
    function draw() {
      list.textContent = '';
      load(K).forEach(function (t, i) {
        var row = el('div', 'sf-msg');
        var del = btn('×', 'sf-del', function () {
          if (!del.dataset.ok) { del.dataset.ok = '1'; del.textContent = 'تأكيد؟'; return; }
          var a = load(K); a.splice(i, 1); save(K, a); editing = -1; body.value = ''; draw();
        });
        row.append(btn(textOf(t), 'sf-send', function () { send(textOf(t)); }),
          btn('✎', '', function () { editing = i; body.value = textOf(t); grow(); body.focus(); }), del);
        list.appendChild(row);
      });
    }
    head.append(el('strong', 'sf-title', 'رسالة لـ ' + o.clientName), btn('إغلاق', '', function () { back.remove(); }));
    var keep = btn('💾 حفظ الرسالة', '', function () {
      var t = body.value.trim(), a = load(K);
      if (!t) return body.focus();
      if (editing < 0) a.push('\u0002' + t); else a[editing] = '\u0002' + t;
      save(K, a); editing = -1; body.value = ''; grow(); draw();
    });
    var go = btn('📲 إرسال', 'sf-on', function () { var t = body.value.trim(); if (!t) return body.focus(); send(t); });
    var foot = el('div', 'sf-line sf-foot'); foot.append(go, keep);
    back.onclick = function (e) { if (e.target === back) back.remove(); };
    var vars = el('div', 'sf-row');
    ['الاسم', 'الوصف', 'السعر', 'المدفوع', 'الباقي'].forEach(function (k) {
      vars.appendChild(btn('＋ ' + k, '', function () { body.setRangeText('{' + k + '}', body.selectionStart, body.selectionEnd, 'end'); grow(); body.focus(); }));
    });
    panel.append(head, list, body, vars, foot); back.appendChild(panel); document.body.appendChild(back); draw();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if (!a || a.textContent.indexOf('واتساب الاستوديو') >= 0) return;
    var n = a, m = null;
    while (n && n !== document.body && !(m = n.textContent.match(/ST-\d{6}-[A-Z0-9]+/i))) n = n.parentElement;
    var tel = function (x) { return String(x || '').replace(/\D/g, '').slice(-10); };
    var num = tel(a.href.split('?')[0]);
    var o = orders.filter(function (x) { return m && x.receiptNumber === m[0]; })[0] ||
      orders.filter(function (x) { return tel(x.phone) === num; }).sort(function (x, y) { return String(y.orderDate).localeCompare(String(x.orderDate)); })[0];
    if (!o) {
      // الطلب لسه ما وصلش: نفتح النافذة برضه باسم العميل من الكارت
      var card = a.closest('article, tr, li'), h = card && card.querySelector('h3, h4');
      o = { clientName: h ? h.textContent.trim() : '' };
    }
    e.preventDefault(); e.stopPropagation(); message(o, a.href);
  }, true);


  // القائمة الجانبية على الموبايل
  function menu() {
    var aside = document.querySelector('#root aside'), head = aside && aside.parentElement.querySelector('header.lg\\:hidden');
    if (!head || head.querySelector('.sf-burger')) return;
    var b = btn('☰', 'sf-burger', function (e) { e.stopPropagation(); document.body.classList.toggle('sf-open'); });
    b.setAttribute('aria-label', 'القائمة');
    head.insertBefore(b, head.firstChild);
  }
  document.addEventListener('click', function (e) {
    if (!document.body.classList.contains('sf-open')) return;
    var aside = document.querySelector('#root aside');
    if (!aside || !aside.contains(e.target) || e.target.closest('button')) document.body.classList.remove('sf-open');
  });

  var css = '.sf-msgs{display:flex;flex-direction:column;gap:8px}.sf-msg{display:flex;gap:6px;align-items:stretch}.sf-msg .sf-send{flex:1;text-align:right;white-space:pre-wrap;line-height:1.7;padding:10px 12px}' +
    '.sf-panel{overflow-y:auto}#root article{padding:12px!important}#root article h3{font-size:15px}#root article button,#root article a{height:32px}#root article [class*="min-h-"]{min-height:0}#root article [class*="mt-3"]{margin-top:8px}@media(min-width:1280px){#root div[class*="xl:grid-cols-3"]:has(article){grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}}' +
    '.sf-area{flex:none;min-height:110px;padding:10px 12px;font-size:16px;line-height:1.7;resize:none;overflow:hidden}.sf-panel>*{flex-shrink:0}.sf-new .sf-row{margin:0}.sf-new{display:flex;flex-direction:column;gap:8px}.sf-new[hidden]{display:none}.sf-new .sf-input:not(.sf-area){flex:none}.sf-short{max-height:140px;overflow-y:auto;margin:0}.sf-tpl{display:inline-flex;gap:2px}' +
    '.sf-btn{min-height:36px;padding:6px 14px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:13px;font-weight:600;cursor:pointer}' +
    '.sf-btn.sf-on{background:#2563eb;border-color:#2563eb;color:#fff}.sf-btn:disabled{opacity:.4;cursor:default}' +
    '.sf-del:enabled:hover,.sf-del[data-ok]{background:#dc2626;border-color:#dc2626;color:#fff}.sf-manage{border-style:dashed;color:#2563eb}' +
    '.sf-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.sf-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.sf-big{min-height:48px;font-size:15px}' +
    '.sf-title{display:block;font-size:13px;font-weight:700;color:#1e293b}' +
    '.sf-back{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center}' +
    '.sf-panel{direction:rtl;background:#fff;width:min(440px,100%);max-height:80vh;display:flex;flex-direction:column;gap:12px;padding:16px;border-radius:16px}' +
    '.sf-line{display:flex;gap:8px;align-items:center;justify-content:space-between}.sf-foot>*{flex:1}' +
    '.sf-input{flex:1;min-width:0;height:44px;padding:0 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:16px;color:#0f172a}' +
    '.sf-list{overflow-y:auto;min-height:60px;margin:0;align-content:flex-start}.sf-empty{font-size:13px;color:#64748b}' +
    '.sf-toast{position:fixed;z-index:10000;top:16px;left:50%;transform:translateX(-50%);background:#162032;color:#fff;padding:10px 18px;border-radius:12px;font-size:13px;white-space:nowrap}' +
    '.sf-burger{background:transparent;color:#fff;border-color:#475569;font-size:20px}' +
    '@media(min-width:1024px){.sf-burger{display:none}' +
    '#root aside{width:72px!important;overflow:hidden;z-index:50;transition:width .2s,margin .2s}' +
    '#root aside:hover,#root aside:has(:focus-visible){width:256px!important;margin-inline-end:-184px}' +
    '#root aside:not(:hover):not(:has(:focus-visible)) :is(nav button>span>span,nav button>span+span,div.truncate,button>span,div:first-child>button){display:none}' +
    '#root aside:not(:hover):not(:has(:focus-visible)) nav{padding-inline:10px}#root aside:not(:hover):not(:has(:focus-visible)) nav button{justify-content:center}' +
    '#root aside:not(:hover):not(:has(:focus-visible)) nav button>span:first-child{display:flex}}' +
    '@media(max-width:1023px){body.sf-open #root aside{display:flex!important;flex-direction:column;overflow-y:auto;position:fixed;top:0;bottom:0;right:0;height:100%;width:264px;z-index:1000;box-shadow:0 0 0 100vmax rgba(15,23,42,.55)}' +
    '#root nav.fixed.bottom-0{display:none}.sf-btn{min-height:44px}.sf-back{align-items:flex-end}.sf-panel{width:100%;border-radius:18px 18px 0 0}}';
  document.head.appendChild(el('style', '', css));

  function scan() {
    menu();
    document.querySelectorAll('input[type="number"]:not([inputmode])').forEach(function (i) { i.setAttribute('inputmode', 'decimal'); });
    var notes = document.getElementById('wb-notes');
    if (notes && !notes.dataset.sf) { notes.dataset.sf = '1'; payment(notes); }
    var desc = document.querySelector('input[placeholder^="مثال: صور خطوبة"]');
    if (desc && !desc.dataset.sf) {
      desc.dataset.sf = '1'; shortcuts(desc);
      var paid = desc.form.querySelectorAll('input[type="number"]')[1];
      var more = desc.form.querySelector('input[placeholder^="ملاحظات إضافية"]');
      if (more && paid) {
        payment(more, paid.parentElement.parentElement);
        // الملاحظات مخفية بس لسه موجودة عشان طريقة الدفع بتتحفظ فيها
        more.style.display = 'none';
        var lb = more.previousElementSibling;
        if (lb && lb.textContent.indexOf('ملاحظات') >= 0) lb.style.display = 'none';
      }
    }
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
