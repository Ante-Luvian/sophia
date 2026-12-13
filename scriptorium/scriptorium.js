/* sophia.antepub.org/scriptorium/: the ScriptureBot library for plain reading. The catalogue (catalogue.json: every work
   with its tags) is filtered by tag, AO3 fashion: a tag chosen once is required, chosen again is left out, a third time
   is let go. A work's text comes from the texts repository (data-texts), a run of chapters at a time.
   Routes: #  the catalogue;  #?t=3.-17&q=word&s=date  a filtered catalogue;  #read/<slug>/<chapter>  a book. */
(function () {
  'use strict';
  var MAIN = document.getElementById('scriptorium');
  if (!MAIN) return;
  var BASE = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? '/texts-local/' : MAIN.dataset.texts;
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 60;
  var cat, groups, tags, works, byTag, workBy = {}, colls = [], collBy = {};
  var state = { inc: [], exc: [], q: '', s: 'shelf', shown: PAGE, sep: false };
  var openGroups = {};

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fold(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function get(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function stored(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function num(n) { return n.toLocaleString('en-GB'); }

  // ── the catalogue ─────────────────────────────────────────────────────────
  function centNum(label) {
    var m = /^(\d+)\S* c\. (BC|AD)/.exec(label);
    return m ? (m[2] === 'BC' ? -m[1] : +m[1]) : null;
  }
  function load() {
    return get(MAIN.dataset.catalogue).then(function (c) {
      cat = c;
      groups = c.groups;                 // [[key, label]...]
      tags = c.tags;                     // [[group, value]...]
      works = c.works.map(function (w, i) {
        var o = { i: i, slug: w[0], title: w[1], author: w[2], words: w[3], tags: w[4], hex: w[5], shelf: w[6], chapters: w[7] || 1 };
        o.key = fold(w[1] + ' ' + w[2]);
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
          parts: parts, unit: ex.unit || 'Part', open: !!ex.open, add: ex.add || [], drop: ex.drop || [] };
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
    });
  }
  function readHash() {
    var h = location.hash.slice(1);
    var p = new URLSearchParams(h.charAt(0) === '?' ? h.slice(1) : '');
    var t = (p.get('t') || '').split('.').filter(Boolean).map(Number);
    state.inc = t.filter(function (x) { return x >= 0 && !Object.is(x, -0) && tags[x]; });
    state.exc = t.filter(function (x) { return x < 0 || Object.is(x, -0); }).map(function (x) { return -x - 1; }).filter(function (x) { return tags[x]; });
    state.q = p.get('q') || '';
    state.s = p.get('s') || 'shelf';
    state.sep = p.get('p') === '1';
    state.shown = PAGE;
  }
  function writeHash() {
    var t = state.inc.map(String).concat(state.exc.map(function (x) { return String(-x - 1); }));
    var p = [];
    if (t.length) p.push('t=' + t.join('.'));
    if (state.q) p.push('q=' + encodeURIComponent(state.q));
    if (state.s !== 'shelf') p.push('s=' + state.s);
    if (state.sep) p.push('p=1');
    var h = p.length ? '#?' + p.join('&') : '#';
    if (location.hash !== h && !(h === '#' && !location.hash)) history.replaceState(null, '', h === '#' ? location.pathname : h);
  }
  function test(ts, key, q) {
    for (var i = 0; i < state.inc.length; i++) if (ts.indexOf(state.inc[i]) < 0) return false;
    for (var j = 0; j < state.exc.length; j++) if (ts.indexOf(state.exc[j]) >= 0) return false;
    for (var k = 0; k < q.length; k++) if (key.indexOf(q[k]) < 0) return false;
    return true;
  }
  function partTags(c, w) {        // (a part's tags as its collection counts them: the Tanakh's books are Jewish)
    return c.add.length || c.drop.length ? w.tags.filter(function (t) { return c.drop.indexOf(t) < 0; }).concat(c.add) : w.tags;
  }
  /* what the list shows: the books that are no collection's parts, and each collection any of whose parts answers. A
     search names the Bible's books themselves (an open collection); the checkbox lists every part on its own */
  function matches() {
    var q = fold(state.q).trim().split(/\s+/).filter(Boolean);
    var list = works.filter(function (w) { return (state.sep || !w.colls.length) && test(w.tags, w.key, q); });
    if (state.sep) return list;
    colls.forEach(function (c) {
      var hit = c.parts.filter(function (p) { return test(partTags(c, works[p]), works[p].key + ' ' + c.key, q); });
      if (!hit.length) return;
      if (c.open && q.length) {
        var own = hit.filter(function (p) { return test(partTags(c, works[p]), works[p].key, q); });
        own.forEach(function (p) { if (list.indexOf(works[p]) < 0) list.push(works[p]); });
        if (own.length && !test([], c.key, q)) return;            // (the search named books, not the collection)
      }
      c.hit = hit;
      list.push(c);
    });
    return list;
  }
  function partsOf(list) {         // the books themselves in a list of books and collections, each once
    var seen = {}, out = [];
    list.forEach(function (e) {
      (e.isColl ? e.hit.map(function (p) { return [works[p], e]; }) : [[e, null]]).forEach(function (x) {
        if (!seen[x[0].i]) { seen[x[0].i] = 1; out.push(x); }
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
  var ORDERED = { cent: true, period: true, len: true };
  function tagState(t) { return state.inc.indexOf(t) >= 0 ? 'inc' : state.exc.indexOf(t) >= 0 ? 'exc' : ''; }
  // the panel: its groups in the order a reader narrows by; which are open at first; Include or Exclude mode
  var PANEL = ['trad', 'genre', 'lang', 'period', 'cent', 'region', 'school', 'form', 'canon', 'subj', 'len', 'diff', 'orig', 'author', 'trans'];
  var OPEN = { trad: true, genre: true, lang: true };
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
  function tagButton(t, count) {
    var s = tagState(t);
    return '<button type="button" class="tag ' + s + '" data-t="' + t + '" aria-pressed="' + (s ? 'true' : 'false') + '"' +
      ' title="' + (s === 'inc' ? 'Included: choose again to let it go' : s === 'exc' ? 'Excluded: choose again to let it go' : mode === 'inc' ? 'Show only books with this tag' : 'Hide books with this tag') + '">' +
      '<span class="tv">' + esc(tags[t][1]) + '</span>' + (count != null ? '<span class="tc">' + num(count) + '</span>' : '') + '</button>';
  }
  function renderCat() {
    var list = matches().sort(SORTS[state.s] || SORTS.shelf);
    var counts = {};
    partsOf(list).forEach(function (x) { (x[1] ? partTags(x[1], x[0]) : x[0].tags).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
    var total = state.sep ? works.length : works.filter(function (w) { return !w.colls.length; }).length + colls.length;
    // the tags, by group (the panel's own order), the commonest first (centuries, periods and lengths in their own order)
    var out = '', tq = fold($('c-tagq').value).trim();
    PANEL.forEach(function (gk) {
      var g = [gk, groupLabel(gk)];
      var ts = [];
      for (var t = 0; t < tags.length; t++) if (tags[t][0] === gk && (counts[t] || tagState(t)) && (!tq || fold(tags[t][1]).indexOf(tq) >= 0)) ts.push(t);
      if (!ts.length) return;
      if (ORDERED[gk]) ts.sort(function (a, b) { return a - b; });
      else ts.sort(function (a, b) { return (counts[b] || 0) - (counts[a] || 0) || tags[a][1].localeCompare(tags[b][1]); });
      if (gk === 'cent') ts.sort(function (a, b) { return centNum(tags[a][1]) - centNum(tags[b][1]); });
      var all = openGroups[gk] || tq, cut = 8;
      var shown = all ? ts : ts.filter(function (t, i) { return i < cut || tagState(t); });
      var open = tq || (gk in folded ? !folded[gk] : OPEN[gk]);
      out += '<details class="fgroup" data-g="' + gk + '"' + (open ? ' open' : '') + '><summary>' + esc(g[1]) + '</summary><div class="ftags">' +
        shown.map(function (t) { return tagButton(t, counts[t] || 0); }).join('') + '</div>' +
        (ts.length > cut && !tq ? '<button type="button" class="fmore" data-g="' + gk + '">' + (openGroups[gk] ? 'Fewer' : 'All ' + ts.length) + '</button>' : '') + '</details>';
    });
    $('c-groups').innerHTML = out || '<p class="fhint">No tag matches.</p>';
    var chosen = state.inc.concat(state.exc);
    $('c-chosen').innerHTML = chosen.length ? chosen.map(function (t) {
      return '<span class="chip ' + tagState(t) + '">' + (tagState(t) === 'exc' ? 'not ' : '') +
        esc(tags[t][1]) + ' <button type="button" class="x" data-t="' + t + '" aria-label="Remove">&#215;</button></span>';
    }).join('') + '<button type="button" class="clear">Clear all</button>' : '';
    var one = state.inc.length === 1 && !state.exc.length && !state.q;      // a tag's own page, as AO3 has
    $('c-count').textContent = !state.q && !chosen.length ? num(total) + ' books' :
      one ? num(list.length) + (list.length === 1 ? ' book' : ' books') + ' in ' + tags[state.inc[0]][1] :
      num(list.length) + ' of ' + num(total) + ' books';
    $('c-count').classList.toggle('one', one);
    $('c-fab').textContent = chosen.length ? 'Tags (' + chosen.length + ')' : 'Narrow down by tags';
    $('c-fab').classList.toggle('on', chosen.length > 0);
    $('c-done').textContent = 'Show ' + num(list.length) + (list.length === 1 ? ' book' : ' books');
    document.title = (one ? tags[state.inc[0]][1] + ' | ' : '') + 'Scriptorium | Soφia';
    $('c-works').innerHTML = list.slice(0, state.shown).map(workItem).join('') +
      (list.length ? '' : '<li class="none">No book has all of those tags.</li>');
    $('c-more').hidden = list.length <= state.shown;
    $('c-q').value = state.q;
    $('c-sort').value = state.s;
    $('c-sep').checked = state.sep;
  }
  function groupLabel(k) { for (var i = 0; i < groups.length; i++) if (groups[i][0] === k) return groups[i][1]; return k; }
  function tagsOf(w, g) { return w.tags.filter(function (t) { return tags[t][0] === g; }).map(function (t) { return tags[t][1]; }); }
  function span(w) {
    var c = tagsOf(w, 'cent').sort(function (a, b) { return centNum(a) - centNum(b); });
    if (!c.length) return '';
    return c.length === 1 ? c[0] : c[0].replace(/ (BC|AD)$/, (/BC$/.test(c[0]) && /AD$/.test(c[c.length - 1])) ? ' $1' : '') + '–' + c[c.length - 1];
  }
  /* a tag as a link: choosing it adds it to the filters */
  function tlink(t, cls) {
    return '<a class="tl' + (cls ? ' ' + cls : '') + '" href="/scriptorium/#?t=' + t + '" target="_blank">' + esc(tags[t][1]) + '</a>';
  }
  function ids(w, gs) { return w.tags.filter(function (t) { return gs.indexOf(tags[t][0]) >= 0; }); }
  /* a book as AO3 shows a work: title by author, its traditions under it, the date on the right; then every tag,
     the canon first in bold, genres and schools boxed, places and times, subjects; the shelf; the figures */
  function workItem(w) {
    var au = ids(w, ['author'])[0];
    if (au != null && w.isColl && fold(w.title).indexOf(fold(tags[au][1])) >= 0) au = null;   // (not "the Talmud by Babylonian Talmud")
    var head = '<div class="bh"><h3><a class="wt" href="#' + (w.isColl ? 'col/' : 'read/') + w.slug + '">' + esc(w.title) + '</a>' +
      (au != null ? ' <span class="by">by</span> ' + tlink(au, 'au') : '') + '</h3>' +
      '<p class="fand">' + ids(w, ['trad', 'school']).map(function (t) { return tlink(t); }).join(', ') + '</p>' +
      '<p class="bdate">' + esc(span(w)) + '</p></div>';
    var list = ids(w, ['canon']).map(function (t) { return '<li class="warn">' + tlink(t) + '</li>'; })
      .concat(ids(w, ['genre', 'form']).map(function (t) { return '<li class="rel">' + tlink(t) + '</li>'; }))
      .concat(ids(w, ['period', 'region']).map(function (t) { return '<li class="chr">' + tlink(t) + '</li>'; }))
      .concat(ids(w, ['subj']).map(function (t) { return '<li class="free">' + tlink(t) + '</li>'; }));
    var stat = function (label, v) { return v === '' || v == null ? '' : '<span class="st"><span class="sk">' + label + ':</span> ' + v + '</span>'; };
    var lang = ids(w, ['lang']).map(function (t) { return tlink(t); }).join(', ');
    var tr = ids(w, ['trans']).map(function (t) { return tlink(t); }).join(', ');
    var diff = ids(w, ['diff']).map(function (t) { return tlink(t); }).join(', ');
    var extra = '';
    if (w.isColl) {
      extra = '<p class="cdesc">' + esc(w.desc) + '</p>';
      if (w.hit.length < w.parts.length) {
        var show = w.hit.slice(0, 12);
        extra += '<p class="chits">' + num(w.hit.length) + ' of its ' + num(w.parts.length) + ' ' + unitPl(w, w.parts.length) + ': ' +
          show.map(function (p) { return '<a href="#read/' + works[p].slug + '">' + esc(shortT(w, works[p])) + '</a>'; }).join(', ') +
          (w.hit.length > show.length ? ', <a href="#col/' + w.slug + '">and ' + num(w.hit.length - show.length) + ' more</a>' : '') + '</p>';
      }
    } else if (w.colls.length) {
      extra = '<p class="incoll">' + w.colls.map(function (k) { var c = colls[k];
        return c.unit + ' ' + (c.parts.indexOf(w.i) + 1) + ' of ' + c.parts.length + ' in <a href="#col/' + c.slug + '">' + esc(c.title) + '</a>'; }).join('; ') + '</p>';
    }
    return '<li class="blurb' + (w.isColl ? ' isColl' : '') + '">' + head + extra + (list.length ? '<ul class="btags">' + list.join('') + '</ul>' : '') +
      (w.shelf ? '<p class="shelf">' + esc(w.shelf) + '</p>' : '') +
      '<p class="stats">' + stat('Language', lang) + stat('Translator', tr) + stat('Words', num(w.words)) +
      (w.isColl ? stat(w.unit === 'Part' ? 'Parts' : unitPl(w, 2).replace(/^./, function (x) { return x.toUpperCase(); }), num(w.parts.length)) :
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
  function inline(s) {
    return esc(s).replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+?)\*/g, '<i>$1</i>');
  }
  /* a verse's text as paragraphs: a blank line parts paragraphs, a single line break is kept (verse) */
  function paras(t) {
    return t.split(/\n\s*\n/).map(function (p) {
      p = p.replace(/^\n+|\n+$/g, '');
      var head = /^\*[^*\n]+\*$/.test(p) || /^\*\*[^*\n]+\*\*$/.test(p);
      return { head: head, html: p.split('\n').map(inline).join('<br>'), poem: p.indexOf('\n') >= 0 };
    }).filter(function (p) { return p.html; });
  }
  function renderChapter(rows) {
    var html = '', run = '';
    function flush() { if (run) { html += '<p>' + run + '</p>'; run = ''; } }
    rows.forEach(function (r) {
      var n = '<sup class="vn">' + esc(r[0]) + '</sup>';
      var ps = paras(r[1]);
      ps.forEach(function (p, i) {
        var lead = i === 0 ? n : '';
        if (p.head) { flush(); html += '<p class="h">' + p.html + '</p>'; return; }
        if (opt.run && !p.poem && ps.length === 1) { run += (run ? ' ' : '') + lead + p.html; return; }
        flush();
        html += '<p' + (p.poem ? ' class="poem"' : '') + '>' + lead + p.html + '</p>';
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
  function showWhole(b, n) {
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
            esc(b.ch[first + j][0]) + '</h2>' + renderChapter(r[1]) + '</section>';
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
    var html = '<header class="whead khead"><p class="wcoll">A collection of ' + num(c.parts.length) + ' ' + unitPl(c, c.parts.length) + '</p>' +
      (c.author && fold(c.title).indexOf(fold(c.author)) < 0 ? '<p class="wauthor">' + esc(c.author) + '</p>' : '') + '<h1>' + esc(c.title) + '</h1>' +
      '<p class="kdesc">' + esc(c.desc) + '</p>' +
      '<p class="kstats">' + num(c.words) + ' words' + (lang ? ' &#183; ' + lang : '') + (span(c) ? ' &#183; ' + esc(span(c)) : '') + '</p>' +
      '<p class="kgo"><a class="kstart" href="#read/' + first.slug + '/1">Start reading: ' + esc(shortT(c, first)) + '</a>' +
      (c.hex ? ' <a href="' + c.hex + '">Study it in the Hexapla</a>' : '') + '</p></header>';
    c.sections.forEach(function (s) {
      if (s[0] && (c.sections.length > 1 || s[2] > 1)) html += s[2] === 1 ? '<h2 class="ksec">' + esc(s[0]) + '</h2>' : '<h3 class="ksub">' + esc(s[0]) + '</h3>';
      if (!s[1].length) return;
      html += '<ol class="kparts" start="' + (c.parts.indexOf(s[1][0]) + 1) + '">' + s[1].map(function (p) {
        var w = works[p], sum = c.summ[p];
        return '<li><a href="#read/' + w.slug + '">' + esc(shortT(c, w)) + '</a>' + (sum ? ' <span class="ksum">' + esc(sum) + '</span>' : '') +
          ' <span class="kn">' + num(w.words) + ' words' + (w.chapters > 1 ? ', ' + num(w.chapters) + ' chapters' : '') + '</span></li>';
      }).join('') + '</ol>';
    });
    html += '<div class="ktags">' + ['trad', 'genre', 'form', 'period', 'region', 'subj'].map(function (g) {
      var ts = ids(c, [g]);
      return ts.length ? '<p><span class="cg">' + esc(groupLabel(g)) + '</span> ' + ts.map(function (t) { return tlink(t); }).join(', ') + '</p>' : '';
    }).join('') + '</div>';
    $('k-body').innerHTML = html;
    window.scrollTo(0, 0);
  }
  function rerender() { wholeOf = null; if (book) showBook(book.slug, +$('r-ch').value); }
  function showBook(slug, n) {
    $('cat').hidden = true; $('coll').hidden = true; $('reader').hidden = false;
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
          return '<a href="#?t=' + t + '">' + esc(tags[t][1]) + '</a>'; }).join(', ') + '</p>' : '';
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
      if (opt.whole && count > 1) return showWhole(b, n);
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
        $('r-text').innerHTML = mine ? renderChapter(mine[1]) : '<p class="wait">This chapter is missing.</p>';
        window.scrollTo(0, 0);
      });
    }).catch(function () {
      $('r-text').innerHTML = '<p class="wait">This book couldn&#8217;t be loaded. <a href="#">Back to the catalogue</a>.</p>';
    });
  }

  // ── routes and controls ───────────────────────────────────────────────────
  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    var m = /^read\/([^/]+)(?:\/(\d+))?$/.exec(h);
    if (m) { showBook(m[1], m[2] ? +m[2] : null); return; }
    var k = /^col\/([^/]+)$/.exec(h);
    if (k) { showColl(k[1]); return; }
    $('reader').hidden = true; $('coll').hidden = true; $('cat').hidden = false;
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
      else if (e.target.closest('.clear')) { state.inc = []; state.exc = []; }
      else return;
      state.shown = PAGE; writeHash(); renderCat();
    });
    var timer;
    $('c-q').addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = $('c-q').value; state.shown = PAGE; writeHash(); renderCat(); }, 150);
    });
    $('c-search').addEventListener('submit', function (e) { e.preventDefault(); });
    $('c-sort').addEventListener('change', function () { state.s = this.value; writeHash(); renderCat(); });
    $('c-sep').addEventListener('change', function () { state.sep = this.checked; state.shown = PAGE; writeHash(); renderCat(); });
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
