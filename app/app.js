/* Quran Context — all content comes from quran.com (see tools/fetch_all.py).
   Everything loaded from data files is inserted as text (esc), never as markup. */
(() => {
"use strict";

const QUARTER_NAME = ["", "Start of hizb", "¼ hizb", "½ hizb", "¾ hizb"];
const MODE_LABEL = { brief: "Brief", detailed: "Ibn Kathir (detailed)" };
const app = document.getElementById("app");
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("qc-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("qc-" + k, JSON.stringify(v)); } catch (e) {} },
};

// Wide screens (Mac): list on the left; from 1200px the explanation is always docked on the right.
const wideMQ = matchMedia("(min-width:900px)"), dockMQ = matchMedia("(min-width:1200px)");

let IDX = null;
let mode = store.get("mode", "brief");
const cache = new Map();
function load(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch("data/" + path).then(r => { if (!r.ok) throw new Error(path); return r.json(); })
      .catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}
const surahData = n => load(`s/${n}.json`);
const tafsirData = (kind, n) => load(`${kind}/${n}.json`);

/* ---------- helpers ---------- */
const ch = n => { const c = IDX.chapters[n - 1]; return { id: c[0], name: c[1], ar: c[2], fr: c[3], place: c[4] === "makkah" ? "Meccan" : "Medinan", count: c[5] }; };
const parseKey = k => k.split(":").map(Number);
function rubRange(q) {                 // [ [s,v] start, [s,v] end ] inclusive
  const start = parseKey(IDX.rubs[q - 1][1]);
  const next = IDX.rubs[q];
  let end;
  if (!next) end = [114, 6];
  else { const [s, v] = parseKey(next[1]); end = v > 1 ? [s, v - 1] : [s - 1, ch(s - 1).count]; }
  return [start, end];
}
function rangeLabel(a, b) {            // a,b = [s,v]
  if (a[0] === b[0]) return a[1] === b[1] ? `${ch(a[0]).name} ${a[1]}` : `${ch(a[0]).name} ${a[1]}–${b[1]}`;
  return `${ch(a[0]).name} ${a[1]} → ${ch(b[0]).name} ${b[1]}`;
}
const quarterTitle = q => { const r = IDX.rubs[q - 1], k = (q - 1) % 4 + 1; return k === 1 ? `Hizb ${r[2]}` : `${QUARTER_NAME[k]} ${r[2]}`; };
function prose(blocks) {
  return blocks.map(([t, x]) => {
    const arabic = /^[؀-ۿ\sؐ-ًؚ-ٟۖ-ۭ()\[\]،.:]+$/.test(x);
    return t === "h" ? `<h4 dir="auto">${esc(x)}</h4>` : `<p dir="auto"${arabic ? ' class="arp"' : ""}>${esc(x)}</p>`;
  }).join("");
}
function findGroup(groups, v) { return groups.find(g => v >= g[0] && v <= g[1]) || null; }
const bar = (title, back = "#", extra = "") =>
  `<div class="bar"><a class="ib" href="${back}" aria-label="Back">←</a><h1>${esc(title)}</h1>${extra}</div>`;
function setMode(m) { mode = m; store.set("mode", m); }

/* ---------- list (home screen on phones, sidebar on wide screens) ---------- */
function listHTML(tab) {
  if (tab === "surahs") return IDX.chapters.map(([id, name, ar, fr, place, count]) =>
    `<a class="row" href="#s-${id}" data-q="${esc((id + " " + name + " " + fr).toLowerCase())}"><span class="badge">${id}</span><span><span class="nm">${esc(name)}</span><br><span class="sub">${esc(fr)} <span class="pl">· ${place === "makkah" ? "Meccan" : "Medinan"} </span>· ${count} verses</span></span><span class="ar">${esc(ar)}</span></a>`).join("");
  return IDX.rubs.map(([q, key, hizb, juz]) => {
    const k = (q - 1) % 4 + 1, [a, b] = rubRange(q);
    return (k === 1 ? `<div class="hz">Hizb ${hizb}<span>Juz ${juz}</span></div>` : "") +
      `<a class="row" href="#q-${q}"><span class="badge">${k === 1 ? "●" : ["", "", "¼", "½", "¾"][k]}</span><span><span class="nm">${QUARTER_NAME[k]} ${hizb}</span><br><span class="sub">${esc(rangeLabel(a, b))}</span></span></a>`;
  }).join("");
}
const pickerHTML = tab => `<input class="search" type="search" placeholder="Search a surah" aria-label="Search a surah" autocomplete="off" ${tab === "surahs" ? "" : "hidden"}>
    <div class="seg"><button data-tab="surahs" aria-pressed="${tab === "surahs"}">Surahs</button><button data-tab="quarters" aria-pressed="${tab === "quarters"}">Hizb quarters</button></div>`;
function wirePicker(root, rerender) {
  root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { store.set("tab", b.dataset.tab); rerender(); });
  const qi = root.querySelector(".search");
  qi.oninput = () => {
    const t = qi.value.trim().toLowerCase();
    root.querySelectorAll("[data-q]").forEach(r => r.hidden = !!t && !r.dataset.q.includes(t));
  };
  qi.onkeydown = e => {
    if (e.key !== "Enter") return;
    const first = root.querySelector("[data-q]:not([hidden])");
    if (first) location.hash = first.getAttribute("href");
  };
}

function sidebar() {
  const side = $("#side");
  side.hidden = !wideMQ.matches;
  if (side.hidden) { side.innerHTML = ""; return; }
  const tab = store.get("tab", "surahs");
  side.innerHTML = `<div class="sideTop"><a class="brand" href="#">Quran Context</a>${pickerHTML(tab)}</div><div class="sideList">${listHTML(tab)}</div>`;
  wirePicker(side, sidebar);
  markSide();
}
function markSide() {
  const list = $("#side .sideList");
  if (!list) return;
  list.querySelectorAll("[aria-current]").forEach(el => el.removeAttribute("aria-current"));
  const m = location.hash.match(/^#([sq]-\d+)/);
  const el = m && list.querySelector(`a[href="#${m[1]}"]`);
  if (!el) return;
  el.setAttribute("aria-current", "page");
  const r = el.getBoundingClientRect(), l = list.getBoundingClientRect();
  if (r.top < l.top || r.bottom > l.bottom) list.scrollTop += r.top - l.top - l.height / 3;
}

/* ---------- home ---------- */
function home() {
  const tab = store.get("tab", "surahs"), wide = wideMQ.matches;
  const last = store.get("last", null);
  let cont = "";
  if (last && last.s) {
    const c = ch(last.s);
    cont = `<a class="cont" href="#s-${last.s}-${last.v}"><div><b>Continue reading</b><span>${esc(c.name)}, verse ${last.v}</span></div><i>→</i></a>`;
  }
  app.innerHTML = `<div class="pad hello"><h2>Quran Context</h2><p>${wide ? "Choose a surah on the left for its background, then click any verse for its explanation." : "Tap a surah for its background, or any verse for its explanation."}</p>
    ${cont}${wide ? `<p class="keys"><kbd>←</kbd> <kbd>→</kbd> previous or next verse&emsp;<kbd>/</kbd> search&emsp;<kbd>Esc</kbd> close the explanation</p>` : pickerHTML(tab)}</div>
    ${wide ? "" : `<div class="pad" id="list">${listHTML(tab)}</div>`}
    <div class="pad foot">
      <p>Arabic text, French translation (${esc(IDX.sources.translation)}), surah introductions (Maududi) and tafsir (${esc(IDX.sources.detailed)}; ${esc(IDX.sources.brief)}) come from quran.com.</p>
      <button class="linkbtn" id="offline">Save everything for offline reading (about 16 MB)</button>
      <p id="offMsg" hidden></p>
    </div>`;
  if (!wide) wirePicker(app, home);
  $("#offline").onclick = saveOffline;
}

async function saveOffline() {
  const btn = $("#offline"), msg = $("#offMsg");
  btn.disabled = true; msg.hidden = false;
  const paths = [];
  for (let n = 1; n <= 114; n++) paths.push(`s/${n}.json`, `brief/${n}.json`, `detailed/${n}.json`);
  let done = 0, failed = 0;
  const worker = async () => {
    while (paths.length) {
      const p = paths.shift();
      try { const r = await fetch("data/" + p); if (!r.ok) throw 0; await r.arrayBuffer(); } catch (e) { failed++; }
      done++; msg.textContent = `Saving… ${done} of 342 files`;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  msg.textContent = failed ? `Saved with ${failed} files missing. Try again when you have a connection.` :
    ("serviceWorker" in navigator && navigator.serviceWorker.controller ? "Everything is saved. The app now works without internet." : "Downloaded. Install the app (Add to Home Screen, or Add to Dock on a Mac) so it can keep the files offline.");
  btn.disabled = false;
}

/* ---------- surah ---------- */
let saveTimer = null, observer = null;
async function surah(n, focusV) {
  const c = ch(n);
  const nav = `<div class="pn">${n > 1 ? `<a href="#s-${n - 1}"><small>Previous</small><b>${esc(ch(n - 1).name)}</b></a>` : "<span style='flex:1'></span>"}${n < 114 ? `<a href="#s-${n + 1}"><small>Next</small><b>${esc(ch(n + 1).name)}</b></a>` : ""}</div>`;
  app.innerHTML = bar(c.name) + `<div class="head"><div class="big">${esc(c.ar)}</div><div class="t">${esc(c.name)}</div><div class="sub">${esc(c.fr)} · ${c.place} · ${c.count} verses</div></div><div class="pad" id="body"><div class="empty">Loading…</div></div>`;
  let d;
  try { d = await surahData(n); } catch (e) { $("#body").innerHTML = `<div class="empty">Could not load this surah. Check your connection and try again.</div>`; return; }
  if (location.hash.split("-")[1] != n) return;   // user navigated away meanwhile

  const secs = d.info.sections;
  const first = Math.max(0, secs.findIndex(s => /period|background|revelation|occasion/i.test(s[0])));
  const ctx = secs.length ? `<div class="card" id="ctx"><button class="tg" aria-expanded="false"><h3>Context of revelation</h3><span class="chev">▾</span></button>
    <div class="in" hidden>${secs.map((s, k) => `<details class="prose"${k === first ? " open" : ""}><summary class="more">${esc(s[0])}</summary>${s[1].map(p => `<p dir="auto">${esc(p)}</p>`).join("")}</details>`).join("")}
    <div class="src">Source: ${esc(d.info.source)}</div></div></div>` : "";

  let lastRub = null;
  const verses = d.v.map(([ar, fr, rub], i) => {
    let m = "";
    if (rub !== lastRub) {
      const [a] = rubRange(rub);
      if (i === 0 || (a[0] === n && a[1] === i + 1)) m = `<a class="qmark" href="#q-${rub}"><span>۞</span>${esc(quarterTitle(rub))} · quarter ${rub} · summary</a>`;
      lastRub = rub;
    }
    return m + `<button class="v" id="v${i + 1}" data-v="${i + 1}"><div class="top"><span class="vk">${n}:${i + 1}</span><span class="hint">${wideMQ.matches ? "Explanation" : "Tap for explanation"}</span></div><div class="va" lang="ar">${esc(ar)}</div><div class="vf" lang="fr">${esc(fr)}</div></button>`;
  }).join("");
  const basm = n !== 1 && n !== 9 ? `<div class="basm" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>` : "";
  $("#body").innerHTML = ctx + basm + verses + nav;

  const card = $("#ctx");
  if (card) {
    const tg = card.querySelector(".tg"), inn = card.querySelector(".in");
    tg.onclick = () => { const o = inn.hidden; inn.hidden = !o; card.classList.toggle("open", o); tg.setAttribute("aria-expanded", o); };
  }
  app.querySelectorAll(".v").forEach(b => b.onclick = () => openSheet(n, +b.dataset.v, b));
  if (focusV && $("#v" + focusV)) {
    const el = $("#v" + focusV);
    el.scrollIntoView({ block: "start" });
    el.classList.add("sel"); setTimeout(() => el.classList.remove("sel"), 1600);
  }
  // remember the verse at the top of the screen
  if (observer) observer.disconnect();
  observer = new IntersectionObserver(entries => {
    const top = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!top) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set("last", { s: n, v: +top.target.dataset.v }), 400);
  }, { rootMargin: "-70px 0px -70% 0px" });
  app.querySelectorAll(".v").forEach(el => observer.observe(el));
}

/* ---------- quarter ---------- */
async function quarter(q) {
  if (!(q >= 1 && q <= 240)) { location.hash = ""; return; }
  const [a, b] = rubRange(q);
  const juz = IDX.rubs[q - 1][3];
  const extra = `<a class="ib txt" href="#q-${q - 1}" aria-label="Previous quarter" ${q > 1 ? "" : "hidden"}>‹</a><a class="ib txt" href="#q-${q + 1}" aria-label="Next quarter" ${q < 240 ? "" : "hidden"}>›</a>`;
  app.innerHTML = bar(`Quarter ${q} of 240`, "#", extra) +
    `<div class="head"><div class="big">۞</div><div class="t">${esc(quarterTitle(q))}</div><div class="sub">${esc(rangeLabel(a, b))} · Juz ${juz}</div></div><div class="pad" id="body"><div class="empty">Loading…</div></div>`;

  const surahs = []; for (let s = a[0]; s <= b[0]; s++) surahs.push(s);
  let texts, tafs;
  try {
    texts = await Promise.all(surahs.map(surahData));
    tafs = await Promise.all(surahs.map(s => tafsirData(mode, s)));
  } catch (e) { $("#body").innerHTML = `<div class="empty">Could not load this quarter. Check your connection and try again.</div>`; return; }
  if (location.hash !== "#q-" + q) return;

  // summary
  const sm = IDX.summaries[q];
  const summary = sm ? `<div class="card sum"><div class="in" style="padding-top:16px"><span class="lbl">Summary</span><ol>${sm.map(it => {
      const [s, r] = it.r.split(":"); const [v1, v2] = r.split("-").map(Number);
      return `<li><a class="ref" href="#s-${s}-${v1}" data-s="${s}" data-v="${v1}">${esc(rangeLabel([+s, v1], [+s, v2 || v1]))}</a> ${esc(it.t)}<span class="from">From: ${esc(it.src)}</span></li>`;
    }).join("")}</ol><div class="src">This summary only restates what the sources say. It was put together for this app and is not a tafsir in itself.</div></div></div>`
    : `<p class="tip">No summary for this quarter yet. The explanation below is the full source text.</p>`;

  // passages overlapping this quarter, in order
  let html = "";
  surahs.forEach((s, i) => {
    const from = s === a[0] ? a[1] : 1, to = s === b[0] ? b[1] : ch(s).count;
    const groups = tafs[i].filter(g => g[1] >= from && g[0] <= to);
    let covered = from;
    const emit = (g0, g1, body, long) => {
      const vs = []; for (let v = Math.max(g0, from); v <= Math.min(g1, to); v++) vs.push(texts[i].v[v - 1][1]);
      html += `<div class="pas"><h4 class="pt"><a class="ref" href="#s-${s}-${g0}" data-s="${s}" data-v="${Math.max(g0, from)}">${esc(rangeLabel([s, g0], [s, g1]))}</a></h4><div class="vf" lang="fr">${esc(vs.join(" "))}</div>${body}</div>`;
    };
    groups.forEach(g => {
      if (g[0] > covered) emit(covered, g[0] - 1, `<p class="note">No ${mode === "brief" ? "brief note" : "commentary"} for these verses in this tafsir.</p>`);
      const long = mode === "detailed" && g[2].length > 4;
      emit(g[0], g[1], `<div class="prose">${prose(long ? g[2].slice(0, 4) : g[2])}${long ? `<div hidden>${prose(g[2].slice(4))}</div><button class="more" data-more>Read the full passage</button>` : ""}</div>`);
      covered = g[1] + 1;
    });
    if (covered <= to) emit(covered, to, `<p class="note">No ${mode === "brief" ? "brief note" : "commentary"} for these verses in this tafsir.</p>`);
  });

  $("#body").innerHTML = summary + `<h3 class="sec">Explanation, passage by passage</h3>
    <div class="seg" id="qSeg"><button data-k="brief" aria-pressed="${mode === "brief"}">Brief</button><button data-k="detailed" aria-pressed="${mode === "detailed"}">Ibn Kathir (detailed)</button></div>
    <p class="note">Source: ${esc(IDX.sources[mode])}, via quran.com</p>${html}
    <div class="pn">${q > 1 ? `<a href="#q-${q - 1}"><small>Previous</small><b>${esc(quarterTitle(q - 1))}</b></a>` : "<span style='flex:1'></span>"}${q < 240 ? `<a href="#q-${q + 1}"><small>Next</small><b>${esc(quarterTitle(q + 1))}</b></a>` : ""}</div>`;
  app.querySelectorAll("#qSeg button").forEach(btn => btn.onclick = () => { setMode(btn.dataset.k); const y = scrollY; quarter(q).then(() => scrollTo(0, y)); });
  app.querySelectorAll("[data-more]").forEach(btn => btn.onclick = () => { btn.previousElementSibling.hidden = false; btn.remove(); });
  app.querySelectorAll(".ref[data-s]").forEach(el => el.onclick = e => { e.preventDefault(); openSheet(+el.dataset.s, +el.dataset.v); });
}

/* ---------- explanation sheet ---------- */
let open = null;
function syncPanel() {                 // match the panel to the screen width and to whether a verse is open
  const sh = $("#sheet"), sc = $("#scrim"), docked = dockMQ.matches;
  sh.classList.toggle("idle", !open);
  sh.setAttribute("role", docked ? "complementary" : "dialog");
  if (docked) sh.removeAttribute("aria-modal"); else sh.setAttribute("aria-modal", "true");
  sh.hidden = !open && !docked;
  sc.hidden = !open || docked;
  sh.classList.toggle("show", !!open); sc.classList.toggle("show", !!open);
  document.body.style.overflow = open && !docked ? "hidden" : "";
  if (!open && docked) idlePanel();
}
function idlePanel() {
  $("#shT").textContent = "Explanation";
  $("#shSeg").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === mode));
  $("#shB").innerHTML = `<p class="note">Click a verse to read its explanation here.</p>`;
}
function stepVerse(d) {
  if (!open) return;
  const v = open.v + d;
  if (v < 1 || v > ch(open.s).count) return;
  const el = $("#v" + v);
  openSheet(open.s, v, el);
  if (el) el.scrollIntoView({ block: "nearest" });
}
async function fillSheet() {
  if (!open) { idlePanel(); return; }
  const { s, v } = open, body = $("#shB");
  $("#shT").textContent = `Explanation · ${s}:${v}`;
  $("#shSeg").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === mode));
  $("#shPrev").disabled = v <= 1; $("#shNext").disabled = v >= ch(s).count;
  body.innerHTML = `<p class="note">Loading…</p>`;
  let text, groups;
  try { [text, groups] = await Promise.all([surahData(s), tafsirData(mode, s)]); }
  catch (e) { body.innerHTML = `<p class="note">Could not load the explanation. Check your connection.</p>`; return; }
  if (!open || open.s !== s || open.v !== v) return;
  const g = findGroup(groups, v);
  const quote = `<p class="quote" lang="fr">${esc(text.v[v - 1][1])}</p>`;
  if (!g) {
    body.innerHTML = quote + `<p>${mode === "brief" ? "The brief tafsir has no note for this verse." : "Ibn Kathir has no separate commentary for this verse."}</p><button class="more" id="swap">Show ${mode === "brief" ? "Ibn Kathir" : "the brief note"} instead</button>`;
    $("#swap").onclick = () => { setMode(mode === "brief" ? "detailed" : "brief"); fillSheet(); };
  } else {
    body.innerHTML = quote + (g[0] !== g[1] ? `<p class="note">This passage explains ${esc(rangeLabel([s, g[0]], [s, g[1]]))}.</p>` : "") +
      `<div class="prose">${prose(g[2])}</div>`;
  }
  body.innerHTML += `<div class="src">Source: ${esc(IDX.sources[mode])}, via quran.com</div>`;
  body.scrollTop = 0;
}
function openSheet(s, v, btn) {
  open = { s, v };
  app.querySelectorAll(".v.sel").forEach(b => b.classList.remove("sel"));
  if (btn) btn.classList.add("sel");
  const sh = $("#sheet"), sc = $("#scrim");
  sh.style.transform = "";
  if (dockMQ.matches) syncPanel();
  else {
    sh.classList.remove("idle");
    sh.hidden = sc.hidden = false;
    requestAnimationFrame(() => { if (open) { sh.classList.add("show"); sc.classList.add("show"); } });
    document.body.style.overflow = "hidden";
  }
  fillSheet();
}
function closeSheet() {
  if (!open) return;
  open = null;
  const sh = $("#sheet"), sc = $("#scrim");
  sh.classList.remove("show"); sc.classList.remove("show"); sh.style.transform = "";
  app.querySelectorAll(".v.sel").forEach(b => b.classList.remove("sel"));
  document.body.style.overflow = "";
  if (dockMQ.matches) syncPanel(); else setTimeout(() => { if (!open) syncPanel(); }, 260);
}
$("#shX").onclick = closeSheet;
$("#scrim").onclick = closeSheet;
$("#shPrev").onclick = () => stepVerse(-1);
$("#shNext").onclick = () => stepVerse(1);
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Escape") { closeSheet(); return; }
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  if (e.key === "ArrowLeft" && open) { e.preventDefault(); stepVerse(-1); }
  else if (e.key === "ArrowRight" && open) { e.preventDefault(); stepVerse(1); }
  else if (e.key === "/" && wideMQ.matches) {
    e.preventDefault();
    if (store.get("tab", "surahs") !== "surahs") { store.set("tab", "surahs"); sidebar(); }
    $("#side .search").focus();
  }
});
$("#shSeg").querySelectorAll("button").forEach(b => b.onclick = () => { setMode(b.dataset.k); fillSheet(); });
// swipe the sheet down to close
{
  let y0 = null, dy = 0;
  const sh = $("#sheet");
  const start = e => { if (wideMQ.matches) return; y0 = e.touches[0].clientY; dy = 0; sh.style.transition = "none"; };
  const move = e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; };
  const end = () => { if (y0 == null) return; sh.style.transition = ""; y0 = null; if (dy > 90) closeSheet(); else sh.style.transform = ""; };
  [$("#grab"), sh.querySelector(".sh")].forEach(el => { el.addEventListener("touchstart", start, { passive: true }); el.addEventListener("touchmove", move, { passive: true }); el.addEventListener("touchend", end); });
}

/* ---------- routing ---------- */
const scrollPos = {};
let current = "";
function route() {
  scrollPos[current] = scrollY;
  closeSheet();
  if (observer) { observer.disconnect(); observer = null; }
  const h = location.hash.slice(1);
  current = h;
  markSide();
  let m;
  if ((m = h.match(/^s-(\d+)(?:-(\d+))?$/)) && +m[1] >= 1 && +m[1] <= 114) surah(+m[1], m[2] ? +m[2] : 0).then(() => { if (!m[2]) scrollTo(0, 0); });
  else if ((m = h.match(/^q-(\d+)$/))) { quarter(+m[1]); scrollTo(0, 0); }
  else { home(); scrollTo(0, scrollPos[""] || 0); }
}
window.addEventListener("hashchange", route);

wideMQ.addEventListener("change", () => { if (!IDX) return; sidebar(); syncPanel(); if (!current) home(); });
dockMQ.addEventListener("change", () => { if (IDX) syncPanel(); });

load("index.json").then(d => { IDX = d; sidebar(); syncPanel(); route(); })
  .catch(() => { app.innerHTML = `<div class="empty">Could not load the app data. Check your connection and reload.</div>`; });

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
})();
