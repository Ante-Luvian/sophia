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
  var D = MAIN.dataset.data, KIND = MAIN.dataset.kind || 'talmud';
  var cache = {};
  function get(p) {
    if (!cache[p]) cache[p] = fetch(D + p + (MAIN.dataset.stamp ? '?s=' + MAIN.dataset.stamp : '')).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); });
    return cache[p];
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {
    return s.split(/\n{2,}/).map(function (p) {
      var h = esc(p.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
      return h ? '<p>' + h + '</p>' : '';
    }).join('');
  }
  // (each paragraph's words in a span: only the words light up and take a tap, not the box under the other layers)
  function spans(h) { return h.replace(/<p>/g, '<p><span class="hl">').replace(/<\/p>/g, '</span></p>'); }
  function numbered(n, h) { var s = '<sup class="gn">' + n + '</sup>'; h = spans(h); return /^<p><span class="hl">/.test(h) ? '<p><span class="hl">' + s + h.slice(20) : s + h; }
  // (a section folded under a button, closed until asked for)
  function fold(sec, name) {
    var d = el('details', 'gfold');
    d.appendChild(el('summary', null, esc(name)));
    var h = sec.querySelector('h2');
    if (h) h.remove();
    d.appendChild(sec);
    return d;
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
    if (KIND === 'bible') {                         // ("Genesis 1:4": the page with that verse)
      var q = h.match(/^(.+?)\s+(\d+)(?::(\d+))?/), bb = q && find(q[1]);
      if (bb) {
        var c = +q[2], v = +(q[3] || 1);
        var k = bb[6].at.findIndex(function (p) { return p[0] === c && p[1] <= v && v <= p[2]; });
        if (k < 0) k = bb[6].at.findIndex(function (p) { return p[0] === c; });
        if (k >= 0) return { b: bb, i: k };
      }
      return { b: BOOKS[0], i: 0 };
    }
    if (KIND === 'plato') {                         // ("Republic 514" or "Republic 514b": that Stephanus page)
      var r = h.match(/^(.+?)\s+(\d+)([a-e])?$/i), pb = r && find(r[1]);
      if (pb) {
        var pk = pb[6].labels.indexOf(r[2]);
        if (pk >= 0) return { b: pb, i: pk, s: (r[3] || '').toLowerCase() };
      }
      return { b: BOOKS[0], i: 0 };
    }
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
    if (KIND === 'bible') return renderBible();
    if (KIND === 'plato') return renderPlato();
    var b = cur.b, i = cur.i, ch = i + 1, side = label(b, i).slice(-1);
    fillPickers();
    document.title = b[0] + ' ' + label(b, i) + ' | The Glossa | Soφia';
    $page.innerHTML = '<p class="wait">Loading…</p>';
    Promise.all([get('text/' + b[1] + '.json'), get('comm/' + b[1] + '/' + ch + '.json').catch(function () { return {}; }),
                 get('xref/' + b[1] + '.json').catch(function () { return {}; })]).then(function (r) {
      var rows = r[0][ch] || [], comm = r[1], xr = (r[2][ch] || {});
      $page.innerHTML = '';
      $page.className = 'gpage side-' + side;
      var head = el('header', 'ghead', '<p class="work">The Babylonian Talmud</p>'
        + '<h1>' + esc(b[0]) + ' <span>' + label(b, i) + '</span></h1>');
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
      function column(who) {
        var c = el('aside', 'gcol g-' + who.toLowerCase());
        c.innerHTML = '<div class="sp sp-a"></div><div class="sp sp-b"></div><h2>' + esc(who) + '</h2>';
        var g = by[who];
        if (!g) { c.appendChild(el('p', 'none', 'Not translated into English for this page.')); return c; }
        c.title = g.full;
        g.items.forEach(function (it) {
          var d = el('div', 'gc', numbered(it[0], md(it[1])));
          d.dataset.v = it[0];
          c.appendChild(d);
        });
        return c;
      }
      // the printed page: the text in a block at the top of the middle, Rashi and Tosafot beside it, and where the text
      // ends each commentary widens to half the page beneath it; where a commentary ends first, the text widens into
      // its place (layout() below)
      var grid = el('div', 'vilna');
      var centre = el('section', 'gtext');
      centre.innerHTML = '<div class="sp sp-l"></div><div class="sp sp-r"></div><h2>Mishnah and Gemara</h2>';
      rows.forEach(function (p) {
        var d = el('p', 'gs' + (/^\s*(<b>)?\s*MISHNA/i.test(p[1]) ? ' mishnah' : ''), '<span class="hl"><sup class="gn">' + p[0] + '</sup>' + p[1] + '</span>');
        d.dataset.v = p[0];
        centre.appendChild(d);
      });
      var rashi = column('Rashi'), tos = column('Tosafot');
      var left = side === 'a' ? tos : rashi, right = side === 'a' ? rashi : tos;
      left.classList.add('v-left'); right.classList.add('v-right');
      grid.appendChild(left); grid.appendChild(centre); grid.appendChild(right);
      $page.appendChild(grid);
      PAGE = { box: grid, main: centre, left: left, right: right };

      // the marginal references, as the printed page has them by the text
      var refs = el('section', 'grefs');
      [['/hexapla/talmud/', 'Mesorat HaShas', 'the same words elsewhere in the Talmud'], ['/hexapla/', 'Torah Or', 'the verses of Scripture the page cites']].forEach(function (pp) {
        var list = [];
        Object.keys(xr).map(Number).sort(function (x, y) { return x - y; }).forEach(function (v) {
          xr[v].forEach(function (x) { if (x[2] === pp[0]) list.push([v, x]); });
        });
        var box = el('div', 'gother');
        box.innerHTML = '<h3>' + pp[1] + '</h3>';
        if (!list.length) return;
        // (one running paragraph, as the printed margin sets them: each reference after the number of its passage)
        box.appendChild(el('p', 'refs', list.map(function (it) {
          var x = it[1];
          return '<span data-v="' + it[0] + '"><sup class="gn">' + it[0] + '</sup><a href="' + (pp[0] === '/hexapla/talmud/' ? '#' : x[2] + '#')
            + encodeURIComponent(x[0].replace(/:\d+$/, '')) + '">' + esc(x[0]) + '</a></span>';
        }).join('; ')));
        refs.appendChild(box);
      });
      $page.appendChild(refs);

      // the other commentaries, below, as the printed page runs its lesser commentaries round the foot
      var rest = order.filter(function (w) { return MAIN_COMM.indexOf(w) < 0; });
      var low = el('section', 'gfoot');
      low.innerHTML = '<h2>Other commentaries</h2>';
      if (!rest.length) low.appendChild(el('p', 'none', 'None of the other commentaries is translated into English for this page.'));
      var lc = el('div', 'gcols');
      rest.forEach(function (w) {
        var box = el('div', 'gother');
        box.innerHTML = '<h3>' + esc(w) + '</h3>';
        box.title = by[w].full;
        by[w].items.forEach(function (it) {
          var d = el('div', 'gc', numbered(it[0], md(it[1])));
          d.dataset.v = it[0];
          box.appendChild(d);
        });
        lc.appendChild(box);
      });
      low.appendChild(lc);
      $page.appendChild(fold(low, 'Other commentaries'));

      // the parallels: where the Mishnah, the Tosefta, the Jerusalem Talmud and Scripture say the same
      var par = el('section', 'gpar');
      par.innerHTML = '<h2>Parallels</h2>';
      var any = false;
      PAR.filter(function (pp) { return pp[0] !== '/hexapla/'; }).forEach(function (pp) {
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
      $page.appendChild(fold(par, 'Parallels'));

      var nav = el('nav', 'gnav');
      pager(nav, b, i);
      $page.appendChild(nav);
      layout();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
      window.scrollTo(0, 0);
    }).catch(function () { $page.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }

  // the links to the pages either side, across books
  function pager(nav, b, i) {
    var at = BOOKS.indexOf(b);
    var prev = i > 0 ? [b, i - 1] : at > 0 ? [BOOKS[at - 1], BOOKS[at - 1][3] - 1] : null;
    var next = i < b[3] - 1 ? [b, i + 1] : at < BOOKS.length - 1 ? [BOOKS[at + 1], 0] : null;
    if (prev) { var pa = el('a', null, '← ' + esc(prev[0][0]) + ' ' + label(prev[0], prev[1])); pa.href = '#' + encodeURIComponent(prev[0][0] + ' ' + label(prev[0], prev[1])); nav.appendChild(pa); }
    if (next) { var na = el('a', 'next', esc(next[0][0]) + ' ' + label(next[0], next[1]) + ' →'); na.href = '#' + encodeURIComponent(next[0][0] + ' ' + label(next[0], next[1])); nav.appendChild(na); }
  }

  /* The Bible: a few verses of the Douay-Rheims in the middle, the Glossa Ordinaria's short glosses between its lines,
     and round it in the margins the Glossa's marginal glosses and each of the Fathers' commentaries on those verses
     (the Hexapla's), each in its own block, shared between the two margins. */
  var abs = {};
  function getAbs(p) {
    if (!abs[p]) abs[p] = fetch(p).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); });
    return abs[p];
  }
  function fathers(label) {
    return label !== 'The Glossa Ordinaria' && (/: /.test(label) || label === 'The Catena Aurea' || /^Quoted by the Fathers/.test(label));
  }
  function renderBible() {
    var b = cur.b, i = cur.i, at = b[6].at[i], ch = at[0], vs = [];
    for (var v = at[1]; v <= at[2]; v++) vs.push(v);
    fillPickers();
    document.title = b[0] + ' ' + label(b, i) + ' | The Glossa | Soφia';
    $page.innerHTML = '<p class="wait">Loading…</p>';
    var C = '/hexapla/data/comm/';
    Promise.all([get(b[1] + '/' + ch + '.json'), getAbs(C + 'have.json')]).then(function (r) {
      var data = r[0], have = ((r[1][b[1]] || {})[ch] || []);
      return Promise.all(vs.map(function (v) {
        return have.indexOf(v) >= 0 ? getAbs(C + b[1] + '/' + ch + '/' + v + '.json').catch(function () { return []; }) : [];
      })).then(function (cs) { return [data, cs]; });
    }).then(function (r) {
      var data = r[0], cs = r[1];
      $page.innerHTML = '';
      $page.className = 'gpage gbible';
      $page.appendChild(el('header', 'ghead', '<p class="work">The Glossa Ordinaria</p><h1>' + esc(b[0]) + ' <span>' + label(b, i) + '</span></h1>'));
      // the text, each verse with its glosses under its words
      var centre = el('section', 'gtext');
      centre.innerHTML = '<div class="sp sp-l"></div><div class="sp sp-r"></div><h2>The Douay-Rheims</h2>';
      var p = el('p', 'gverses');
      var secs = [], by = {};
      function sec(name) { if (!by[name]) { by[name] = { name: name, items: [], n: 0 }; secs.push(by[name]); } return by[name]; }
      sec('The Glossa Ordinaria');
      vs.forEach(function (v, k) {
        var x = data.v[v];
        if (!x) return;
        var s = el('span', 'hl gv' + (x[3] ? ' kjv' : ''), '<sup class="gn"' + (x[2] ? ' title="Douay-Rheims ' + x[2] + '"' : '') + '>' + v + '</sup>' + x[0] + ' ');
        if (x[3]) s.title = 'Not in the Douay-Rheims: the King James Version';
        s.dataset.v = v;
        p.appendChild(s);
        x[1].forEach(function (h) { by['The Glossa Ordinaria'].items.push([v, '<p>' + h + '</p>']); by['The Glossa Ordinaria'].n += h.length; });
        (cs[k] || []).forEach(function (g) {
          if (!fathers(g[0])) return;
          var o = sec(g[0].replace(/ \(\d+\)$/, ''));
          o.full = g[1];
          g[2].forEach(function (t) { o.items.push([v, md(t)]); o.n += t.length; });
        });
      });
      centre.appendChild(p);
      // (the Glossa first, then the Catena, the commentaries, the Breviary, and the Fathers quoting the verse)
      function rank(o) { return o.name === 'The Glossa Ordinaria' ? 0 : o.name === 'The Catena Aurea' ? 1 : /^The Breviary/.test(o.name) ? 3 : /^Quoted/.test(o.name) ? 4 : 2; }
      secs = secs.filter(function (o) { return o.items.length; }).sort(function (x, y) { return rank(x) - rank(y); });
      var left = el('aside', 'gcol v-left'), right = el('aside', 'gcol v-right'), nl = 0, nr = 0;
      [left, right].forEach(function (c) { c.innerHTML = '<div class="sp sp-a"></div><div class="sp sp-b"></div>'; });
      secs.forEach(function (o) {
        var c = nl <= nr ? left : right;
        if (c === left) nl += o.n; else nr += o.n;
        var h = el('h2', null, esc(o.name));
        if (o.full) h.title = o.full;
        c.appendChild(h);
        o.items.forEach(function (it) {
          var d = el('div', 'gc', numbered(it[0], it[1]));
          d.dataset.v = it[0];
          c.appendChild(d);
        });
      });
      if (!secs.length) left.appendChild(el('p', 'none', 'No commentary on these verses.'));
      var grid = el('div', 'vilna');
      grid.appendChild(left); grid.appendChild(centre); grid.appendChild(right);
      $page.appendChild(grid);
      PAGE = { box: grid, main: centre, left: left, right: right };
      var nav = el('nav', 'gnav');
      pager(nav, b, i);
      $page.appendChild(nav);
      layout();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
      window.scrollTo(0, 0);
    }).catch(function () { $page.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }

  /* Plato: a Stephanus page of Taylor's translation in the middle, its sections marked a to e in the text, and Taylor's
     notes on them in the margin. A section that begins in the middle of a speech runs on in its paragraph. */
  function renderPlato() {
    var b = cur.b, i = cur.i, pg = label(b, i), want = cur.s;
    fillPickers();
    document.title = b[0] + ' ' + pg + ' | The Glossa | Soφia';
    $page.innerHTML = '<p class="wait">Loading…</p>';
    get(b[1] + '.json').then(function (work) {
      var secs = work[pg] || [];
      $page.innerHTML = '';
      $page.className = 'gpage gplato';
      $page.appendChild(el('header', 'ghead', '<p class="work">Plato</p><h1>' + esc(b[0]) + ' <span>' + pg + '</span></h1>'));
      var centre = el('section', 'gtext');
      centre.innerHTML = '<div class="sp sp-l"></div><div class="sp sp-r"></div><h2>Thomas Taylor</h2>';
      var p = null, notes = [], comm = {};
      secs.forEach(function (s) {
        (s[3] || []).forEach(function (c) { (comm[c[0]] = comm[c[0]] || []).push([s[0], c]); });
        s[1].split('\n').forEach(function (line, k) {
          if (!line.trim()) return;
          // (a new paragraph for each speech or paragraph; the section's first words run on unless a speaker begins)
          // (a speech: its speaker's name in full, as the Hexapla's Plato has it)
          var who = /^\u0001([^\u0002]*)\u0002/.exec(line);
          if (who) line = line.slice(who[0].length);
          if (!p || who || (k > 0 && !/^[a-z]/.test(line)) || /^Epistle [IVXL\d]+/.test(line)) {
            p = el('p', 'gs');
            centre.appendChild(p);
          } else p.appendChild(document.createTextNode(' '));
          var sp = el('span', 'hl', (k === 0 ? '<sup class="gn">' + s[0] + '</sup>' : '') + (who ? '<span class="spk">' + esc(who[1]) + '</span> ' : '') + esc(line));
          sp.dataset.v = s[0];
          p.appendChild(sp);
        });
        s[2].forEach(function (n) { notes.push([s[0], n]); });
      });
      if (!secs.length) centre.appendChild(el('p', 'none', 'This page is not in Taylor’s translation.'));
      var left = el('aside', 'gcol v-left'), right = el('aside', 'gcol v-right');
      [left, right].forEach(function (c) { c.innerHTML = '<div class="sp sp-a"></div><div class="sp sp-b"></div>'; });
      function paras(t) { return '<p>' + esc(t).replace(/\n+/g, '</p><p>') + '</p>'; }
      // (a commentary's comment: its lemma, its text, and the translator's notes to it)
      function comment(v, c) {
        var h = (c[1] ? '<p class="lem">' + esc(c[1]) + '</p>' : '') + paras(c[2]);
        if (c[3] && c[3].length) h += '<div class="cn">' + c[3].map(function (n) { return '<p>' + esc(n[0]) + '. ' + esc(n[1]) + '</p>'; }).join('') + '</div>';
        var d = el('div', 'gc', numbered(v, h));
        d.dataset.v = v;
        return d;
      }
      if (notes.length) {
        left.appendChild(el('h2', null, 'Taylor’s Notes'));
        notes.forEach(function (it) {
          var d = el('div', 'gc', numbered(it[0], paras(it[1][0] + ' ' + it[1][1])));
          d.dataset.v = it[0];
          left.appendChild(d);
        });
      }
      // Taylor's own in the inner margin, the ancient commentators in the outer
      // (the outer margin by date: Plutarch, Proclus with those he reports, Hermeas, Chalcidius, then the moderns)
      var OUTER = ['Aristotle', 'Plutarch', 'Alcinous', 'Maximus of Tyre', 'Plotinus', 'Porphyry', 'Iamblichus', 'Sallustius', 'Proclus'], LATE = ['Hermeas', 'Chalcidius', 'Bohn', 'Poste', 'Riddell', 'Campbell', 'Thompson', 'Paley', 'Archer-Hind', 'Stock', 'Jowett', 'Newhall', 'Heidel', 'Bury', 'England'];
      ['Aristotle', 'Theophrastus', 'Speusippus', 'Xenocrates', 'Crantor', 'Praxiphanes', 'Posidonius', 'Eudorus',
       'Moderatus', 'Plutarch', 'Nicomachus', 'Numenius', 'Albinus', 'Atticus', 'Taurus', 'Severus', 'Harpocration',
       'Ptolemy', 'Plotinus', 'Origen', 'Longinus', 'Amelius', 'Porphyry', 'Iamblichus', 'Theodorus', 'Syrianus'
      ].forEach(function (a) { OUTER.push(a + ', in Proclus'); });
      OUTER = OUTER.concat(LATE);
      Object.keys(comm).forEach(function (k) { if (OUTER.indexOf(k) < 0 && !/^Taylor's|Introduction$/.test(k)) OUTER.push(k); });
      [["Taylor's Additional Notes", left]].concat(OUTER.map(function (k) { return [k, right]; })).forEach(function (k) {
        if (!comm[k[0]]) return;
        k[1].appendChild(el('h2', null, k[0].replace(/'/g, '’')));
        comm[k[0]].forEach(function (it) { k[1].appendChild(comment(it[0], it[1])); });
      });
      var grid = el('div', 'vilna');
      grid.appendChild(left); grid.appendChild(centre); grid.appendChild(right);
      $page.appendChild(grid);
      PAGE = { box: grid, main: centre, left: left, right: right };
      // Taylor's introductions, which stand before the text in his volumes, folded under the page they open
      // (and Jowett's, Bohn's and the other editors', after his)
      ["Taylor's Introduction", "Jowett's Introduction", "Bohn's Introduction"].concat(Object.keys(comm).filter(function (k) {
        return /'s Introduction$/.test(k) && ["Taylor's Introduction", "Jowett's Introduction", "Bohn's Introduction"].indexOf(k) < 0;
      })).reduce(function (a, k) {
        return a.concat((comm[k] || []).map(function (it) { return [it[0], [k.replace(/'s Introduction$/, '')].concat(it[1].slice(1))]; }));
      }, []).forEach(function (it) {
        var sec = el('section', 'gfoot gintro');
        sec.innerHTML = '<h2>' + esc(it[1][1]) + '</h2>';
        var d = el('div', 'gcols');
        d.innerHTML = paras(it[1][2]) + (it[1][3].length ? '<div class="cn">' + it[1][3].map(function (n) { return '<p>' + esc(n[0]) + ' ' + esc(n[1]) + '</p>'; }).join('') + '</div>' : '');
        sec.appendChild(d);
        $page.appendChild(fold(sec, it[1][0] + '’s ' + it[1][1]));
      });
      var nav = el('nav', 'gnav');
      pager(nav, b, i);
      $page.appendChild(nav);
      layout();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
      if (want) {
        light(want);
        var at = centre.querySelector('[data-v="' + want + '"]');
        if (at) at.scrollIntoView({ block: 'center' });
      } else window.scrollTo(0, 0);
    }).catch(function () { $page.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }

  /* the printed page's shape, in three absolutely placed blocks, each kept clear of the others by floats:
     - the text across the page, a float each side as wide as a margin and as tall as that margin's commentary runs
       beside it, so the text sits in the middle and widens where a commentary has ended;
     - each commentary across its half of the page, a float on its inner side as tall as the text, so it runs narrow
       beside the text and at half the page beneath it.
     The heights depend on each other, so they are worked out a few times over until they hold. */
  var PAGE = null, BIG = 100000;
  function bottom(box) {
    var last = box.lastElementChild;
    return last && !last.classList.contains('sp') ? last.offsetTop + last.offsetHeight : 0;
  }
  /* Each commentary is laid across the whole page and kept out of the rest by two floats on its inner side: the
     first as tall as the text (it runs in its margin beside the text), the second half the page wide and as tall as
     the other commentary runs on beneath the text (they share the width there); past both, it takes the whole width,
     so whichever runs longest wraps round the foot of the page. */
  function layout() {
    if (!PAGE) return;
    var P = PAGE, W = P.box.clientWidth;
    var narrow = W < 720;
    P.box.classList.toggle('stack', narrow);
    if (narrow) { P.box.style.height = ''; return; }
    var g = 22, S = Math.round(W * 0.26), halfw = Math.ceil((W + g) / 2);
    var ml = P.main.querySelector('.sp-l'), mr = P.main.querySelector('.sp-r');
    var la = P.left.querySelector('.sp-a'), lb = P.left.querySelector('.sp-b');
    var ra = P.right.querySelector('.sp-a'), rb = P.right.querySelector('.sp-b');
    P.main.style.width = P.left.style.width = P.right.style.width = W + 'px';
    ml.style.width = mr.style.width = (S + g) + 'px';
    la.style.width = ra.style.width = (W - S) + 'px';
    lb.style.width = rb.style.width = halfw + 'px';
    var hl = BIG, hr = BIG, Hm = 0, eL = 0, eR = 0, bl = BIG, br = BIG;
    for (var k = 0; k < 8; k++) {
      ml.style.height = (hl === BIG ? BIG : hl + g) + 'px';
      mr.style.height = (hr === BIG ? BIG : hr + g) + 'px';
      Hm = bottom(P.main);
      la.style.height = ra.style.height = (Hm + g) + 'px';
      lb.style.height = (bl === BIG ? BIG : bl) + 'px';
      rb.style.height = (br === BIG ? BIG : br) + 'px';
      eL = bottom(P.left); eR = bottom(P.right);
      // (beside the text: a commentary that ends there gives the text its margin)
      var nl = eL < Hm ? eL : BIG, nr = eR < Hm ? eR : BIG;
      // (beneath the text: the one that runs on takes the other's half once the other has ended)
      var nbl = eR > eL ? BIG : Math.max(0, eR - Hm), nbr = eL >= eR ? BIG : Math.max(0, eL - Hm);
      if (eL >= eR) nbl = Math.max(0, eR - Hm);
      else nbr = Math.max(0, eL - Hm);
      if (nl === hl && nr === hr && nbl === bl && nbr === br) break;
      hl = nl; hr = nr; bl = nbl; br = nbr;
    }
    // (the floats no taller than they need be, so the blocks' own heights are right)
    if (hl === BIG) ml.style.height = Hm + 'px';
    if (hr === BIG) mr.style.height = Hm + 'px';
    if (bl === BIG) lb.style.height = Math.max(0, eL - Hm) + 'px';
    if (br === BIG) rb.style.height = Math.max(0, eR - Hm) + 'px';
    P.box.style.height = Math.max(Hm, eL, eR) + 'px';
  }
  var rt = null;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(layout, 120); });

  // a passage and its comments, lit together
  function light(v) {
    $page.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on'); });
    if (v == null) return;
    $page.querySelectorAll('[data-v="' + v + '"]').forEach(function (x) { x.classList.add('on'); });
  }
  $page.addEventListener('click', function (e) {
    if (e.target.closest('a')) return;
    var x = e.target.closest('[data-v]');
    if (!x) return;
    var was = x.classList.contains('on');
    light(was ? null : x.dataset.v);
  });
  $t.addEventListener('change', function () { go(BOOKS[+$t.value], 0); });
  $a.addEventListener('change', function () { go(cur.b, +$a.value); });
  // (the arrow keys turn the page)
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target.tagName || ''))) return;
    var a = e.key === 'ArrowRight' ? $page.querySelector('.gnav a.next') : e.key === 'ArrowLeft' ? $page.querySelector('.gnav a:not(.next)') : null;
    if (a) { e.preventDefault(); location.hash = a.getAttribute('href').slice(1); }
  });
  window.addEventListener('hashchange', function () { cur = fromHash(); render(); });

  get('books.json').then(function (bs) {
    // (the Bible's books as the Talmud's rows: [name, slug, , pages, , , {labels, at: [chapter, first, last]}])
    BOOKS = KIND !== 'bible' ? bs : bs.map(function (r) {
      var at = [];
      r[3].forEach(function (ps, k) { ps.forEach(function (p) { at.push([k + 1, p[0], p[1]]); }); });
      return [r[0], r[1], null, at.length, null, null, { at: at, labels: at.map(function (p) { return p[0] + ':' + p[1] + (p[2] > p[1] ? '–' + p[2] : ''); }) }];
    });
    cur = fromHash();
    render();
  });
})();
