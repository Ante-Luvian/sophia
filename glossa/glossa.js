/* The Glossa: a page laid out as the printed books lay theirs, the text in the middle and its commentaries round it,
   all in English. The Talmud (make_glossa.py writes the page): a side of a leaf (an amud) of the Babylonian Talmud in
   the William Davidson English, Rashi in the inner margin and Tosafot in the outer, as the Vilna edition has them (on
   an a-side, the right-hand page of a Hebrew book, the inner margin is the right; on a b-side, the left), the other
   commentaries translated into English below, and the passage's parallels in the Mishnah, the Tosefta, the Jerusalem
   Talmud and Scripture at the foot. Tap a passage for its comments; tap a comment for its passage. The data is the
   Hexapla's Talmud reader's, read from its own repository. */
(function () {
  'use strict';
  var MAIN = document.getElementById('glossa');
  if (!MAIN) return;
  var D = MAIN.dataset.data;
  var cache = {};
  function get(p) {
    if (!cache[p]) cache[p] = fetch(D + p).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); });
    return cache[p];
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {
    return s.split(/\n{2,}/).map(function (p) {
      var h = esc(p.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
      return h ? '<p>' + h + '</p>' : '';
    }).join('');
  }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var BOOKS = [], cur = { b: null, i: 0 };
  var $t = document.getElementById('g-tr'), $a = document.getElementById('g-amud'), $page = document.getElementById('g-page');

  function label(b, i) { return b[6].labels[i]; }
  function find(name) {
    var k = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return BOOKS.filter(function (b) { return b[0].toLowerCase().replace(/[^a-z0-9]/g, '') === k || b[1].replace(/-/g, '') === k; })[0];
  }
  function fromHash() {
    var h = decodeURIComponent(location.hash.slice(1)).trim();
    var m = h.match(/^(.+?)\s+(\d+[ab])$/i);
    var b = m && find(m[1]);
    if (b) {
      var i = b[6].labels.indexOf(m[2].toLowerCase());
      if (i >= 0) return { b: b, i: i };
    }
    return { b: BOOKS[0], i: 0 };
  }
  function go(b, i) { location.hash = encodeURIComponent(b[0] + ' ' + label(b, i)); }

  function fillPickers() {
    $t.innerHTML = BOOKS.map(function (b, k) { return '<option value="' + k + '">' + esc(b[0]) + '</option>'; }).join('');
    $t.value = BOOKS.indexOf(cur.b);
    $a.innerHTML = cur.b[6].labels.map(function (l, k) { return '<option value="' + k + '">' + l + '</option>'; }).join('');
    $a.value = cur.i;
  }

  var MAIN_COMM = ['Rashi', 'Tosafot'];
  var PAR = [['/hexapla/mishnah/', 'The Mishnah'], ['/hexapla/tosefta/', 'The Tosefta'], ['/hexapla/yerushalmi/', 'The Jerusalem Talmud'], ['/hexapla/', 'Scripture'], ['/hexapla/zohar/', 'The Zohar']];

  function render() {
    var b = cur.b, i = cur.i, ch = i + 1, side = label(b, i).slice(-1);
    fillPickers();
    document.title = b[0] + ' ' + label(b, i) + ' | The Glossa | Soφia';
    $page.innerHTML = '<p class="wait">Loading…</p>';
    Promise.all([get('text/' + b[1] + '.json'), get('comm/' + b[1] + '/' + ch + '.json').catch(function () { return {}; }),
                 get('xref/' + b[1] + '.json').catch(function () { return {}; })]).then(function (r) {
      var rows = r[0][ch] || [], comm = r[1], xr = (r[2][ch] || {});
      $page.innerHTML = '';
      $page.className = 'gpage side-' + side;
      var head = el('header', 'ghead', '<p class="work">The Babylonian Talmud <span>with its commentaries, in English</span></p>'
        + '<h1>' + esc(b[0]) + ' <span>' + label(b, i) + '</span></h1>'
        + '<p class="key">' + (side === 'a'
          ? 'An <i>a</i>-side, the right-hand page of the printed book: Rashi in the inner margin, on the right; Tosafot in the outer, on the left.'
          : 'A <i>b</i>-side, the left-hand page of the printed book: Rashi in the inner margin, on the left; Tosafot in the outer, on the right.')
        + ' Tap a passage for its comments.</p>');
      $page.appendChild(head);

      // the margins: each commentator's English comments, numbered by the passage they are on
      var by = {}, order = [];
      Object.keys(comm).map(Number).sort(function (x, y) { return x - y; }).forEach(function (v) {
        comm[v].forEach(function (g) {
          if (g[4] === 'he') return;                    // (English only: an untranslated commentary is left out)
          if (!by[g[0]]) { by[g[0]] = { full: g[1], items: [] }; order.push(g[0]); }
          g[2].forEach(function (t) { by[g[0]].items.push([v, t]); });
        });
      });
      function column(who, where) {
        var c = el('aside', 'gcol g-' + who.toLowerCase());
        c.innerHTML = '<h2>' + esc(who) + ' <span>' + where + '</span></h2>';
        var g = by[who];
        if (!g) { c.appendChild(el('p', 'none', 'Not translated into English for this page.')); return c; }
        c.title = g.full;
        g.items.forEach(function (it) {
          var d = el('div', 'gc', '<sup class="gn">' + it[0] + '</sup>' + md(it[1]));
          d.dataset.v = it[0];
          c.appendChild(d);
        });
        return c;
      }
      var grid = el('div', 'ggrid');
      var centre = el('section', 'gtext');
      centre.innerHTML = '<h2>The Mishnah and the Gemara <span>the William Davidson English, with Rabbi Adin Even-Israel Steinsaltz&#8217;s elucidation</span></h2>';
      rows.forEach(function (p) {
        var d = el('p', 'gs' + (/^\s*(<b>)?\s*MISHNA/i.test(p[1]) ? ' mishnah' : ''), '<sup class="gn">' + p[0] + '</sup>' + p[1]);
        d.dataset.v = p[0];
        centre.appendChild(d);
      });
      var rashi = column('Rashi', 'the inner margin'), tos = column('Tosafot', 'the outer margin');
      if (side === 'a') { grid.appendChild(tos); grid.appendChild(centre); grid.appendChild(rashi); }
      else { grid.appendChild(rashi); grid.appendChild(centre); grid.appendChild(tos); }
      $page.appendChild(grid);

      // the other commentaries, below, as the printed page runs its lesser commentaries round the foot
      var rest = order.filter(function (w) { return MAIN_COMM.indexOf(w) < 0; });
      var low = el('section', 'gfoot');
      low.innerHTML = '<h2>The other commentaries <span>those translated into English, on this page</span></h2>';
      if (!rest.length) low.appendChild(el('p', 'none', 'None of the other commentaries is translated into English for this page.'));
      var lc = el('div', 'gcols');
      rest.forEach(function (w) {
        var box = el('div', 'gother');
        box.innerHTML = '<h3>' + esc(w) + '</h3>';
        box.title = by[w].full;
        by[w].items.forEach(function (it) {
          var d = el('div', 'gc', '<sup class="gn">' + it[0] + '</sup>' + md(it[1]));
          d.dataset.v = it[0];
          box.appendChild(d);
        });
        lc.appendChild(box);
      });
      low.appendChild(lc);
      $page.appendChild(low);

      // the parallels: where the Mishnah, the Tosefta, the Jerusalem Talmud and Scripture say the same
      var par = el('section', 'gpar');
      par.innerHTML = '<h2>Parallels <span>the passage in the Mishnah, the Tosefta, the Jerusalem Talmud, Scripture and the Zohar</span></h2>';
      var any = false;
      PAR.forEach(function (pp) {
        var list = [];
        Object.keys(xr).map(Number).sort(function (x, y) { return x - y; }).forEach(function (v) {
          xr[v].forEach(function (x) { if (x[2] === pp[0]) list.push([v, x]); });
        });
        if (!list.length) return;
        any = true;
        var box = el('div', 'gother');
        box.innerHTML = '<h3>' + pp[1] + '</h3>';
        list.forEach(function (it) {
          var x = it[1];
          var d = el('div', 'gc', '<sup class="gn">' + it[0] + '</sup><p><a href="' + x[2] + '#' + encodeURIComponent(x[0]) + '">' + esc(x[0]) + '</a> ' + esc(x[3] || '') + '</p>');
          d.dataset.v = it[0];
          box.appendChild(d);
        });
        par.appendChild(box);
      });
      if (!any) par.appendChild(el('p', 'none', 'No parallels recorded for this page.'));
      $page.appendChild(par);

      var nav = el('nav', 'gnav');
      var prev = i > 0 ? [b, i - 1] : BOOKS.indexOf(b) > 0 ? [BOOKS[BOOKS.indexOf(b) - 1], BOOKS[BOOKS.indexOf(b) - 1][3] - 1] : null;
      var next = i < b[3] - 1 ? [b, i + 1] : BOOKS.indexOf(b) < BOOKS.length - 1 ? [BOOKS[BOOKS.indexOf(b) + 1], 0] : null;
      if (prev) { var pa = el('a', null, '← ' + esc(prev[0][0]) + ' ' + label(prev[0], prev[1])); pa.href = '#' + encodeURIComponent(prev[0][0] + ' ' + label(prev[0], prev[1])); nav.appendChild(pa); }
      if (next) { var na = el('a', null, esc(next[0][0]) + ' ' + label(next[0], next[1]) + ' →'); na.href = '#' + encodeURIComponent(next[0][0] + ' ' + label(next[0], next[1])); nav.appendChild(na); }
      $page.appendChild(nav);
      window.scrollTo(0, 0);
    }).catch(function () { $page.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }

  // a passage and its comments, lit together
  function light(v, from) {
    $page.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on'); });
    if (v == null) return;
    var hits = $page.querySelectorAll('[data-v="' + v + '"]');
    hits.forEach(function (x) { x.classList.add('on'); });
    // (each margin scrolled to its first comment on the passage)
    $page.querySelectorAll('.gcol').forEach(function (c) {
      var f = c.querySelector('.gc.on');
      if (f && c !== from) c.scrollTop = f.offsetTop - c.offsetTop - 8;
    });
  }
  $page.addEventListener('click', function (e) {
    if (e.target.closest('a')) return;
    var x = e.target.closest('[data-v]');
    if (!x) return;
    var was = x.classList.contains('on');
    light(was ? null : x.dataset.v, x.closest('.gcol'));
    if (!was && !x.classList.contains('gs')) {
      var s = $page.querySelector('.gs[data-v="' + x.dataset.v + '"]');
      if (s && s.getBoundingClientRect().top < 0 || s && s.getBoundingClientRect().bottom > innerHeight) s.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });
  $t.addEventListener('change', function () { go(BOOKS[+$t.value], 0); });
  $a.addEventListener('change', function () { go(cur.b, +$a.value); });
  window.addEventListener('hashchange', function () { cur = fromHash(); render(); });

  get('books.json').then(function (bs) {
    BOOKS = bs;
    cur = fromHash();
    render();
  });
})();
