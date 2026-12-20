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
window.drawBar = function (el, segs, pick) {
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
  el.onclick = function (ev) { var a = ev.target.closest('a[data-i]'); if (a) { ev.preventDefault(); pick(+a.dataset.i); } };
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
