(function () {
  var TAG = 'طريقة الدفع: ';
  function load(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (_) { return []; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function write(el, text) {
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text.slice(0, el.maxLength > 0 ? el.maxLength : 1000));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function btn(text, on, click) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = 'padding:6px 12px;border-radius:10px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid ' +
      (on ? '#2563eb;background:#2563eb;color:#fff' : '#cbd5e1;background:#fff;color:#334155');
    b.onclick = click;
    return b;
  }
  function row() {
    var d = document.createElement('div');
    d.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px';
    return d;
  }
  // قائمة اختيارات يضيفها المستخدم: ضغطة تختار، و × تحذف
  function custom(box, key, addLabel, isOn, pick, redraw) {
    load(key).forEach(function (name) {
      var wrap = document.createElement('span');
      wrap.style.cssText = 'display:inline-flex;gap:2px';
      wrap.appendChild(btn(name, isOn(name), function () { pick(name); }));
      wrap.appendChild(btn('×', false, function () {
        if (!confirm('حذف «' + name + '»؟')) return;
        save(key, load(key).filter(function (x) { return x !== name; }));
        redraw();
      }));
      box.appendChild(wrap);
    });
    box.appendChild(btn(addLabel, false, function () {
      var name = (prompt('اكتب الاختيار الجديد') || '').trim().slice(0, 60);
      if (!name) return;
      var list = load(key);
      if (list.indexOf(name) < 0) { list.push(name); save(key, list); }
      redraw();
    }));
  }

  function payment(notes) {
    var box = document.createElement('div');
    notes.parentElement.appendChild(box);
    function current() {
      var line = notes.value.split('\n').filter(function (l) { return l.indexOf(TAG) === 0; })[0];
      return line ? line.slice(TAG.length).split(' - ') : [];
    }
    var type = current()[0] || '';
    function set(value) {
      var rest = notes.value.split('\n').filter(function (l) { return l.indexOf(TAG) !== 0; }).join('\n');
      write(notes, TAG + value + (rest ? '\n' + rest : ''));
      draw();
    }
    function draw() {
      var sub = current()[1];
      box.textContent = '';
      var main = row();
      ['استلام نقدي', 'تحويل'].forEach(function (t) {
        main.appendChild(btn(t, type === t, function () { type = t; set(t); }));
      });
      box.appendChild(main);
      var second = row();
      if (type === 'تحويل') {
        ['كاش', 'انستا'].forEach(function (s) {
          second.appendChild(btn(s, sub === s, function () { set(type + ' - ' + s); }));
        });
      } else if (type === 'استلام نقدي') {
        custom(second, 'sf-cash-options', '＋ إضافة اختيار', function (n) { return sub === n; },
          function (n) { set(type + ' - ' + n); }, draw);
      }
      box.appendChild(second);
    }
    draw();
  }

  function shortcuts(input) {
    var box = row();
    input.parentElement.appendChild(box);
    function draw() {
      box.textContent = '';
      custom(box, 'sf-desc-shortcuts', '＋ إضافة اختصار', function () { return false; },
        function (n) { write(input, input.value.trim() ? input.value.trim() + '، ' + n : n); }, draw);
    }
    draw();
  }

  function scan() {
    var notes = document.getElementById('wb-notes');
    if (notes && !notes.dataset.sf) { notes.dataset.sf = '1'; payment(notes); }
    var desc = document.querySelector('input[placeholder^="مثال: صور خطوبة"]');
    if (desc && !desc.dataset.sf) { desc.dataset.sf = '1'; shortcuts(desc); }
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
