/* Cite on a collection's page (local pages only): the Bible page's Cite (cite.js) for collection.js's texts. Click a
   verse number, shift-click another for a range (or type one in the box), then Cite: the verse alone, the verse with
   its notes, or the translation over the original. Each a picture to copy or save and a post to copy or send to X.
   Reads collection.js's state (A, cur, U, COL, TITLE, esc). */
"use strict";
const CITECOL = (() => {
  const THEMES = {
    light: { bg: "#fbf8f1", ink: "#22201c", muted: "#77716a", red: "#a3211b", hl: "#f6e3a1", rule: "#e4dfd6" },
    dark: { bg: "#1c1a17", ink: "#ece6da", muted: "#a39b8f", red: "#d8665d", hl: "#6e5a22", rule: "#3a3630" } };
  const SIZES = { land: [1200, 675], port: [1080, 1350] };
  const SERIF = '"EB Garamond", "Palatino Linotype", Palatino, Georgia, serif';
  const HEB = '"SBL Hebrew", "Ezra SIL", "Taamey Frank CLM", "Times New Roman", serif';
  const ARAB = '"Amiri", "Scheherazade New", "Traditional Arabic", "Times New Roman", serif';
  const SANS = '"Segoe UI", system-ui, sans-serif';
  let O = Object.assign({ style: "verse", size: "land", theme: "light" }, JSON.parse(localStorage.citeColOpt || "{}"));
  const save = () => { localStorage.citeColOpt = JSON.stringify(O); };
  let sel = null, anchor = null;       // the rows picked in the chapter: [first, last] as indices of cur.data.rows

  // ── the passage and its data ──────────────────────────────────────────────
  const dom = new DOMParser();
  /* a verse's HTML as tokens: words {t}, italics {i}, a note's mark {t, s} (kept only where asked), a line break {br} */
  function htmlToks(html, marks) {
    const out = [], body = dom.parseFromString(String(html || ""), "text/html").body;
    const walk = (n, it) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { c.data.split(/\s+/).forEach((w, j, a) => { if (w) out.push({ t: w, i: it || undefined, glue: j === 0 && !/^\s/.test(c.data) && out.length && !out[out.length - 1].br }); }); if (/\s$/.test(c.data) && out.length) out[out.length - 1].sp = true; continue; }
        if (c.nodeType !== 1) continue;
        const tag = c.tagName;
        if (tag === "BR") { out.push({ t: "", br: true }); continue; }
        if (tag === "SUP" && c.classList.contains("nm")) { if (marks) out.push({ t: c.textContent.trim(), s: true }); continue; }
        if (tag === "SUP" || tag === "SCRIPT" || tag === "STYLE") continue;
        walk(c, it || tag === "I" || tag === "EM");
      }
    };
    walk(body, false);
    /* a word split by a tag (“<i>Jewish</i>-born”) joined back: glued pieces become one token where neither is italic-switched */
    const res = [];
    for (const t of out) { const p = res[res.length - 1];
      if (t.glue && p && !p.sp && !p.br && !p.s && !t.s && !!p.i === !!t.i) res[res.length - 1] = { ...p, t: p.t + t.t, sp: t.sp };
      else res.push(t); }
    return res;
  }
  const plainOf = html => { const d = dom.parseFromString(String(html || "").replace(/<sup class="nm">[^<]*<\/sup>/g, "").replace(/<br\s*\/?>/g, "\n"), "text/html").body.textContent;
    return d.split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean).join(" / "); };
  const workName = d => d.enName || TITLE[COL] || "";
  function refOf(d, a, b) {
    const r1 = d.rows[a], r2 = d.rows[b];
    const one = HX ? `${A.refText(cur.u, cur.c)}:${r1.n}` : A.refText(cur.u, cur.c, A.placeOf(d, r1));
    return b > a ? `${one}–${HX ? r2.n : String(A.placeOf(d, r2))}` : one;
  }
  /* everything a card may need: the verses, and their notes as [mark, text] */
  async function gather(d, a, b) {
    const rows = d.rows.slice(a, b + 1), D_ = { d, a, b, rows, ref: refOf(d, a, b), notes: [] };
    for (const r of rows) {
      const ps = await A.side(d, r.v);
      for (const p of ps.filter(p => p[4] === "notes" && p[0] !== "xref")) {
        const body = dom.parseFromString(p[3], "text/html").body;
        const items = [...body.querySelectorAll(":scope > p, :scope > ol > li")];
        for (const el of items.length ? items : [body]) {
          const k = el.querySelector(".nk, .nn"), key = k ? k.textContent.trim() : "";
          if (k) k.remove();
          const h = el.innerHTML.trim(); if (h) D_.notes.push({ v: r.n, k: key, h });
        }
      }
    }
    return D_;
  }
  /* a quotation cut to about n letters, at a sentence's end where one is near */
  const trim = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, n), e = Math.max(c.lastIndexOf(". "), c.lastIndexOf("; "), c.lastIndexOf("? "));
    return e > n * 0.55 ? c.slice(0, e + 1) + " …" : c.replace(/\s+\S*$/, "") + " …"; };

  // ── drawing (as cite.js) ──────────────────────────────────────────────────
  function canvas() {
    const [W, H] = SIZES[O.size], cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), P = THEMES[O.theme];
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); ctx.textBaseline = "alphabetic";
    return { cv, ctx, P, W, H, M: Math.round(W * 0.056) };
  }
  function frame(k, left, right, page) {
    const { ctx, P, W, H, M } = k;
    ctx.fillStyle = P.red; ctx.fillRect(M, M - 6, 56, 4);
    ctx.font = `17px ${SANS}`; const rw = ctx.measureText(right).width;
    let fs = 30; ctx.font = `600 ${fs}px ${SERIF}`;
    while (fs > 18 && ctx.measureText(left).width > W - 2 * M - rw - 30) { fs -= 1; ctx.font = `600 ${fs}px ${SERIF}`; }
    ctx.fillStyle = P.ink; ctx.textAlign = "left"; ctx.fillText(left, M, M + 36);
    ctx.font = `17px ${SANS}`; ctx.fillStyle = P.muted; ctx.textAlign = "right"; ctx.fillText(right, W - M, M + 32);
    ctx.fillStyle = P.rule; ctx.fillRect(M, H - M - 30, W - 2 * M, 1);
    ctx.fillStyle = P.muted; ctx.font = `17px ${SANS}`; ctx.fillText("sophia.antepub.org", W - M, H - M);
    ctx.textAlign = "left"; ctx.font = `600 24px ${SERIF}`; ctx.fillStyle = P.ink; ctx.fillText("So", M, H - M + 2);
    let x = M + ctx.measureText("So").width; ctx.fillStyle = P.red; ctx.fillText("φ", x, H - M + 2); x += ctx.measureText("φ").width;
    ctx.fillStyle = P.ink; ctx.fillText("ia", x, H - M + 2);
    if (page) { ctx.font = `17px ${SANS}`; ctx.fillStyle = P.muted; ctx.fillText(page, x + ctx.measureText("ia").width + 18, H - M); }
    return { x: M, y: M + 76, w: W - 2 * M, h: H - 2 * M - 76 - 52 };
  }
  const toks = (s, f) => String(s).split(/\s+/).filter(Boolean).map(t => ({ t, ...(f ? f(t) : {}) }));
  const fontOf = (t, size, fam) => t.n || t.s ? `600 ${Math.round(size * 0.5)}px ${SANS}` : `${t.i ? "italic " : ""}${t.b ? "600 " : ""}${size}px ${fam}`;
  /* tokens in lines: a verse number or a note's mark small and raised, a mark set close to its word, a break a new line */
  function lay(ctx, ts, size, w, fam) {
    const L = [[]]; let x = 0;
    for (const t of ts) {
      if (t.br) { if (L[L.length - 1].length) { L[L.length - 1].brk = true; L.push([]); x = 0; } continue; }
      ctx.font = fontOf(t, size, fam);
      const tw = ctx.measureText(t.t).width, sp = size * 0.27;
      if (t.s && L[L.length - 1].length) x -= sp - size * 0.04;
      if (x > 0 && x + tw > w && !t.n && !t.s) { L.push([]); x = 0; }
      L[L.length - 1].push({ ...t, x, w: tw }); x += tw + (t.n ? size * 0.12 : sp);
    }
    return L;
  }
  function fit(ctx, ts, box, fam, max, min, lh = 1.38) {
    for (let s = max; s >= min; s -= 1) { const L = lay(ctx, ts, s, box.w, fam); if (L.length * s * lh <= box.h) return { s, L, lh, fam }; }
    const L = lay(ctx, ts, min, box.w, fam), n = Math.max(1, Math.floor(box.h / (min * lh)));
    if (L.length > n) { L.length = n; const last = L[n - 1]; last[last.length - 1] = { ...last[last.length - 1], t: last[last.length - 1].t + "…" }; }
    return { s: min, L, lh, fam };
  }
  function draw(k, f, box, { rtl = false, color, mid = false } = {}) {
    const { ctx, P } = k, { s, L, lh, fam } = f, hgt = L.length * s * lh;
    let y = box.y + (mid ? Math.max(0, (box.h - hgt) / 2) : 0) + s;
    L.forEach((line, li) => {
      const lw = line.length ? line[line.length - 1].x + line[line.length - 1].w : 0;
      /* justified: every line but a passage's last (and a line its poem breaks) spread to the full width */
      const gap = j => j && !line[j - 1].n && !line[j].s;
      const gaps = line.reduce((n, t, j) => n + (gap(j) ? 1 : 0), 0);
      const per = li < L.length - 1 && !line.brk && gaps ? (box.w - lw) / gaps : 0;
      let add = 0;
      line.forEach((t, j) => {
        if (gap(j)) add += per;
        const tx = t.x + add, x = rtl ? box.x + box.w - tx - t.w : box.x + tx;
        ctx.textAlign = "left";
        if (t.n || t.s) { ctx.font = fontOf(t, s, fam); ctx.fillStyle = P.red; ctx.fillText(t.t, x, y - s * 0.38); return; }
        ctx.font = fontOf(t, s, fam); ctx.fillStyle = t.c || color || P.ink; ctx.fillText(t.t, x, y);
      });
      y += s * lh;
    });
    return hgt;
  }
  const sub = (b, a, z) => ({ x: b.x, y: b.y + b.h * a, w: b.w, h: b.h * (z - a) });
  const versesToks = (D_, marks) => D_.rows.flatMap((r, i) => [...(D_.rows.length > 1 ? [{ t: r.n, n: true }] : []), ...htmlToks(r.en, marks), ...(i < D_.rows.length - 1 ? [] : [])]);
  const origFam = d => d.oLang === "he" || d.oLang === "arc" ? HEB : d.oLang === "ar" ? ARAB : SERIF;
  const origToks = D_ => D_.rows.flatMap(r => [...(D_.rows.length > 1 ? [{ t: r.n, n: true }] : []), ...htmlToks(r.o, false)]);
  const hasOrig = D_ => D_.rows.some(r => r.o);

  function verseCard(D_) {
    const k = canvas(), box = frame(k, D_.ref, workName(D_.d));
    draw(k, fit(k.ctx, versesToks(D_, false), box, SERIF, 66, 20), box, { mid: true });
    return k.cv;
  }
  function notesCard(D_) {
    const k = canvas(), box = frame(k, D_.ref, workName(D_.d));
    if (!D_.notes.length) { draw(k, fit(k.ctx, versesToks(D_, false), box, SERIF, 66, 20), box, { mid: true }); return k.cv; }
    const a = sub(box, 0, 0.44), b = sub(box, 0.5, 1);
    draw(k, fit(k.ctx, versesToks(D_, true), a, SERIF, 52, 16), a);
    k.ctx.fillStyle = k.P.rule; k.ctx.fillRect(box.x, b.y - box.h * 0.03, box.w, 1);
    const ts = D_.notes.flatMap((n, i) => [...(i ? [{ t: "", br: true }] : []), ...(n.k ? [{ t: (D_.rows.length > 1 ? n.v + " " : "") + n.k, b: true, c: k.P.red }] : []), ...htmlToks(n.h, false)]);
    draw(k, fit(k.ctx, ts, b, SERIF, 34, 13, 1.32), b, { color: k.P.ink });
    return k.cv;
  }
  function origCard(D_) {
    const d = D_.d, k = canvas(), box = frame(k, D_.ref, `${workName(d)} · ${d.oName}`);
    const a = sub(box, 0, 0.55), b = sub(box, 0.6, 1);
    draw(k, fit(k.ctx, versesToks(D_, false), a, SERIF, 52, 16), a);
    k.ctx.fillStyle = k.P.rule; k.ctx.fillRect(box.x, b.y - box.h * 0.03, box.w, 1);
    draw(k, fit(k.ctx, origToks(D_), b, origFam(d), 44, 14, 1.5), b, { rtl: d.oDir === "rtl", color: k.P.muted });
    return k.cv;
  }

  // ── the posts ─────────────────────────────────────────────────────────────
  const LEN = s => s.replace(/https?:\/\/\S+/g, "x".repeat(23)).length;     // (X counts a link as 23)
  function thread(pieces) {
    const MAX = 268, bits = [];
    for (const p of pieces) {
      if (LEN(p) <= MAX) { bits.push(p); continue; }
      let cur_ = "";
      for (const w of p.split(" ")) { if (LEN(cur_ + " " + w) > MAX - 2) { bits.push(cur_ + " …"); cur_ = "… " + w; } else cur_ = cur_ ? cur_ + " " + w : w; }
      if (cur_) bits.push(cur_);
    }
    const out = [];
    for (const b of bits) { const last = out[out.length - 1]; if (last != null && LEN(last + "\n\n" + b) <= MAX) out[out.length - 1] = last + "\n\n" + b; else out.push(b); }
    return out.length > 1 ? out.map((t, i) => `${t}\n\n${i + 1}/${out.length}`) : out;
  }
  function posts(D_) {
    const text = D_.rows.map(r => plainOf(r.en)).join(" "), tag = `— ${D_.ref} (${workName(D_.d)})`;
    if (O.style === "notes") return thread([`“${text}”\n${tag}`, ...D_.notes.map(n => `${D_.rows.length > 1 ? n.v + " " : ""}${n.k ? n.k + ". " : ""}${trim(plainOf(n.h), 900)}`)]);
    if (O.style === "orig" && hasOrig(D_)) return thread([`“${text}”\n${tag}`, D_.rows.map(r => plainOf(r.o)).join(" ")]);
    return thread([`“${text}”\n${tag}`]);
  }

  // ── the window ────────────────────────────────────────────────────────────
  const css = document.createElement("style");
  css.textContent = `
#read .v.csel sup:not(.nm):first-of-type, #read .v.csel > .vt > sup:first-child { background: var(--red); color: #fff !important; border-radius: 3px; padding: 0 3px; }
.row.csel { box-shadow: inset 3px 0 0 var(--red); } .row.csel > .vn { color: var(--red); font-weight: 700; }
#read .v sup:not(.nm), #read .row .vn { cursor: pointer; }
.citebtn { position: fixed; z-index: 40; font: 600 13px var(--sans); background: var(--red); color: #fff; border: 0; border-radius: 4px; padding: 6px 14px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.18); }
.citebtn[hidden], .cite[hidden] { display: none; }
.cite { position: fixed; inset: 0; z-index: 80; background: rgba(20,18,15,.45); display: grid; place-items: center; }
.cite .cbox { width: min(1240px, 96vw); height: min(860px, 94vh); background: var(--bg); color: var(--ink); border-radius: 8px; box-shadow: 0 20px 60px rgba(0,0,0,.3); display: grid; grid-template-rows: auto 1fr; overflow: hidden; font: 14px var(--sans); }
.cite header { display: flex; align-items: center; gap: 14px; padding: 12px 18px; border-bottom: 1px solid var(--rule); }
.cite header b { font: 600 20px var(--serif); }
.cite header input { flex: 0 1 380px; font: 15px var(--serif); padding: 5px 9px; border: 1px solid var(--rule); background: var(--pane); color: var(--ink); border-radius: 4px; }
.cite header .x { margin-left: auto; font-size: 22px; border: 0; background: none; color: var(--muted); cursor: pointer; }
.cite .cbody { display: grid; grid-template-columns: 290px 1fr; min-height: 0; }
.cite aside { border-right: 1px solid var(--rule); padding: 14px 16px; overflow: auto; background: var(--pane); }
.cite aside h5 { font: 600 11.5px var(--sans); color: var(--muted); margin: 16px 0 6px; text-transform: uppercase; letter-spacing: .04em; } .cite aside h5:first-child { margin-top: 0; }
.cite .seg { display: flex; border: 1px solid var(--rule); border-radius: 5px; overflow: hidden; }
.cite .seg button { flex: 1; font: 13px var(--sans); padding: 6px 4px; border: 0; background: var(--bg); color: var(--ink); cursor: pointer; } .cite .seg button + button { border-left: 1px solid var(--rule); }
.cite .seg button.on { background: var(--ink); color: var(--bg); }
.cite main { overflow: auto; padding: 18px 22px 30px; }
.cite .pics { display: grid; gap: 18px; }
.cite figure { margin: 0; } .cite figure canvas { width: 100%; height: auto; display: block; border: 1px solid var(--rule); border-radius: 4px; }
.cite figure.port canvas { max-height: 64vh; width: auto; max-width: 100%; }
.cite .acts { display: flex; gap: 8px; margin-top: 7px; }
.cite .acts button, .cite .post button { font: 13px var(--sans); border: 1px solid var(--rule); background: var(--bg); color: var(--ink); border-radius: 4px; padding: 5px 11px; cursor: pointer; }
.cite .acts button:hover, .cite .post button:hover { border-color: var(--ink); }
.cite .acts .ok, .cite .post .ok { color: var(--red); border-color: var(--red); }
.cite h4 { font: 600 12px var(--sans); color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin: 26px 0 8px; }
.cite .post { border: 1px solid var(--rule); border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; background: var(--pane); }
.cite .post pre { white-space: pre-wrap; font: 15px/1.45 var(--serif); margin: 0 0 8px; }
.cite .post .n { font: 12px var(--sans); color: var(--muted); margin-left: 8px; } .cite .post .n.over { color: var(--red); }
.cite .wait { color: var(--muted); font: italic 16px var(--serif); }`;
  document.head.appendChild(css);
  const btn = document.createElement("button"); btn.className = "citebtn"; btn.textContent = "Cite"; btn.hidden = true; document.body.appendChild(btn);
  const win = document.createElement("div"); win.className = "cite"; win.hidden = true; document.body.appendChild(win);

  /* picking verses: a number clicked, then another shift-clicked */
  const rowEls = () => [...document.querySelectorAll("#read .v[data-v], #read .row[data-v]")];
  const idx = v => cur.data ? cur.data.rows.findIndex(r => r.v === v) : -1;
  function mark() {
    rowEls().forEach(r => { const i = idx(r.dataset.v); r.classList.toggle("csel", !!sel && i >= sel[0] && i <= sel[1]); });
    place();
  }
  function place() {
    const last = sel && rowEls().filter(r => r.classList.contains("csel")).pop();
    if (!last) { btn.hidden = true; return; }
    const r = last.getBoundingClientRect(), pane = document.querySelector(".read").getBoundingClientRect();
    btn.hidden = r.bottom < pane.top || r.top > pane.bottom;
    btn.style.top = Math.min(pane.bottom - 40, r.bottom + 6) + "px"; btn.style.left = Math.min(pane.right - 130, Math.max(pane.left + 8, r.left + 36)) + "px";
    const rs = cur.data.rows;
    btn.textContent = sel[1] > sel[0] ? `Cite ${rs[sel[0]].n}–${rs[sel[1]].n}` : `Cite ${rs[sel[0]].n}`;
  }
  /* a verse's number: a row's number cell, or the first plain sup of a verse (not a note's mark) */
  function numberOf(t) {
    const vn = t.closest("#read .row[data-v] > .vn"); if (vn) return vn.parentNode;
    const s = t.closest("#read sup"); if (!s || s.classList.contains("nm")) return null;
    const v = s.closest(".v[data-v]"); if (!v) return null;
    const first = v.querySelector("sup:not(.nm)"); return first === s ? v : null;
  }
  let selKey = null;
  document.addEventListener("click", e => {
    const el = numberOf(e.target); if (!el || !cur.data) return;
    const i = idx(el.dataset.v); if (i < 0) return;
    const key = cur.u + "|" + cur.c; if (key !== selKey) { sel = null; anchor = null; selKey = key; }
    if (e.shiftKey && anchor != null) sel = [Math.min(anchor, i), Math.max(anchor, i)];
    else if (sel && sel[0] === i && sel[1] === i) { sel = null; anchor = null; }
    else { sel = [i, i]; anchor = i; }
    mark();
  }, true);
  new MutationObserver(() => { if (cur.u + "|" + cur.c !== selKey) { sel = null; anchor = null; btn.hidden = true; return; }
    if (sel && !rowEls().some(r => r.classList.contains("csel")) && rowEls().length) mark(); }).observe(document.getElementById("read"), { childList: true });
  document.querySelector(".read").addEventListener("scroll", place, { passive: true });
  addEventListener("resize", place);
  btn.onclick = () => openSel(cur.data, sel[0], sel[1]);

  /* a passage typed in the box: "Jubilees 2:1-4" */
  async function parseRef(s) {
    const m = String(s).trim().match(/^(.*?)(?:\s*[-–]\s*([0-9A-Za-z]+))?$/), r = A.parse(m[1]); if (!r) return null;
    const d = r.u === cur.u && r.c === cur.c ? cur.data : await A.load(r.u, r.c);
    const at = A.rowOf(d, r.v);
    let a = at == null ? 0 : d.rows.findIndex(x => x.v === at); if (a < 0) return null;
    let b = a; if (m[2]) { const to = d.rows.findIndex(x => x.n === m[2] || x.v === A.rowOf(d, +m[2])); if (to >= a) b = to; }
    return { d, a, b, u: r.u, c: r.c };
  }

  let data = null, busy = 0;
  function shell(ref) {
    win.hidden = false;
    win.innerHTML = `<div class="cbox"><header><b>Cite</b><input class="cref" aria-label="Passage" value="${esc(ref)}"><button class="x" aria-label="Close">×</button></header><div class="cbody"><aside></aside><main><p class="wait">Loading…</p></main></div></div>`;
    win.querySelector(".x").onclick = close;
    const inp = win.querySelector(".cref");
    inp.onkeydown = async e => { if (e.key !== "Enter") return; const p = await parseRef(inp.value);
      if (!p) { win.querySelector("main").innerHTML = `<p class="wait">Not a passage here.</p>`; return; }
      const save_ = { u: cur.u, c: cur.c }; cur.u = p.u; cur.c = p.c; const ref_ = refOf(p.d, p.a, p.b); cur.u = save_.u; cur.c = save_.c;
      openSel(p.d, p.a, p.b, p.u, p.c, ref_); };
  }
  async function openSel(d, a, b, u, c, ref) {
    ref = ref || refOf(d, a, b); shell(ref);
    const su = cur.u, sc = cur.c; if (u != null) { cur.u = u; cur.c = c; }
    try { data = await gather(d, a, b); data.ref = ref; } finally { cur.u = su; cur.c = sc; }
    if (!hasOrig(data) && O.style === "orig") O.style = "verse";
    controls(); render();
  }
  function close() { win.hidden = true; data = null; }
  win.addEventListener("click", e => { if (e.target === win) close(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !win.hidden) close(); });

  function controls() {
    const a = win.querySelector("aside"), seg = (k, list) => `<div class="seg" data-k="${k}">${list.map(([v, l]) => `<button data-v="${v}" class="${O[k] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const styles = [["verse", "Verse"], ["notes", "Notes"], ...(hasOrig(data) ? [["orig", "Original"]] : [])];
    a.innerHTML = `<h5>Style</h5>${seg("style", styles)}<h5>Size</h5>${seg("size", [["land", "Landscape"], ["port", "Portrait"]])}<h5>Theme</h5>${seg("theme", [["light", "Light"], ["dark", "Dark"]])}`;
    a.querySelectorAll(".seg").forEach(g => g.querySelectorAll("button").forEach(b => b.onclick = () => { O[g.dataset.k] = b.dataset.v; save(); controls(); render(); }));
  }
  async function render() {
    const me = ++busy, m = win.querySelector("main");
    await Promise.all([SERIF].flatMap(f => ["", "italic ", "600 "].map(w => document.fonts.load(`${w}40px ${f}`).catch(() => {}))));
    const D_ = data; if (!D_) return;
    const pics = [O.style === "notes" ? notesCard(D_) : O.style === "orig" && hasOrig(D_) ? origCard(D_) : verseCard(D_)];
    const ps = posts(D_);
    if (me !== busy || !data) return;
    const name = `${D_.ref.replace(/[^\w]+/g, "-")}-${O.style}`;
    m.innerHTML = `<div class="pics"></div><h4>${ps.length > 1 ? `Thread · ${ps.length} posts` : "Post"}</h4><div class="posts"></div>`;
    const box = m.querySelector(".pics");
    pics.forEach(cv => {
      const f = document.createElement("figure"); f.className = O.size; f.appendChild(cv);
      f.insertAdjacentHTML("beforeend", `<div class="acts"><button class="cp">Copy image</button><button class="dl">Download</button></div>`);
      f.querySelector(".cp").onclick = e => cv.toBlob(async b => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); done(e.target, "Copied"); } catch (x) { done(e.target, "Not allowed here"); } });
      f.querySelector(".dl").onclick = () => { const a = document.createElement("a"); a.download = `${name}.png`; a.href = cv.toDataURL("image/png"); a.click(); };
      box.appendChild(f);
    });
    const pb = m.querySelector(".posts");
    ps.forEach((t, i) => {
      const n = LEN(t), d_ = document.createElement("div"); d_.className = "post";
      d_.innerHTML = `<pre>${esc(t)}</pre><button class="ct">Copy</button>${i === 0 ? `<button class="px">Post on X</button>` : ""}<span class="n${n > 280 ? " over" : ""}">${n}/280</span>`;
      d_.querySelector(".ct").onclick = async e => { try { await navigator.clipboard.writeText(t); done(e.target, "Copied"); } catch (x) { done(e.target, "Not allowed here"); } };
      const px = d_.querySelector(".px"); if (px) px.onclick = () => window.open("https://x.com/intent/post?text=" + encodeURIComponent(t), "_blank", "noopener");
      pb.appendChild(d_);
    });
  }
  function done(b, msg) { const t = b.textContent; b.textContent = msg; b.classList.add("ok"); setTimeout(() => { b.textContent = t; b.classList.remove("ok"); }, 1400); }
  return { openSel };
})();
