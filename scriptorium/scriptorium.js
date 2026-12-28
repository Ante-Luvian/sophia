/* sophia.antepub.org/scriptorium/: the ScriptureBot library for plain reading, catalogued as AO3 catalogues works.
   Every category is a tag (catalogue.json: the tags, each with its parents, and every work with its tags). A tag's
   page is the catalogue filtered by it; a book counts under its tags and every tag above them (Kabbalah books are
   Judaism's too). The front page is the tradition tags at the top of the tree, each with its subtags and the works it
   leads with. A work's text comes from the texts repository (data-texts), a run of chapters at a time.
   Routes: #  the front page;  #?t=kabbalah.-christianity&q=word&s=date&l=1&d=demanding  a filtered catalogue (tags by name);  #col/<slug>  a collection;
   #read/<slug>/<chapter>  a book. */
(function () {
  'use strict';
  var MAIN = document.getElementById('scriptorium');
  if (!MAIN) return;
  var BASE = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? '/texts-local/' : MAIN.dataset.texts;
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 60, FRONT = 4;
  var cat, groups, tags, works, workBy = {}, colls = [], collBy = {}, parents = [], kids = [], syn = {}, front = [], order = {};
  var state = { inc: [], exc: [], q: '', s: 'shelf', shown: PAGE, sep: false, len: -1, dif: -1 };
  var openGroups = {};
  // lengths, a range filter as AO3's word count is (not tags)
  var LENS = [[0, 5000, 'Under 5,000 words'], [5000, 30000, '5,000 to 30,000 words'], [30000, 150000, '30,000 to 150,000 words'],
    [150000, Infinity, 'Over 150,000 words']];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fold(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function get(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function stored(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function num(n) { return n.toLocaleString('en-GB'); }
  function books(n) { return num(n) + (n === 1 ? ' book' : ' books'); }
  /* a tag's name in a link: its value made plain ("Talmud and Halakha" is talmud-and-halakha), with its type after it
     where two types share the name; the same tag keeps the same name however the catalogue is rebuilt */
  var slugs = [], bySlug = {};
  function makeSlugs() {
    var raw = tags.map(function (x) { return fold(x[1]).replace(/['\u2019\u2018]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'tag'; });
    var n = {};
    raw.forEach(function (s) { n[s] = (n[s] || 0) + 1; });
    slugs = raw.map(function (s, t) { return n[s] > 1 ? s + '--' + tags[t][0] : s; });
    slugs.forEach(function (s, t) { bySlug[s] = t; });
  }
  function th(t) { return '#?t=' + slugs[t]; }
  function tagOf(s) {                // (a name, or a number from an older link)
    if (s in bySlug) return bySlug[s];
    return /^\d+$/.test(s) && tags[+s] ? +s : null;
  }

  // ── the catalogue ─────────────────────────────────────────────────────────
  function centNum(label) {
    var m = /^(\d+)\S* c\. (BC|AD)/.exec(label);
    return m ? (m[2] === 'BC' ? -m[1] : +m[1]) : null;
  }
  /* a work's tags and every tag above them: what it's found under */
  function widen(ts) {
    var all = {}, todo = ts.slice();
    while (todo.length) { var t = todo.pop(); if (!all[t]) { all[t] = 1; todo = todo.concat(parents[t] || []); } }
    return Object.keys(all).map(Number);
  }
  function load() {
    return get(MAIN.dataset.catalogue).then(function (c) {
      cat = c;
      groups = c.groups;                 // [[key, label]...]
      tags = c.tags;                     // [[group, value]...]
      makeSlugs();
      parents = c.parents || [];
      syn = c.syn || {};
      front = c.front || [];             // [[root tag, [subtags], [[w|c, index]...]]...]
      kids = tags.map(function () { return []; });
      parents.forEach(function (ps, t) { ps.forEach(function (p) { kids[p].push(t); }); });
      front.forEach(function (f, i) { order[f[0]] = i * 100; f[1].forEach(function (s, j) { if (!(s in order)) order[s] = i * 100 + j + 1; }); });
      works = c.works.map(function (w, i) {
        var o = { i: i, slug: w[0], title: w[1], author: w[2], words: w[3], tags: w[4], hex: w[5], shelf: w[6], chapters: w[7] || 1 };
        o.key = fold(w[1] + ' ' + w[2]);
        o.all = widen(w[4]);
        var cs = w[4].map(function (t) { return tags[t][0] === 'cent' ? centNum(tags[t][1]) : null; }).filter(function (x) { return x != null; });
        o.date = cs.length ? Math.min.apply(null, cs) : 99;
        o.colls = w[8] || [];
        workBy[o.slug] = o;
        return o;
      });
      /* the larger works the books are parts of: listed once, their parts on their own page */
      colls = (c.colls || []).map(function (x, k) {
        var parts = [];
        x[3].forEach(function (s) { parts = parts.concat(s[1]); });
        var ex = x[6] || {};
        var o = { k: k, isColl: true, slug: x[0], title: x[1], desc: x[2], sections: x[3], tags: x[4], words: x[5], summ: x[7] || {},
          parts: parts, unit: ex.unit || 'Book', open: !!ex.open };
        o.all = widen(o.tags);
        o.i = Math.min.apply(null, parts);
        o.date = Math.min.apply(null, parts.map(function (p) { return works[p].date; }));
        var au = o.tags.filter(function (t) { return tags[t][0] === 'author'; })[0];
        o.author = au != null ? tags[au][1] : '';
        o.key = fold(o.title);
        var hx = parts.map(function (p) { return works[p].hex; }).filter(Boolean)[0];
        o.hex = hx ? hx.replace(/#.*$/, '') : '';
        o.lead = new RegExp('^' + o.title.replace(/^The /, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ');
        collBy[o.slug] = o;
        return o;
      });
      var np = MAIN.querySelector('.shead p');       // (the number of books, whatever the page was built with)
      if (np) np.textContent = num(works.length) + ' books from the ScriptureBot library';
    });
  }
  function readHash() {
    var h = location.hash.slice(1);
    var p = new URLSearchParams(h.charAt(0) === '?' ? h.slice(1) : '');
    var t = (p.get('t') || '').split('.').filter(Boolean);
    state.inc = []; state.exc = [];
    t.forEach(function (s) {          // (a name; one after a minus is left out; old links' numbers count -n-1 as left out)
      var neg = s.charAt(0) === '-', x;
      if (/^-?\d+$/.test(s)) { var v = +s; x = v < 0 ? -v - 1 : v; neg = v < 0; } else x = tagOf(neg ? s.slice(1) : s);
      if (x != null && tags[x]) state[neg ? 'exc' : 'inc'].push(x);
    });
    state.q = p.get('q') || '';
    state.s = p.get('s') || 'shelf';
    state.sep = p.get('p') === '1';
    state.len = LENS[+p.get('l')] && p.get('l') !== null ? +p.get('l') : -1;
    var d = p.get('d') !== null ? tagOf(p.get('d')) : null;
    state.dif = d != null && tags[d][0] === 'diff' ? d : -1;
    state.shown = PAGE;
  }
  function writeHash() {
    var t = state.inc.map(function (x) { return slugs[x]; }).concat(state.exc.map(function (x) { return '-' + slugs[x]; }));
    var p = [];
    if (t.length) p.push('t=' + t.join('.'));
    if (state.q) p.push('q=' + encodeURIComponent(state.q));
    if (state.len >= 0) p.push('l=' + state.len);
    if (state.dif >= 0) p.push('d=' + slugs[state.dif]);
    if (state.s !== 'shelf') p.push('s=' + state.s);
    if (state.sep) p.push('p=1');
    var h = p.length ? '#?' + p.join('&') : '#';
    if (location.hash !== h && !(h === '#' && !location.hash)) history.replaceState(null, '', h === '#' ? location.pathname : h);
  }
  function test(w, key, q) {
    var ts = w.all;
    for (var i = 0; i < state.inc.length; i++) if (ts.indexOf(state.inc[i]) < 0) return false;
    for (var j = 0; j < state.exc.length; j++) if (ts.indexOf(state.exc[j]) >= 0) return false;
    for (var k = 0; k < q.length; k++) if (key.indexOf(q[k]) < 0) return false;
    if (state.len >= 0 && !(w.words >= LENS[state.len][0] && w.words < LENS[state.len][1])) return false;
    if (state.dif >= 0 && w.tags.indexOf(state.dif) < 0) return false;
    return true;
  }
  function narrowed() { return state.inc.length || state.exc.length || state.q || state.len >= 0 || state.dif >= 0; }
  /* what the list shows: every book on its own, as AO3 lists works, each saying which series it's part of; a search
     for a series by name (the Talmud, the Bible) puts the series itself first */
  function matches() {
    var q = fold(state.q).trim().split(/\s+/).filter(Boolean);
    var list = works.filter(function (w) { return test(w, w.key, q); });
    if (q.length) colls.forEach(function (c) {
      if (q.every(function (x) { return c.key.indexOf(x) >= 0; }) && test(c, c.key, [])) { c.hit = c.parts; list.push(c); }
    });
    return list;
  }
  function partsOf(list) {         // the books themselves in a list of books and collections, each once
    var seen = {}, out = [];
    list.forEach(function (e) {
      (e.isColl ? e.hit.map(function (p) { return works[p]; }) : [e]).forEach(function (w) {
        if (!seen[w.i]) { seen[w.i] = 1; out.push(w); }
      });
    });
    return out;
  }
  function unitPl(c, n) { var u = c.unit.toLowerCase(); return n === 1 ? u : u === 'life' ? 'lives' : u + 's'; }
  function shortT(c, w) { return w.title.replace(c.lead, ''); }
  var SORTS = {
    shelf: function (a, b) { return a.i - b.i; },
    late: function (a, b) { return b.date === 99 ? -1 : a.date === 99 ? 1 : b.date - a.date || a.i - b.i; },
    title: function (a, b) { return a.title.localeCompare(b.title, 'en'); },
    author: function (a, b) { return (a.author || '~').localeCompare(b.author || '~', 'en') || a.title.localeCompare(b.title, 'en'); },
    date: function (a, b) { return a.date - b.date || a.i - b.i; },
    long: function (a, b) { return b.words - a.words; },
    short: function (a, b) { return a.words - b.words; }
  };
  function tagState(t) { return state.inc.indexOf(t) >= 0 ? 'inc' : state.exc.indexOf(t) >= 0 ? 'exc' : ''; }
  // the panel: its groups in the order a reader narrows by (centuries sit under their periods, kinds of English under
  // English); which are open at first; Include or Exclude mode
  var PANEL = ['trad', 'status', 'genre', 'lang', 'period', 'region', 'form', 'school', 'subj', 'author', 'trans'];
  var OPEN = { trad: true, status: true, genre: true, lang: true };
  var folded = {}, mode = 'inc';
  /* choosing a tag: in Include mode it's required (again: let go); in Exclude mode it's left out (again: let go) */
  function choose(t) {
    var s = tagState(t);
    state.inc = state.inc.filter(function (x) { return x !== t; });
    state.exc = state.exc.filter(function (x) { return x !== t; });
    if (s !== mode) state[mode].push(t);
    state.shown = PAGE;
    writeHash();
    renderCat();
  }
  function tagButton(t, count, sub) {
    var s = tagState(t);
    return '<button type="button" class="tag ' + s + (sub ? ' sub' : '') + '" data-t="' + t + '" aria-pressed="' + (s ? 'true' : 'false') + '"' +
      ' title="' + (s === 'inc' ? 'Included: choose again to let it go' : s === 'exc' ? 'Excluded: choose again to let it go' : mode === 'inc' ? 'Show only books with this tag' : 'Hide books with this tag') + '">' +
      '<span class="tv">' + esc(tags[t][1]) + '</span>' + (count != null ? '<span class="tc">' + num(count) + '</span>' : '') + '</button>';
  }
  function tagMatches(t, tq) {
    return fold(tags[t][1]).indexOf(tq) >= 0 || (syn[t] || []).some(function (s) { return fold(s).indexOf(tq) >= 0; });
  }
  function sortTags(gk, ts, counts) {
    if (gk === 'trad') return ts.sort(function (a, b) { return ((a in order ? order[a] : 1e4) - (b in order ? order[b] : 1e4)) || (counts[b] || 0) - (counts[a] || 0); });
    if (gk === 'period' || gk === 'cent') return ts.sort(function (a, b) { return a - b; });
    return ts.sort(function (a, b) { return (counts[b] || 0) - (counts[a] || 0) || tags[a][1].localeCompare(tags[b][1]); });
  }
  /* a group of the panel: its top tags (those with no parent in the group), and under a chosen one its subtags */
  function panelGroup(gk, counts, tq) {
    var has = function (t) { return counts[t] || tagState(t); };
    var ts = [];
    for (var t = 0; t < tags.length; t++) {
      if (tags[t][0] !== gk || !has(t)) continue;
      if (tq ? tagMatches(t, tq) : !(parents[t] || []).some(function (p) { return tags[p][0] === gk; })) ts.push(t);
    }
    if (gk === 'period' && tq) for (var u = 0; u < tags.length; u++) if (tags[u][0] === 'cent' && has(u) && tagMatches(u, tq)) ts.push(u);
    if (!ts.length) return '';
    sortTags(gk, ts, counts);
    var all = openGroups[gk] || tq, cut = 8;
    var shown = all ? ts : ts.filter(function (t, i) { return i < cut || tagState(t); });
    function under(t, depth) {                     // (a chosen tag's subtags, and theirs if chosen in turn)
      if (tq || !tagState(t)) return '';
      var ks = sortTags(gk, kids[t].filter(has), counts);
      return ks.map(function (k) { return tagButton(k, counts[k] || 0, true) + under(k, depth + 1); }).join('');
    }
    var open = tq || (gk in folded ? !folded[gk] : OPEN[gk]);
    return '<details class="fgroup" data-g="' + gk + '"' + (open ? ' open' : '') + '><summary>' + esc(groupLabel(gk)) + '</summary><div class="ftags">' +
      shown.map(function (t) { return tagButton(t, counts[t] || 0) + under(t, 1); }).join('') + '</div>' +
      (ts.length > cut && !tq ? '<button type="button" class="fmore" data-g="' + gk + '">' + (openGroups[gk] ? 'Fewer' : 'All ' + ts.length) + '</button>' : '') + '</details>';
  }
  function renderCat() {
    var list = matches().sort(SORTS[state.s] || SORTS.shelf);
    list = list.filter(function (e) { return e.isColl; }).concat(list.filter(function (e) { return !e.isColl; }));
    var counts = {};
    partsOf(list).forEach(function (w) { w.all.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
    var total = works.length, nb = partsOf(list).length;     // (counted in books: a collection is its parts)
    var tq = fold($('c-tagq').value).trim();
    $('c-groups').innerHTML = PANEL.map(function (gk) { return panelGroup(gk, counts, tq); }).join('') || '<p class="fhint">No tag matches.</p>';
    var chosen = state.inc.concat(state.exc);
    $('c-chosen').innerHTML = chosen.length ? chosen.map(function (t) {
      return '<span class="chip ' + tagState(t) + '">' + (tagState(t) === 'exc' ? 'not ' : '') +
        esc(tags[t][1]) + ' <button type="button" class="x" data-t="' + t + '" aria-label="Remove">&#215;</button></span>';
    }).join('') + '<button type="button" class="clear">Clear all</button>' : state.len >= 0 || state.dif >= 0 ? '<button type="button" class="clear">Clear all</button>' : '';
    $('c-len').value = state.len; $('c-dif').value = state.dif;
    var one = state.inc.length === 1 && !state.exc.length && !state.q && state.len < 0 && state.dif < 0;   // a tag's own page
    var isFront = !narrowed() && state.s === 'shelf' && !state.sep;
    $('c-count').textContent = isFront ? '' : !narrowed() ? books(total) :
      one ? books(nb) + ' in ' + tags[state.inc[0]][1] : num(nb) + ' of ' + num(total) + ' books';
    $('c-count').classList.toggle('one', one);
    $('c-tagpage').innerHTML = one ? tagPage(state.inc[0], counts) : state.q ? tagHint(state.q) : '';
    var n = chosen.length + (state.len >= 0) + (state.dif >= 0);
    $('c-fab').textContent = n ? 'Tags (' + n + ')' : 'Narrow down by tags';
    $('c-fab').classList.toggle('on', n > 0);
    $('c-done').textContent = 'Show ' + books(nb);
    document.title = (one ? tags[state.inc[0]][1] + ' | ' : '') + 'Scriptorium | Soφia';
    if (isFront) {
      $('c-works').innerHTML = frontPage(list);
      $('c-more').hidden = true;
    } else {
      $('c-works').innerHTML = list.slice(0, state.shown).map(workItem).join('') +
        (list.length ? '' : '<li class="none">No book answers all of that.</li>');
      $('c-more').hidden = list.length <= state.shown;
    }
    $('c-q').value = state.q;
    $('c-sort').value = state.s;
  }
  /* the front page, as AO3's: each tradition at the top of the tree, its subtags with their counts, the works it leads
     with, and the way into all of it (the tag's page) */
  function frontPage(list) {
    var per = {};                  // (books, as everywhere: a collection counts its parts)
    partsOf(list).forEach(function (w) { w.all.forEach(function (t) { per[t] = (per[t] || 0) + 1; }); });
    return front.map(function (f) {
      var root = f[0], n = per[root] || 0;
      if (!n) return '';
      var lead = f[2].map(function (x) { return x[0] === 'c' ? colls[x[1]] : works[x[1]]; }).slice(0, FRONT);
      lead.forEach(function (e) { if (e.isColl) e.hit = e.parts; });
      var listed = list.filter(function (e) { return e.all.indexOf(root) >= 0; }).length;
      var subs = f[1].filter(function (s) { return per[s]; });
      return '<li class="sect"><h2><a href="' + th(root) + '">' + esc(tags[root][1]) + '</a> <span class="sn">' + books(n) + '</span></h2>' +
        (subs.length ? '<p class="subs">' + subs.map(function (s) {
          return '<a href="' + th(s) + '">' + esc(tags[s][1]) + '</a> <span class="sn">' + num(per[s]) + '</span>'; }).join(' &#183; ') + '</p>' : '') + '</li>' +
        lead.map(workItem).join('') +
        (listed > lead.length ? '<li class="sectmore"><a href="' + th(root) + '">All ' + books(n) + ' in ' + esc(tags[root][1]) + ' &#8594;</a></li>' : '');
    }).join('');
  }
  /* a tag's own page (AO3's tag page): what it's part of, and its subtags */
  function tagPage(t, counts) {
    var ps = parents[t] || [], ks = kids[t].filter(function (k) { return counts[k]; });
    var s = '';
    if (ps.length) s += '<p><span class="cg">Part of</span> ' + ps.map(function (p) { return '<a href="' + th(p) + '">' + esc(tags[p][1]) + '</a>'; }).join(', ') + '</p>';
    if (ks.length) s += '<p><span class="cg">Within it</span> ' + sortTags(tags[t][0] === 'period' ? 'cent' : tags[t][0], ks, counts).map(function (k) {
      return '<a href="' + th(k) + '">' + esc(tags[k][1]) + '</a> <span class="sn">' + num(counts[k]) + '</span>'; }).join(' &#183; ') + '</p>';
    if (syn[t]) s += '<p><span class="cg">Also called</span> ' + syn[t].map(esc).join(', ') + '</p>';
    return s;
  }
  /* a search that is a tag's name, or one of its other names: the tag offered */
  function tagHint(q) {
    var f = fold(q).trim(), hits = [];
    for (var t = 0; t < tags.length; t++) {
      if (['author', 'trans', 'diff'].indexOf(tags[t][0]) >= 0) continue;
      if (fold(tags[t][1]) === f || (syn[t] || []).some(function (s) { return fold(s) === f; })) hits.push(t);
    }
    return hits.length ? '<p>The tag ' + hits.map(function (t) { return '<a href="' + th(t) + '">' + esc(tags[t][1]) + '</a>'; }).join(', ') +
      ' has everything filed under it.</p>' : '';
  }
  function groupLabel(k) { for (var i = 0; i < groups.length; i++) if (groups[i][0] === k) return groups[i][1]; return k; }
  function tagsOf(w, g) { return w.tags.filter(function (t) { return tags[t][0] === g; }).map(function (t) { return tags[t][1]; }); }
  function span(w) {
    var c = tagsOf(w, 'cent').sort(function (a, b) { return centNum(a) - centNum(b); });
    if (!c.length) return '';
    return c.length === 1 ? c[0] : c[0].replace(/ (BC|AD)$/, (/BC$/.test(c[0]) && /AD$/.test(c[c.length - 1])) ? ' $1' : '') + '–' + c[c.length - 1];
  }
  /* the date on the right as tags: the first and last centuries, each a link to its century */
  function spanLinks(w) {
    var c = ids(w, ['cent']).sort(function (a, b) { return centNum(tags[a][1]) - centNum(tags[b][1]); });
    if (!c.length) return '';
    if (c.length === 1) return tlink(c[0]);
    var a = tags[c[0]][1], z = tags[c[c.length - 1]][1], cut = /BC$/.test(a) && /AD$/.test(z) ? null : a.replace(/^.* (BC|AD)$/, '$1');
    return '<a class="tl" href="' + location.pathname + th(c[0]) + '" target="_blank">' + esc(cut ? a.replace(/ (BC|AD)$/, '') : a) + '</a>–' + tlink(c[c.length - 1]);
  }
  /* a tag as a link: its page, in a new tab */
  function tlink(t, cls) {
    return '<a class="tl' + (cls ? ' ' + cls : '') + '" href="' + location.pathname + th(t) + '" target="_blank">' + esc(tags[t][1]) + '</a>';
  }
  function ids(w, gs) { return w.tags.filter(function (t) { return gs.indexOf(tags[t][0]) >= 0; }); }
  /* a book as AO3 shows a work: title by author, its traditions (the fandom line), the date on the right; then the
     tags: its scripture status in bold (unless it's none), kinds of writing, times and places, subjects; the figures */
  function workItem(w) {
    var au = ids(w, ['author'])[0];
    if (au != null && w.isColl && fold(w.title).indexOf(fold(tags[au][1])) >= 0) au = null;   // (not "the Talmud by Babylonian Talmud")
    var head = '<div class="bh"><h3><a class="wt" href="#' + (w.isColl ? 'col/' : 'read/') + w.slug + '">' + esc(w.title) + '</a>' +
      (au != null ? ' <span class="by">by</span> ' + tlink(au, 'au') : '') + '</h3>' +
      '<p class="fand">' + ids(w, ['trad', 'school']).map(function (t) { return tlink(t); }).join(', ') + '</p>' +
      '<p class="bdate">' + spanLinks(w) + '</p></div>';
    var list = ids(w, ['status']).filter(function (t) { return tags[t][1] !== 'Not scripture'; }).map(function (t) { return '<li class="warn">' + tlink(t) + '</li>'; })
      .concat(ids(w, ['genre', 'form']).map(function (t) { return '<li class="rel">' + tlink(t) + '</li>'; }))
      .concat(ids(w, ['period', 'region']).map(function (t) { return '<li class="chr">' + tlink(t) + '</li>'; }))
      .concat(ids(w, ['subj']).map(function (t) { return '<li class="free">' + tlink(t) + '</li>'; }));
    var stat = function (label, v) { return v === '' || v == null ? '' : '<span class="st"><span class="sk">' + label + ':</span> ' + v + '</span>'; };
    var lang = ids(w, ['lang']).map(function (t) { return tlink(t); }).join(', ');
    var tr = ids(w, ['trans']).map(function (t) { return tlink(t); }).join(', ');
    var diff = ids(w, ['diff']).map(function (t) { return tlink(t); }).join(', ');
    var extra = '', series = '';
    if (w.isColl) extra = '<p class="ckind">Series of ' + num(w.parts.length) + ' ' + unitPl(w, w.parts.length) + '</p><p class="cdesc">' + esc(w.desc) + '</p>';
    else if (w.colls.length) {
      var sum = w.colls.map(function (k) { return colls[k].summ[w.i]; }).filter(Boolean)[0];
      if (sum) extra = '<p class="cdesc">' + esc(sum) + '</p>';
      series = '<p class="series">' + w.colls.slice().sort(function (a, b) { return colls[a].parts.length - colls[b].parts.length; }).map(function (k) { var c = colls[k];
        return c.unit + ' <b>' + (c.parts.indexOf(w.i) + 1) + '</b> of <a href="#col/' + c.slug + '">' + esc(c.title) + '</a>'; }).join('<span class="ssep"></span>') + '</p>';
    }
    return '<li class="blurb' + (w.isColl ? ' isColl' : '') + '">' + head + extra + (list.length ? '<ul class="btags">' + list.join('') + '</ul>' : '') + series +
      '<p class="stats">' + stat('Language', lang) + stat('Translator', tr) + stat('Words', num(w.words)) +
      (w.isColl ? stat(unitPl(w, 2).replace(/^./, function (x) { return x.toUpperCase(); }), num(w.parts.length)) :
        stat('Chapters', w.chapters > 1 ? num(w.chapters) : '')) + stat('Difficulty', diff) +
      (w.hex ? '<span class="st"><a href="' + w.hex + '">In the Hexapla</a></span>' : '') + '</p></li>';
  }

  // ── the reader ────────────────────────────────────────────────────────────
  var DEF = { size: 1, width: 36, num: true, run: false, whole: false };
  var opt = Object.assign({}, DEF, stored('scr-opts', {}));
  var book = null, chunks = {};
  function applyOpts() {
    MAIN.style.setProperty('--scr-size', opt.size);
    MAIN.style.setProperty('--scr-width', opt.width + 'rem');
    $('r-text').classList.toggle('nonum', !opt.num);
    $('r-size').value = opt.size; $('r-size').nextElementSibling.textContent = (+opt.size).toFixed(2).replace(/\.?0+$/, '') + '×';
    $('r-width').value = opt.width; $('r-width').nextElementSibling.textContent = 'about ' + Math.round(opt.width * 2.1) + ' letters';
    $('r-num').checked = opt.num; $('r-run').checked = opt.run;
  }
  /* the text's own emphasis: ** bold **, * italic *, nested either way (Sefaria's Talmud sets the Mishnah in bold and
     Hebrew words in italic inside it, so "***" can shut both); read as runs of asterisks with a stack, so each tag
     closes where it should and none is left open */
  function inline(s) {
    s = s.replace(/\b(MISHNA|GEMARA):(?=\S)/g, '$1: ');     // (Sefaria runs these headings into the text)
    var out = '', stack = [];
    function close(tag) {              // (shut tag; anything opened inside it is shut and opened again after)
      var again = [];
      while (stack.length) { var t = stack.pop(); out += '</' + t + '>'; if (t === tag) break; again.unshift(t); }
      again.forEach(function (t) { out += '<' + t + '>'; stack.push(t); });
    }
    function flip(tag) { if (stack.indexOf(tag) >= 0) close(tag); else { out += '<' + tag + '>'; stack.push(tag); } }
    esc(s).split(/(\*{1,3})/).forEach(function (part, k) {
      if (k % 2 === 0) { out += part; return; }
      if (part === '***') {
        var b = stack.indexOf('b') >= 0, i = stack.indexOf('i') >= 0;
        if (b && i) { close(stack[stack.length - 1]); close(stack[stack.length - 1]); }
        else if (b || i) { flip(b ? 'b' : 'i'); flip(b ? 'i' : 'b'); }
        else { flip('b'); flip('i'); }
      } else flip(part === '**' ? 'b' : 'i');
    });
    if (stack.length)                  // (a stray asterisk, a footnote mark: pairs only, the rest left as they are)
      return esc(s).replace(/\*\*([^\n]+?)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+?)\*/g, '<i>$1</i>');
    return out;
  }
  /* a verse's text as paragraphs: a blank line parts paragraphs, a single line break is kept (verse) */
  function paras(t) {
    return t.split(/\n\s*\n/).map(function (p) {
      p = p.replace(/^\n+|\n+$/g, '');
      var head = /^\*[^*\n]+\*$/.test(p) || /^\*\*[^*\n]+\*\*$/.test(p);
      return { head: head, html: p.split('\n').map(inline).join('<br>'), poem: p.indexOf('\n') >= 0, prose: /[^\n]{131}|^\*\*[^*\n]+\*\*\n[^\n]+$/.test(p) };      // (prose: a speech under its speaker's name, not lines of verse)
    }).filter(function (p) { return p.html; });
  }
  function renderChapter(rows, ch) {
    var html = '', run = '';
    function flush() { if (run) { html += '<p>' + run + '</p>'; run = ''; } }
    rows.forEach(function (r) {
      // (each verse or section a place of its own: #read/<slug>/<chapter>/<verse>, its number the link)
      var n = '<sup class="vn" id="v' + ch + '-' + esc(r[0]) + '"><a href="#read/' + book.slug + '/' + ch + '/' + encodeURIComponent(r[0]) + '">' + esc(r[0]) + '</a></sup>';
      var ps = paras(r[1]);
      ps.forEach(function (p, i) {
        var lead = i === 0 ? n : '';
        if (p.head) { flush(); html += '<p class="h">' + p.html + '</p>'; return; }
        if (opt.run && !p.poem && ps.length === 1) { run += (run ? ' ' : '') + lead + p.html; return; }
        flush();
        html += '<p' + (p.poem && !p.prose ? ' class="poem"' : '') + '>' + lead + p.html + '</p>';
      });
    });
    flush();
    return html;
  }
  function chapterLabel(l, count) { return count === 1 ? '' : l; }
  function chunkOf(b, k) { return chunks[k] || (chunks[k] = get(BASE + b.slug + '/' + k + '.json')); }

  /* the entire book on one page: its chunks appended in order as the reader nears the end (a long book is never
     fetched all at once), each chapter under its heading; the chapter in view is shown in the picker and remembered */
  var wholeOf = null, wholeNext = 0, wholeBusy = null;
  function toVerse(n, v) { var e = v && $('v' + n + '-' + v); if (!e) return false; (e.closest('p') || e).scrollIntoView(); return true; }
  function showWhole(b, n, v) {
    var chunkCount = b.ch[b.ch.length - 1][1] + 1;
    document.title = b.t + ' | Scriptorium | Soφia';
    $('r-chname').hidden = true;
    pager(b, n, true);
    if (wholeOf !== b.slug) {
      wholeOf = b.slug; wholeNext = 0; wholeBusy = null;
      $('r-text').innerHTML = '';
    }
    function more() {
      if (wholeBusy) return wholeBusy;
      if (wholeNext >= chunkCount) return Promise.resolve();
      var k = wholeNext, first = b.ch.findIndex(function (x) { return x[1] === k; });
      wholeBusy = chunkOf(b, k).then(function (rows) {
        if (wholeOf !== b.slug) return;
        $('r-text').insertAdjacentHTML('beforeend', rows.map(function (r, j) {
          return '<section class="wch" data-n="' + (first + j + 1) + '"><h2 class="chhead" id="ch-' + (first + j + 1) + '">' +
            esc(b.ch[first + j][0]) + '</h2>' + renderChapter(r[1], first + j + 1) + '</section>';
        }).join(''));
        wholeNext = k + 1;
        wholeBusy = null;
        $('r-more').hidden = wholeNext >= chunkCount;
      });
      return wholeBusy;
    }
    wholeMore = more;
    var want = b.ch[n - 1][1];
    function upTo() { return wholeNext > want ? Promise.resolve() : more().then(upTo); }
    return upTo().then(function () {
      if (toVerse(n, v)) return;
      if (n === 1) window.scrollTo(0, 0);
      else { var h = $('ch-' + n); if (h) h.scrollIntoView(); }
    });
  }
  var wholeMore = null;
  function wholeScroll() {            // the chapter at the top of the screen; and more of the book near its end
    if (!wholeOf || $('reader').hidden) return;
    var secs = $('r-text').querySelectorAll('.wch'), cur = null;
    for (var i = 0; i < secs.length; i++) { if (secs[i].getBoundingClientRect().top < 120) cur = secs[i]; else break; }
    if (cur && book) {
      var n = +cur.dataset.n;
      if (+$('r-ch').value !== n) {
        $('r-ch').value = n;
        store('scr-place-' + book.slug, n);
        history.replaceState(null, '', '#read/' + book.slug + '/' + n);
      }
    }
    if (wholeMore && $('r-text').getBoundingClientRect().bottom < innerHeight * 3) wholeMore();
  }
  /* a book that is part of a collection: which one it's being read in (the one last opened, else its first), its
     place there, and the pager going on into the next part at the end, back into the last one at the start */
  function collFor(w) {
    if (!w || !w.colls.length) return null;
    var v = null;
    try { v = collBy[sessionStorage.getItem('scr-via')]; } catch (e) {}
    return v && v.parts.indexOf(w.i) >= 0 ? v : colls[w.colls[0]];
  }
  function pager(b, n, whole) {
    var count = b.ch.length, w = workBy[b.slug], c = collFor(w), pos = c ? c.parts.indexOf(w.i) : -1;
    var pw = c && pos > 0 ? works[c.parts[pos - 1]] : null, nw = c && pos < c.parts.length - 1 ? works[c.parts[pos + 1]] : null;
    function set(a, href, label) { a.hidden = !href; if (href) { a.href = href; a.querySelector('span').textContent = label; } }
    var u = c ? c.unit.toLowerCase() : '';
    if (!whole && n > 1) set($('r-prev'), '#read/' + b.slug + '/' + (n - 1), b.ch[n - 2][0]);
    else set($('r-prev'), pw && '#read/' + pw.slug + '/' + (whole ? 1 : pw.chapters), pw && 'Previous ' + u + ': ' + shortT(c, pw));
    if (!whole && n < count) set($('r-next'), '#read/' + b.slug + '/' + (n + 1), b.ch[n][0]);
    else set($('r-next'), nw && '#read/' + nw.slug + '/1', nw && 'Next ' + u + ': ' + shortT(c, nw));
    $('r-coll').hidden = !c;
    if (c) $('r-coll').innerHTML = c.unit + ' ' + (pos + 1) + ' of ' + c.parts.length + ' in <a href="#col/' + c.slug + '">' + esc(c.title) + '</a>';
  }

  // ── a collection's own page: what it is, and its parts under their headings ─
  function showColl(slug) {
    var c = collBy[slug];
    if (!c) { location.hash = ''; return; }
    $('cat').hidden = true; $('reader').hidden = true; $('coll').hidden = false;
    try { sessionStorage.setItem('scr-via', slug); } catch (e) {}
    document.title = c.title + ' | Scriptorium | Soφia';
    var first = works[c.parts[0]];
    var lang = ids(c, ['lang']).map(function (t) { return tlink(t); }).join(', ');
    var tr = ids(c, ['trans']).map(function (t) { return tlink(t); }).join(', ');
    var row = function (k, v) { return v ? '<dt>' + k + ':</dt><dd>' + v + '</dd>' : ''; };
    var html = '<header class="shead khead"><h1>' + esc(c.title) + '</h1></header>' +
      '<dl class="sbox">' + row('Tradition', ids(c, ['trad']).map(function (t) { return tlink(t); }).join(', ')) +
      row('Written', esc(span(c))) + row('Language', lang) + row('Translation', tr) +
      row('Stats', 'Words: ' + num(c.words) + ' &#160; ' + unitPl(c, 2).replace(/^./, function (x) { return x.toUpperCase(); }) + ': ' + num(c.parts.length)) + '</dl>' +
      '<p class="kdesc">' + esc(c.desc) + '</p>' +
      '<p class="kgo"><a class="kstart" href="#read/' + first.slug + '/1">Start reading: ' + esc(shortT(c, first)) + '</a>' +
      (c.hex ? ' <a href="' + c.hex + '">Study it in the Hexapla</a>' : '') + '</p>';
    c.sections.forEach(function (s) {
      if (s[0] && (c.sections.length > 1 || s[2] > 1)) html += s[2] === 1 ? '<h2 class="ksec">' + esc(s[0]) + '</h2>' : '<h3 class="ksub">' + esc(s[0]) + '</h3>';
      if (s[1].length) html += '<ol class="works">' + s[1].map(function (p) { return workItem(works[p]); }).join('') + '</ol>';
    });
    $('k-body').innerHTML = html;
    window.scrollTo(0, 0);
  }
  function rerender() { wholeOf = null; if (book) showBook(book.slug, +$('r-ch').value); }
  function showBook(slug, n, v) {
    $('cat').hidden = true; $('coll').hidden = true; $('index').hidden = true; $('reader').hidden = false;
    var w = workBy[slug];
    var p = book && book.slug === slug ? Promise.resolve(book) : get(BASE + slug + '.json').then(function (b) {
      b.slug = slug; book = b; chunks = {};
      $('r-title').textContent = b.t;
      $('r-author').textContent = b.a || '';
      $('r-src').textContent = b.src || '';
      var hex = $('r-hex');
      hex.hidden = !(w && w.hex);
      if (w && w.hex) hex.innerHTML = '<a href="' + w.hex + '">Study this in the Hexapla</a>, with the original text beside it.';
      var sel = $('r-ch');
      sel.innerHTML = b.ch.map(function (c, i) { return '<option value="' + (i + 1) + '">' + esc(c[0]) + '</option>'; }).join('');
      sel.hidden = b.ch.length < 2;
      $('r-tags').innerHTML = w ? groups.map(function (g) {
        var ts = w.tags.filter(function (t) { return tags[t][0] === g[0]; });
        return ts.length ? '<p><span class="cg">' + esc(g[1]) + '</span> ' + ts.map(function (t) {
          return '<a href="' + th(t) + '">' + esc(tags[t][1]) + '</a>'; }).join(', ') + '</p>' : '';
      }).join('') + (w.shelf ? '<p><span class="cg">On the bot&#8217;s shelf</span> ' + esc(w.shelf) + '</p>' : '') : '';
      return b;
    });
    if (wholeOf !== slug || !opt.whole) $('r-text').innerHTML = '<p class="wait">Loading&#8230;</p>';
    p.then(function (b) {
      var count = b.ch.length;
      n = Math.min(Math.max(n || stored('scr-place-' + slug, 1), 1), count);
      store('scr-place-' + slug, n);
      $('r-whole').hidden = count < 2;
      $('r-whole').textContent = opt.whole ? 'Chapter by chapter' : 'Entire book';
      if (opt.whole && count > 1) return showWhole(b, n, v);
      wholeOf = null;
      $('r-more').hidden = true;
      var c = b.ch[n - 1], k = c[1];
      document.title = b.t + (count > 1 ? ', ' + c[0] : '') + ' | Scriptorium | Soφia';
      $('r-ch').value = n;
      $('r-chname').textContent = chapterLabel(c[0], count);
      $('r-chname').hidden = count < 2;
      pager(b, n, false);
      return chunkOf(b, k).then(function (rows) {
        if (book !== b || +$('r-ch').value !== n) return;
        // (a chunk holds a run of chapters in order: this one's place in it)
        var mine = rows[n - 1 - b.ch.findIndex(function (x) { return x[1] === k; })];
        $('r-text').innerHTML = mine ? renderChapter(mine[1], n) : '<p class="wait">This chapter is missing.</p>';
        if (!toVerse(n, v)) window.scrollTo(0, 0);
      });
    }).catch(function () {
      $('r-text').innerHTML = '<p class="wait">This book couldn&#8217;t be loaded. <a href="#">Back to the catalogue</a>.</p>';
    });
  }

  // ── every title A to Z on one page, for the browser's own find; series with their books, books once each ──
  function sortKey(s) { return fold(s).replace(/^(the|a|an) /, ''); }
  var indexHtml = null;
  function showIndex() {
    $('cat').hidden = true; $('reader').hidden = true; $('coll').hidden = true; $('index').hidden = false;
    document.title = 'A–Z index | Scriptorium | Soφia';
    if (!indexHtml) {
      var all = colls.concat(works).map(function (w) { return { w: w, k: sortKey(w.title) }; })
        .sort(function (a, b) { return a.k.localeCompare(b.k, 'en'); });
      var by = {}, letters = [];
      all.forEach(function (e) {
        var L = /^[a-z]/.test(e.k) ? e.k.charAt(0).toUpperCase() : '#';
        if (!by[L]) { by[L] = []; letters.push(L); }
        by[L].push(e.w);
      });
      indexHtml = '<header class="shead"><h1>A&#8211;Z index</h1><p>Every title in the Scriptorium: ' + num(works.length) + ' books and ' + num(colls.length) + ' series. Use your browser&#8217;s find (Ctrl+F) to look for one.</p></header>' +
        '<p class="azjump">' + letters.map(function (L) { return '<a href="#index" data-l="' + L + '">' + L + '</a>'; }).join(' ') + '</p>' +
        letters.map(function (L) {
          return '<h2 class="azl" id="az-' + L + '">' + L + '</h2><ul class="azlist">' + by[L].map(function (w) {
            return '<li><a href="#' + (w.isColl ? 'col/' : 'read/') + w.slug + '">' + esc(w.title) + '</a>' + (w.isColl ? ' <span class="azs">series</span>' : '') +
              (w.author && fold(w.title).indexOf(fold(w.author)) < 0 ? ' <span class="aza">' + esc(w.author) + '</span>' : '') + '</li>';
          }).join('') + '</ul>';
        }).join('');
    }
    $('z-body').innerHTML = indexHtml;
    window.scrollTo(0, 0);
  }
  // ── every title by century, each under its earliest; one that spans more shows its range; all of them,
  // or a tradition's (#dates/judaism) ──
  var datesHtml = {};
  function tradPicker(t) {
    var n = {}, seen = {}, out = '';
    works.forEach(function (w) { w.all.forEach(function (x) { n[x] = (n[x] || 0) + 1; }); });
    (function walk(ts, depth) {
      sortTags('trad', ts.filter(function (x) { return n[x] && !seen[x]; }), n).forEach(function (x) {
        if (seen[x]) return;
        seen[x] = 1;
        out += '<option value="' + slugs[x] + '"' + (x === t ? ' selected' : '') + '>' + '&#160;&#160;&#160;'.repeat(depth) + esc(tags[x][1]) + '</option>';
        walk(kids[x].slice(), depth + 1);
      });
    })(front.map(function (f) { return f[0]; }), 0);
    return '<select id="z-trad" aria-label="Tradition" autocomplete="off"><option value="">All traditions</option>' + out + '</select>';
  }
  function showDates(slug) {
    var t = slug ? tagOf(slug) : null, key = t == null ? '' : t;
    if (t != null && tags[t][0] !== 'trad') { t = null; key = ''; }
    $('cat').hidden = true; $('reader').hidden = true; $('coll').hidden = true; $('index').hidden = false;
    document.title = 'Chronological index | Scriptorium | Soφia';
    if (!datesHtml[key]) {
      var mine = function (w) { return t == null || w.all.indexOf(t) >= 0; }, nb = works.filter(mine).length, nc = colls.filter(mine).length;
      var last = function (w) { return Math.max.apply(null, tagsOf(w, 'cent').map(centNum)); };
      var all = colls.concat(works).filter(mine).map(function (w) { return { w: w, a: w.date, z: last(w) }; })
        .sort(function (x, y) { return x.a - y.a || x.z - y.z || x.w.i - y.w.i; });
      var by = {}, cents = [];
      all.forEach(function (e) { if (!by[e.a]) { by[e.a] = []; cents.push(e.a); } by[e.a].push(e); });
      var ord = function (c) { var n = Math.abs(c), t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
      var jump = function (era, list) { return !list.length ? '' : era + ' ' + list.map(function (c) { return '<a href="#dates" data-l="' + c + '">' + ord(c) + '</a>'; }).join(' '); };
      datesHtml[key] = '<header class="shead"><h1>Chronological index</h1><p>' + (t == null ? 'Every title in the Scriptorium' : esc(tags[t][1])) + ': ' + books(nb) + (nc ? ' and ' + num(nc) + ' series' : '') + ', each under its earliest century.</p></header>' +
        '<p class="zpick">' + tradPicker(t) + '</p>' +
        '<p class="azjump dates">' + jump('BC', cents.filter(function (c) { return c < 0; })) + ' ' + jump('AD', cents.filter(function (c) { return c > 0; })) + '</p>' +
        cents.map(function (c) {
          return '<h2 class="azl" id="az-' + c + '">' + ord(c) + ' century ' + (c < 0 ? 'BC' : 'AD') + '</h2><ul class="azlist">' + by[c].map(function (e) {
            var w = e.w;
            return '<li><a href="#' + (w.isColl ? 'col/' : 'read/') + w.slug + '">' + esc(w.title) + '</a>' + (w.isColl ? ' <span class="azs">series</span>' : '') +
              (w.author && fold(w.title).indexOf(fold(w.author)) < 0 ? ' <span class="aza">' + esc(w.author) + '</span>' : '') +
              (e.z !== e.a ? ' <span class="azd">' + esc(span(w)) + '</span>' : '') + '</li>';
          }).join('') + '</ul>';
        }).join('');
    }
    $('z-body').innerHTML = datesHtml[key];
    window.scrollTo(0, 0);
  }
  // the search's suggestions: titles that start with what's typed, then titles that contain it; series first
  var sugg = [], suggAt = -1;
  function suggest() {
    var q = fold($('c-q').value).trim();
    if (q.length < 2) return hideSugg();
    var starts = [], has = [];
    colls.concat(works).forEach(function (w) {
      var k = sortKey(w.title), f = fold(w.title);
      if (k.indexOf(q) === 0 || f.indexOf(q) === 0) starts.push(w); else if (f.indexOf(q) >= 0) has.push(w);
    });
    var byLen = function (a, b) { return (b.isColl ? 1 : 0) - (a.isColl ? 1 : 0) || a.title.length - b.title.length; };
    sugg = starts.sort(byLen).concat(has.sort(byLen)).slice(0, 8);
    suggAt = -1;
    if (!sugg.length) return hideSugg();
    $('c-sugg').innerHTML = sugg.map(function (w, i) {
      return '<li role="option" id="sg-' + i + '" data-i="' + i + '">' + esc(w.title) + (w.isColl ? ' <span class="azs">series</span>' : w.author && fold(w.title).indexOf(fold(w.author)) < 0 ? ' <span class="aza">' + esc(w.author) + '</span>' : '') + '</li>';
    }).join('');
    $('c-sugg').hidden = false; $('c-q').setAttribute('aria-expanded', 'true');
  }
  function hideSugg() { sugg = []; suggAt = -1; $('c-sugg').hidden = true; $('c-q').setAttribute('aria-expanded', 'false'); }
  function goSugg(i) { var w = sugg[i]; hideSugg(); if (w) location.hash = (w.isColl ? 'col/' : 'read/') + w.slug; }
  function markSugg() {
    [].forEach.call($('c-sugg').children, function (li, i) { li.classList.toggle('on', i === suggAt); });
    if (suggAt >= 0) $('c-q').setAttribute('aria-activedescendant', 'sg-' + suggAt); else $('c-q').removeAttribute('aria-activedescendant');
  }

  // ── routes and controls ───────────────────────────────────────────────────
  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    var m = /^read\/([^/]+)(?:\/(\d+)(?:\/([^/]+))?)?$/.exec(h);
    if (m) { showBook(m[1], m[2] ? +m[2] : null, m[3]); return; }
    var k = /^col\/([^/]+)$/.exec(h);
    if (k) { $('index').hidden = true; showColl(k[1]); return; }
    if (h === 'index') { showIndex(); return; }
    var dm = /^dates(?:\/([^/]+))?$/.exec(h);
    if (dm) { showDates(dm[1]); return; }
    $('reader').hidden = true; $('coll').hidden = true; $('index').hidden = true; $('cat').hidden = false;
    document.title = 'Scriptorium | Soφia';
    readHash();
    renderCat();
  }
  function wire() {
    $('c-groups').addEventListener('click', function (e) {
      var b = e.target.closest('.tag'), m = e.target.closest('.fmore');
      if (b) choose(+b.dataset.t);
      if (m) { openGroups[m.dataset.g] = !openGroups[m.dataset.g]; renderCat(); }
    });
    $('c-groups').addEventListener('toggle', function (e) {      // (a group opened or shut stays so)
      var d = e.target;
      if (d.matches && d.matches('details.fgroup') && !$('c-tagq').value) folded[d.dataset.g] = !d.open;
    }, true);
    $('facets').querySelector('.fmode').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      mode = b.dataset.m;
      this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      $('c-hint').textContent = mode === 'inc' ? 'Choose tags the books must have.' : 'Choose tags to hide books that have them.';
      $('facets').classList.toggle('excl', mode === 'exc');
      renderCat();
    });
    $('r-whole').addEventListener('click', function () { opt.whole = !opt.whole; store('scr-opts', opt); rerender(); });
    $('r-more').addEventListener('click', function () { if (wholeMore) wholeMore(); });
    var stimer;
    window.addEventListener('scroll', function () { if (!stimer) stimer = setTimeout(function () { stimer = null; wholeScroll(); }, 150); }, { passive: true });
    var ttimer;
    $('c-tagq').addEventListener('input', function () { clearTimeout(ttimer); ttimer = setTimeout(renderCat, 120); });
    $('c-chosen').addEventListener('click', function (e) {
      var x = e.target.closest('.x');
      if (x) { var t = +x.dataset.t; state.inc = state.inc.filter(function (y) { return y !== t; }); state.exc = state.exc.filter(function (y) { return y !== t; }); }
      else if (e.target.closest('.clear')) { state.inc = []; state.exc = []; state.len = -1; state.dif = -1; }
      else return;
      state.shown = PAGE; writeHash(); renderCat();
    });
    var timer;
    $('c-q').addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = $('c-q').value; state.shown = PAGE; writeHash(); renderCat(); }, 150);
      suggest();
    });
    $('c-q').addEventListener('keydown', function (e) {
      if ($('c-sugg').hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); suggAt = e.key === 'ArrowDown' ? (suggAt + 1 < sugg.length ? suggAt + 1 : -1) : (suggAt < 0 ? sugg.length - 1 : suggAt - 1); markSugg(); }
      else if (e.key === 'Enter' && suggAt >= 0) { e.preventDefault(); goSugg(suggAt); }
      else if (e.key === 'Escape') hideSugg();
    });
    $('c-sugg').addEventListener('mousedown', function (e) { var li = e.target.closest('li'); if (li) { e.preventDefault(); goSugg(+li.dataset.i); } });
    $('c-q').addEventListener('blur', function () { setTimeout(hideSugg, 100); });
    $('index').addEventListener('click', function (e) {
      var a = e.target.closest('.azjump a'); if (!a) return;
      e.preventDefault(); var h = document.getElementById('az-' + a.dataset.l); if (h) h.scrollIntoView();
    });
    $('index').addEventListener('change', function (e) {
      if (e.target.id === 'z-trad') location.hash = 'dates' + (e.target.value ? '/' + e.target.value : '');
    });
    $('c-search').addEventListener('submit', function (e) { e.preventDefault(); });
    $('c-sort').addEventListener('change', function () { state.s = this.value; writeHash(); renderCat(); });
    // length and difficulty: ranges, chosen from a list
    $('c-len').innerHTML = '<option value="-1">Any length</option>' + LENS.map(function (l, i) { return '<option value="' + i + '">' + esc(l[2]) + '</option>'; }).join('');
    var RANK = { Accessible: 0, Moderate: 1 };
    var difs = []; for (var t = 0; t < tags.length; t++) if (tags[t][0] === 'diff') difs.push(t);
    difs.sort(function (a, b) { return ((tags[a][1] in RANK ? RANK[tags[a][1]] : 2) - (tags[b][1] in RANK ? RANK[tags[b][1]] : 2)) || tags[a][1].length - tags[b][1].length; });
    $('c-dif').innerHTML = '<option value="-1">Any difficulty</option>' + difs.map(function (t) { return '<option value="' + t + '">' + esc(tags[t][1]) + '</option>'; }).join('');
    $('c-len').addEventListener('change', function () { state.len = +this.value; state.shown = PAGE; writeHash(); renderCat(); });
    $('c-dif').addEventListener('change', function () { state.dif = +this.value; state.shown = PAGE; writeHash(); renderCat(); });
    $('c-more').addEventListener('click', function () { state.shown += PAGE * 2; renderCat(); });
    $('r-ch').addEventListener('change', function () { location.hash = 'read/' + book.slug + '/' + this.value; });
    $('r-opts').addEventListener('input', function (e) {
      if (e.target.id === 'r-size') opt.size = +e.target.value;
      else if (e.target.id === 'r-width') opt.width = +e.target.value;
      else return;
      store('scr-opts', opt); applyOpts();
    });
    $('r-opts').addEventListener('change', function (e) {
      if (e.target.id === 'r-num') opt.num = e.target.checked;
      else if (e.target.id === 'r-run') { opt.run = e.target.checked; store('scr-opts', opt); rerender(); return; }
      else return;
      store('scr-opts', opt); applyOpts();
    });
    $('r-opts').querySelector('.oreset').addEventListener('click', function () {
      var rerun = opt.run !== DEF.run || opt.whole !== DEF.whole;
      opt = Object.assign({}, DEF); store('scr-opts', opt); applyOpts();
      if (rerun) rerender();
    });
    // (the chapter picker lets go of the arrow keys once a chapter is chosen)
    $('r-ch').addEventListener('change', function () { this.blur(); });
    document.addEventListener('keydown', function (e) {
      if ($('reader').hidden || e.target.closest('input, select, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
      var a = e.key === 'ArrowLeft' ? $('r-prev') : e.key === 'ArrowRight' ? $('r-next') : null;
      if (a && !a.hidden) location.hash = a.getAttribute('href');
    });
    // on a phone the panel is a sheet, opened by a button that floats over the list
    function sheet(open) {
      $('facets').classList.toggle('sheet', open);
      document.documentElement.classList.toggle('sheet-open', open);
      if (!open) $('c-count').scrollIntoView({ block: 'start' });
    }
    $('c-fab').addEventListener('click', function () { sheet(true); });
    $('c-done').addEventListener('click', function () { sheet(false); });
    $('facets').querySelector('summary').addEventListener('click', function (e) {
      e.preventDefault();                                     // (the panel never folds; on a phone its heading shuts the sheet)
      if ($('facets').classList.contains('sheet')) sheet(false);
    });
    window.addEventListener('hashchange', function () { if ($('facets').classList.contains('sheet') && !$('reader').hidden) sheet(false); });
    window.addEventListener('hashchange', route);
  }
  applyOpts();
  load().then(function () { wire(); route(); }).catch(function () {
    $('c-works').innerHTML = '<li class="none">The catalogue couldn&#8217;t be loaded.</li>';
  });
})();
