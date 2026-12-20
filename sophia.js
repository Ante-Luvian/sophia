/* sophia.antepub.org: the light/dark switch in the running head (the choice is applied before paint by the inline
   script in each page's head, and remembered in localStorage 'theme'). */
(function () {
  var root = document.documentElement, btn = document.querySelector('.top .theme');
  if (!btn) return;
  function dark() {
    return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function label() { btn.textContent = dark() ? 'Light' : 'Dark'; btn.setAttribute('aria-label', 'Switch to ' + (dark() ? 'light' : 'dark') + ' mode'); }
  btn.addEventListener('click', function () {
    var t = dark() ? 'light' : 'dark';
    root.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch (e) {}
    label();
  });
  label();
})();

/* Fill the window: an option in each tool's reading options (html[data-wide]; remembered in localStorage 'wide');
   where a page has no reading options, a switch in the running head */
(function () {
  var root = document.documentElement;
  try { if (localStorage.getItem('wide') === '1') root.dataset.wide = ''; } catch (e) {}
  function set(on) {
    if (on) root.dataset.wide = ''; else root.removeAttribute('data-wide');
    try { localStorage.setItem('wide', on ? '1' : '0'); } catch (e) {}
    window.dispatchEvent(new Event('resize'));
  }
  var panel = document.querySelector('.opanel');
  if (panel) {
    var fs = [].slice.call(panel.querySelectorAll('fieldset'));
    var home = fs.filter(function (f) { return /layout/i.test((f.querySelector('legend') || {}).textContent || ''); })[0] || fs[fs.length - 1] || panel;
    var lab = document.createElement('label'), box = document.createElement('input');
    box.type = 'checkbox'; box.checked = root.hasAttribute('data-wide');
    box.addEventListener('change', function () { set(box.checked); });
    lab.appendChild(box); lab.appendChild(document.createTextNode(' Fill the whole window'));
    var leg = home.querySelector('legend');
    home.insertBefore(lab, leg ? leg.nextSibling : home.firstChild);
    return;
  }
  var theme = document.querySelector('.top .theme');
  if (!theme) return;
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'wide';
  function label() { var w = root.hasAttribute('data-wide'); b.textContent = w ? 'Narrow' : 'Wide'; b.setAttribute('aria-label', w ? 'Keep to a column' : 'Fill the window'); }
  b.addEventListener('click', function () { set(!root.hasAttribute('data-wide')); label(); });
  theme.parentNode.insertBefore(b, theme);
  label();
})();
/* the two designs: "New" goes to the same place in the new design (under /new/), and the choice is remembered
   (localStorage 'design'), so opening Sophia brings the reader back to the design last used */
(function () {
  function fresh() {
    var p = location.pathname.replace(/index\.html$/, ''), h = location.hash;
    if (p === '/') return '/new/';
    if (p === '/hexapla/') return '/new/hexapla/' + h;
    var hc = p.match(/^\/hexapla\/(quran|mishnah|tosefta|talmud|yerushalmi|zohar|hadith|pali|sanskrit|homer|hesiod|aeschylus|sophocles|euripides|plato|aristotle|virgil|ovid)\/$/);
    if (hc) return '/new/hexapla/' + hc[1] + '/' + h;
    if (p === '/glossa/') return '/new/glossa/';
    if (p === '/glossa/bible/' || p === '/glossa/talmud/' || p === '/glossa/plato/') return '/new/glossa/' + h;
    if (p === '/scriptorium/') return '/new/scriptorium/' + h;
    return null;
  }
  try { if (fresh() && localStorage.getItem('design') === 'new') { location.replace(fresh()); return; } } catch (e) {}
  var theme = document.querySelector('.top .theme');
  if (!theme) return;
  var a = document.createElement('a');
  a.className = 'design'; a.textContent = 'New'; a.href = '/new/';
  a.title = 'The new design of this page';
  a.addEventListener('click', function (e) {
    e.preventDefault();
    try { localStorage.setItem('design', 'new'); } catch (x) {}
    location.href = fresh() || '/new/';
  });
  theme.parentNode.insertBefore(a, theme.previousElementSibling && theme.previousElementSibling.className === 'wide' ? theme.previousElementSibling : theme);
})();
