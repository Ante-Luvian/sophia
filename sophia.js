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
