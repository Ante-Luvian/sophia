/* the light and dark switch, as the live pages have it: remembered in localStorage 'theme' (the same key, so the
   mockups and the live site agree), read before the page draws by a line in each page's head */
(function () {
  var root = document.documentElement, btn = document.querySelector('.mbar .theme');
  if (!btn) return;
  function dark() { return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
  function label() { btn.textContent = dark() ? 'Light' : 'Dark'; }
  btn.addEventListener('click', function () {
    var t = dark() ? 'light' : 'dark';
    root.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch (e) {}
    label();
  });
  label();
})();

/* the reading options: the bar's button opens the page's panel (#opanel); a click elsewhere closes it */
(function () {
  var b = document.querySelector('.mbar .ropts'), p = document.getElementById('opanel');
  if (!b || !p) return;
  b.addEventListener('click', function (e) { e.stopPropagation(); p.hidden = !p.hidden; b.classList.toggle('on', !p.hidden); });
  document.addEventListener('click', function (e) { if (!p.hidden && !p.contains(e.target)) { p.hidden = true; b.classList.remove('on'); } });
})();

/* the two designs: "Classic" goes to the same place in the classic pages, and the choice is remembered (localStorage
   'design'), so opening Sophia brings the reader back to the design last used */
(function () {
  var theme = document.querySelector('.mbar .theme');
  if (!/^\/new\//.test(location.pathname)) { if (!theme) return; }
  else try { localStorage.setItem('design', 'new'); } catch (e) {}
  function classic() {
    var p = location.pathname, h = location.hash;
    var col = document.documentElement.dataset.col;
    if (col) return '/hexapla/' + col + '/' + h;
    if (/hexapla\/?$|\/index\.html$/.test(p) && /hexapla/.test(p)) return '/hexapla/' + h;
    if (/glossa/.test(p)) return '/glossa/' + ({ talmud: 'talmud/', plato: 'plato/' }[document.body.dataset.work] || 'bible/') + h;
    if (/scriptorium/.test(p)) return '/scriptorium/' + h;
    return '/';
  }
  var a = document.createElement('a');
  a.className = 'design'; a.textContent = 'Classic'; a.href = '/';
  a.title = 'The classic design of this page';
  a.addEventListener('click', function (e) {
    e.preventDefault();
    try { localStorage.setItem('design', 'classic'); } catch (x) {}
    location.href = classic();
  });
  if (theme) theme.parentNode.insertBefore(a, theme);
})();

/* the arrow keys turn the page: left to the previous chapter (or page), right to the next, as on every Sophia page
   with turn links (a page's .turn: its first link back, its last forward) */
(function () {
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var t = document.querySelector('.turn');
    if (!t) return;
    var a = e.key === 'ArrowLeft' ? t.firstElementChild : t.lastElementChild;
    if (a && a.tagName === 'A' && (e.key === 'ArrowRight' || a !== t.lastElementChild || t.children.length > 1)) { e.preventDefault(); a.click(); }
  });
})();

/* the position bars, as Perseus has them: the book's chapters (or a tractate's pages) above, the chapter's verses (or the
   page's passages, sections) below, each as long as its text, the place being read marked; a bar wraps onto more rows
   when it has many pieces. segs: [[length, title, on] ...]; pick(i) on a click */
window.drawBar = function (el, segs, pick, find) {
  if (!el) return;
  var lens = segs.map(function (s) { return Math.max(+s[0] || 0, 1); }), total = lens.reduce(function (a, b) { return a + b; }, 0) || 1;
  var rows = Math.max(1, Math.ceil(segs.length / 90)), per = Math.ceil(segs.length / rows), h = '';
  var e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
  // (rows of an even count, each filling the width, its pieces as long as their texts)
  for (var r = 0; r < rows; r++) {
    h += '<div class="brow">' + segs.slice(r * per, (r + 1) * per).map(function (s, k) {
      var i = r * per + k;
      return '<a href="#" data-i="' + i + '" title="' + e(s[1]) + '" class="' + (s[2] ? 'on' : '') + '" style="flex:' + (lens[i] / total * 1000).toFixed(3) + ' 1 0"></a>';
    }).join('') + '</div>';
  }
  el.innerHTML = h;
  fillUp(el);
  el.hidden = !segs.length;
  el._find = find; el._hold = 0;
  el.onclick = function (ev) { var a = ev.target.closest('a[data-i]'); if (a) { ev.preventDefault(); el._hold = Date.now() + 1200; pick(+a.dataset.i); } };
};
window.markBar = function (el, on) {
  if (!el) return;
  el.querySelectorAll('a[data-i]').forEach(function (a) { a.classList.toggle('on', typeof on === 'function' ? on(+a.dataset.i) : +a.dataset.i === on); });
  fillUp(el);
};
/* filled like a progress bar: every piece before the place being read */
function fillUp(el) {
  var as = el.querySelectorAll('a[data-i]'), first = -1;
  as.forEach(function (a, i) { if (first < 0 && a.classList.contains('on')) first = i; });
  as.forEach(function (a, i) { a.classList.toggle('done', first >= 0 && i < first); });
}
/* the length of a piece of text, its tags left out */
window.textLen = function (h) { return String(h || '').replace(/<[^>]*>/g, '').length; };

