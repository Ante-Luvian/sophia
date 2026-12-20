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
    if (/hexapla\/?$|\/index\.html$/.test(p) && /hexapla/.test(p)) return '/hexapla/' + h;
    if (/glossa/.test(p)) return '/glossa/bible/' + h;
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