/* the bar follows the reading as it scrolls: the piece whose text is at the upper third of the pane (the first at the
   top, the last at the bottom); held a moment after a click on the bar, while the page scrolls to it */
(function () {
  var busy = false;
  document.addEventListener('scroll', function (e) {
    var c = e.target; if (!(c instanceof Element) || busy) return;
    busy = true;
    requestAnimationFrame(function () {
      busy = false;
      document.querySelectorAll('.pos .track').forEach(function (bar) {
        if (!bar._find || bar.hidden || Date.now() < bar._hold) return;
        var n = bar.querySelectorAll('a[data-i]').length, box = c.getBoundingClientRect(), line = box.top + box.height / 3, at = -1, first = -1, last = -1;
        for (var i = 0; i < n; i++) {
          var x = bar._find(i); if (!x || !c.contains(x) || !x.getClientRects().length) continue;
          if (first < 0) first = i; last = i;
          if (x.getBoundingClientRect().top <= line) at = i;
        }
        if (first < 0) return;
        if (c.scrollTop < 4) at = first; else if (c.scrollTop + c.clientHeight >= c.scrollHeight - 4) at = last; else if (at < 0) at = first;
        markBar(bar, at);
      });
    });
  }, true);
})();
/* offline reading (sw.js): what has been opened stays readable without a connection */
if ('serviceWorker' in navigator && /^\/new\//.test(location.pathname)) navigator.serviceWorker.register('/new/sw.js', { scope: '/new/' }).catch(function () {});

/* the search in the bar, on every page: passages and texts in the Hexapla, words in Lexica, books in the Scriptorium */
(function () {
  var bar = document.querySelector('.mbar'); if (!bar || !/^\/new\//.test(location.pathname) && !/\/mock\//.test(location.pathname) && !/^\/hexapla\/(mackenna|taylorproclus|delphiamblichus)\//.test(location.pathname)) return;
  var inp = bar.querySelector('input'), own = !!inp;
  if (!inp) { inp = document.createElement('input'); inp.placeholder = 'Search'; inp.setAttribute('aria-label', 'Search'); var sp = bar.querySelector('.sp'); bar.insertBefore(inp, sp ? sp.nextSibling : null); }
  inp.autocomplete = 'off'; inp.spellcheck = false;
  var gq = document.createElement('span'); gq.className = 'gq'; inp.parentNode.insertBefore(gq, inp); gq.appendChild(inp);
  var box = document.createElement('div'); box.className = 'gres'; box.hidden = true; gq.appendChild(box);
  var memo = {};
  function J(u) { return memo[u] || (memo[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })); }
  function e(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  var GR = { 'α': 'a', 'β': 'b', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'e', 'θ': 'q', 'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'ks', 'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'u', 'φ': 'f', 'χ': 'x', 'ψ': 'ps', 'ω': 'o' };
  var HE = { 'א': '', 'ב': 'b', 'ג': 'g', 'ד': 'd', 'ה': '', 'ו': 'u', 'ז': 'z', 'ח': 'x', 'ט': 't', 'י': 'i', 'כ': 'k', 'ך': 'k', 'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n', 'ן': 'n', 'ס': 's', 'ע': '', 'פ': 'p', 'ף': 'p', 'צ': 'ts', 'ץ': 'ts', 'ק': 'k', 'ר': 'r', 'ש': 's', 'ת': 't' };
  function key(s) {      // (as Lexica spells its keys)
    s = String(s || '').normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\u0591-\u05c7]/g, '');
    s = s.replace(/x/g, 'ks').replace(/[kc]h/g, 'x').replace(/ph/g, 'f').replace(/th/g, 'q').replace(/h/g, '').replace(/c/g, 'k').replace(/y/g, 'u').replace(/j/g, 'i').replace(/v/g, 'u');
    var o = ''; for (var i = 0; i < s.length; i++) { var ch = s[i]; o += ch === 'γ' && 'γκξχ'.indexOf(s[i + 1] || '#') >= 0 ? 'n' : (GR[ch] != null ? GR[ch] : HE[ch] != null ? HE[ch] : ch); }
    return o.replace(/[^a-z]/g, '');
  }
  var LANG = { grc: 'Greek', he: 'Hebrew', la: 'Latin', pi: 'Pali', sa: 'Sanskrit' };
  var COLS = [['Homer', 'homer'], ['Hesiod', 'hesiod'], ['Aeschylus', 'aeschylus'], ['Sophocles', 'sophocles'], ['Euripides', 'euripides'], ['Plato', 'plato'], ['Aristotle', 'aristotle'], ['Virgil', 'virgil'], ['Ovid', 'ovid'],
    ['Quran', 'quran'], ['Mishnah', 'mishnah'], ['Tosefta', 'tosefta'], ['Babylonian Talmud', 'talmud'], ['Jerusalem Talmud', 'yerushalmi'], ['Zohar', 'zohar'], ['Hadith', 'hadith'], ['Pali Canon', 'pali'], ['Sanskrit', 'sanskrit']];
  var items = [], at = -1, seq = 0;
  async function run() {
    var q = inp.value.trim(), my = ++seq;
    if (q.length < 2) { close(); return; }
    var hex = [], lex = [], scr = [], txt = [], low = q.toLowerCase();
    // (the local collections and their books, by every word typed: "leiden hymns", "antiquities", "gospel thomas")
    var si = await J('/hexapla/platonic/search.json');
    if (si) {
      var nw = function (s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
      var qw = nw(q).split(' ').filter(Boolean), qn = qw.join(' ');
      var score = function (t) { var n = nw(t), ws = n.split(' '); if (!qw.every(function (w) { return ws.some(function (x) { return x.indexOf(w) === 0; }); })) return -1;
        return (n === qn ? 0 : n.indexOf(qn) === 0 ? 1 : n.indexOf(qn) >= 0 ? 2 : 3) * 1000 + n.length; };
      var th = [];
      si.c.forEach(function (c) { var s = score(c[1]); if (s >= 0) th.push([s - 500, c[0], c[1], '']); });
      si.b.forEach(function (b) { var c = si.c[b[1]], s = score(b[0]); if (s < 0) { s = score(b[0] + ' ' + c[1]); if (s >= 0) s += 4000; } if (s >= 0) th.push([s, c[0] + '#' + encodeURIComponent(b[0]), b[0], c[1]]); });
      th.sort(function (a, z) { return a[0] - z[0]; }).slice(0, 8).forEach(function (h) { txt.push([h[1], h[2], h[3]]); });
    }
    var sn = /^([GH])\s*0*(\d+)$/i.exec(q);
    if (sn) lex.push(['/new/lexica/#' + sn[1].toUpperCase() + sn[2], 'Strong’s ' + sn[1].toUpperCase() + sn[2], '']);
    var m = /^((?:[1-4]\s*)?[a-z][a-z .]*?)\.?\s*(\d+)(?:\s*[:.]\s*(\d+))?$/i.exec(q), books = await J('/hexapla/data/books.json');
    if (m && books) {
      var t = m[1].toLowerCase().replace(/[\s.]/g, ''), b = books.find(function (x) { return x[0].toLowerCase().replace(/\s/g, '') === t; }) || books.find(function (x) { return x[0].toLowerCase().replace(/\s/g, '').indexOf(t) === 0; });
      if (b) { var nm = b[1] === 'psalms' ? 'Psalm' : b[0], r = nm + ' ' + m[2] + (m[3] ? ':' + m[3] : ''); hex.push(['/new/hexapla/#' + encodeURIComponent(b[0] + ' ' + m[2] + ':' + (m[3] || 1)), r, '']); }
    }
    if (!m && books) books.filter(function (x) { return x[0].toLowerCase().indexOf(low) === 0; }).slice(0, 3).forEach(function (x) { hex.push(['/new/hexapla/#' + encodeURIComponent(x[0] + ' 1:1'), x[0], '']); });
    COLS.forEach(function (c) { if (c[0].toLowerCase().indexOf(low) === 0) hex.push(['/new/hexapla/' + c[1] + '/', c[0], '']); });
    var k = key(q);
    if (k && /u/.test(k)) { var k0 = k.slice(0, 2), b0 = await J('/new/lexica/data/k/' + (k.length >= 2 ? k0 : (k + '_').slice(0, 2)) + '.json');
      if (!(b0 && Object.keys(b0).some(function (x) { return x.indexOf(k) === 0; }))) k = k.replace(/u/g, 'ou'); }      // (Jesus: Ἰησοῦς)
    var lx = k ? await J('/new/lexica/data/k/' + (k.length >= 2 ? k.slice(0, 2) : (k + '_').slice(0, 2)) + '.json') : null;
    if (lx) {
      var seen = {}, add = function (l) { (l || []).forEach(function (x) { var id = x[0] + '/' + x[1]; if (!seen[id] && lex.length < 6) { seen[id] = 1; lex.push(['/new/lexica/#' + encodeURIComponent(id), x[1], LANG[x[0]] || '', x[0]]); } }); };
      add(lx[k]); if (/u/.test(k)) { var ko = k.replace(/u/g, 'ou'), lo = await J('/new/lexica/data/k/' + ko.slice(0, 2) + '.json'); if (lo) add(lo[ko]); }
      Object.keys(lx).filter(function (x) { return x !== k && x.indexOf(k) === 0; }).sort(function (a, z) { return a.length - z.length; }).slice(0, 20).forEach(function (x) { add(lx[x]); });
    }
    var cat = await J('/scriptorium/catalogue.json');
    if (cat) {
      var hits = [];
      cat.works.forEach(function (w) { var ti = String(w[1]).toLowerCase(), au = String(w[2] || '').toLowerCase(); var s = ti.indexOf(low) === 0 ? 0 : ti.indexOf(low) >= 0 ? 1 : au.indexOf(low) >= 0 ? 2 : -1; if (s >= 0) hits.push([s, w]); });
      hits.sort(function (a, z) { return a[0] - z[0]; }).slice(0, 6).forEach(function (h) { scr.push(['/new/scriptorium/#read/' + encodeURIComponent(h[1][0]), h[1][1], h[1][2] || '']); });
    }
    if (my !== seq) return;
    items = []; var html = '';
    [['Texts', txt], ['Hexapla', hex], ['Lexica', lex], ['Scriptorium', scr]].forEach(function (g) {
      if (!g[1].length) return;
      html += '<h6>' + g[0] + '</h6>' + g[1].map(function (x) { items.push(x[0]); return '<a href="' + e(x[0]) + '" data-i="' + (items.length - 1) + '"><span' + (x[3] ? ' lang="' + x[3] + '"' : '') + '>' + e(x[1]) + '</span>' + (x[2] ? ' <small>' + e(x[2]) + '</small>' : '') + '</a>'; }).join('');
    });
    box.innerHTML = html || '<p>Not found</p>'; box.hidden = false; at = -1;
  }
  function close() { box.hidden = true; items = []; at = -1; }
  function mark() { box.querySelectorAll('a').forEach(function (a, i) { a.classList.toggle('on', i === at); }); }
  window.siteSearchPicked = function () { return at >= 0 && !!items[at]; };
  window.siteSearchGo = function () { var u = items[at >= 0 ? at : 0]; if (!u) return false; close(); inp.value = ''; location.href = u; return true; };
  var st; inp.addEventListener('input', function () { clearTimeout(st); st = setTimeout(run, 150); });
  inp.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { close(); return; }
    if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && items.length) { ev.preventDefault(); at = Math.max(0, Math.min(items.length - 1, at + (ev.key === 'ArrowDown' ? 1 : -1))); mark(); return; }
    if (ev.key === 'Enter' && !own) { ev.preventDefault(); window.siteSearchGo(); }
  });
  box.addEventListener('click', function () { setTimeout(function () { close(); inp.value = ''; }, 0); });
  document.addEventListener('click', function (ev) { if (!gq.contains(ev.target)) close(); });
})();
