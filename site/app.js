// Deadlynx — conference deadlines and dates
// データ（data.json）由来の文字列は必ず textContent で入れる。innerHTML は固定のアイコンにだけ使う。
"use strict";

/* ---------------- 定数・文言 ---------------- */
const DAY = 86400000;
const JST = 9 * 3600000;
/* 学会の色: 色相を学会数で等分し（OKLCH で明るさをそろえる）、表示順で隣り合う学会の色相が大きく離れるように並べ替える。
   さらに明るさを 2 段で交互にして、色相の近い学会どうしも見分けやすくする */
function venueColors(ids) {
  const n = ids.length;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let step = Math.max(1, Math.round(n * 0.382));
  while (n > 1 && gcd(step, n) !== 1) step++;
  return Object.fromEntries(ids.map((id, i) => {
    const j = (i * step) % n;
    const hue = (25 + (j * 360) / n) % 360;
    const light = j % 2 ? 66 : 58;
    return [id, { c: `oklch(${light}% 0.15 ${hue.toFixed(1)})`, on: light >= 62 ? "#15171c" : "#fff" }];
  }));
}
const KIND_ORDER = ["abstract", "submission", "rebuttal", "notification", "camera_ready", "cfp", "other"];

const I18N = {
  ja: {
    today: "今日",
    kinds: { abstract: "論文登録", submission: "投稿締切", rebuttal: "反論", notification: "採否通知", camera_ready: "最終原稿", cfp: "発表募集", other: "その他" },
    conference: "本会議", deadlines: "締切", jst: "日本時間", links: "リンク", website: "公式サイト", cfp: "Call for Papers",
    sources: "出典", verified: "確認日", estimated: "推定", tba: "締切未発表", note: "メモ",
    place: "開催地", genre: "分野", type: "種類", search: "会議名で検索", all: "すべて", regionsH: "地域", countriesH: "国・地域", noMatch: "条件に合う学会がありません",
    types: { academic: "学術", industry: "産業系イベント" },
    regions: { asia: "アジア", europe: "ヨーロッパ", americas: "北米・中南米", other: "その他" },
    tags: { security: "セキュリティ", network: "ネットワーク", measurement: "計測", systems: "システム", database: "データベース", os: "OS・分散", architecture: "アーキテクチャ", storage: "ストレージ", hpc: "HPC・並列", embedded: "組込み・実時間", dependability: "ディペンダビリティ", privacy: "プライバシー", crypto: "暗号", wireless: "無線・モバイル", usability: "ユーザビリティ", management: "運用・管理", industry: "産業系イベント", domestic: "国内" },
    noTime: "時刻の指定なし（23:59 として表示）", venueCol: "学会",
    left: (d) => (d === 0 ? "今日" : d > 0 ? `あと ${d} 日` : `${-d} 日前`),
    weekdays: ["日", "月", "火", "水", "木", "金", "土"],
    disclaimer: "日程は各学会の公式サイトから集めています。投稿前に必ず公式サイトで確認してください。時刻は日本時間です。",
    close: "閉じる", locale: "ja-JP",
    favOnly: "お気に入りのみ", favAdd: "お気に入りに追加（一覧の上に固定）", favRemove: "お気に入りから外す",
    favEmpty: "お気に入りはまだありません。会議を選び、詳細パネルの ☆ を押すと登録できます。",
  },
  en: {
    today: "Today",
    kinds: { abstract: "Registration", submission: "Submission", rebuttal: "Rebuttal", notification: "Notification", camera_ready: "Camera-ready", cfp: "CFP", other: "Other" },
    conference: "Conference", deadlines: "Deadlines", jst: "JST (UTC+9)", links: "Links", website: "Website", cfp: "Call for Papers",
    sources: "Sources", verified: "Verified", estimated: "Estimated", tba: "TBA", note: "Note",
    place: "Location", genre: "Topic", type: "Type", search: "Search conferences", all: "All", regionsH: "Regions", countriesH: "Countries", noMatch: "No conferences match these filters",
    types: { academic: "Academic", industry: "Industry events" },
    regions: { asia: "Asia", europe: "Europe", americas: "Americas", other: "Other" },
    tags: { security: "Security", network: "Networking", measurement: "Measurement", systems: "Systems", database: "Databases", os: "OS & distributed", architecture: "Architecture", storage: "Storage", hpc: "HPC & parallel", embedded: "Embedded & real-time", dependability: "Dependability", privacy: "Privacy", crypto: "Cryptography", wireless: "Wireless & mobile", usability: "Usability", management: "Operations & management", industry: "Industry events", domestic: "Japan (domestic)" },
    noTime: "No time given (shown as 23:59)", venueCol: "Conference",
    left: (d) => (d === 0 ? "today" : d > 0 ? `${d} days left` : `${-d} days ago`),
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    disclaimer: "Dates are collected from official conference websites. Always confirm on the official site before submitting. Times are shown in JST.",
    close: "Close", locale: "en-US",
    favOnly: "Favorites", favAdd: "Add to favorites (pinned to the top)", favRemove: "Remove from favorites",
    favEmpty: "No favorites yet. Select a conference and press ☆ in the detail panel to add one.",
  },
};

const ICONS = {
  pin: '<svg viewBox="0 0 16 16"><path d="M8 14.5s4.5-4.2 4.5-8A4.5 4.5 0 0 0 3.5 6.5c0 3.8 4.5 8 4.5 8Z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="6.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  cal: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  flag: '<svg viewBox="0 0 16 16"><path d="M3.5 14V2.5M3.5 3h8l-1.8 2.8L11.5 8.5h-8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  ext: '<svg viewBox="0 0 16 16" width="13" height="13"><path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 16 16"><path d="M3.5 8.4 6.6 11.3 12.6 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chev: '<svg viewBox="0 0 16 16"><path d="M4.5 6.2 8 9.7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M10 2.6l2.25 4.62 5.06.7-3.68 3.55.9 5.03L10 14.1l-4.53 2.4.9-5.03L2.69 7.92l5.06-.7Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  starOn: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M10 2.6l2.25 4.62 5.06.7-3.68 3.55.9 5.03L10 14.1l-4.53 2.4.9-5.03L2.69 7.92l5.06-.7Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  x: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

/* ---------------- 小さな道具 ---------------- */
const $ = (id) => document.getElementById(id);

/** 要素を作る。文字列の子は textContent として入る（HTML として解釈されない） */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}
function icon(name) {
  const t = document.createElement("template");
  t.innerHTML = ICONS[name]; // 固定の文字列のみ
  return t.content.firstElementChild;
}
/** https のリンクだけを作る（データの検証と二重の防御） */
function safeLink(href, ...children) {
  let ok = false;
  try { ok = new URL(href).protocol === "https:"; } catch { /* 無効 */ }
  return ok ? h("a", { href, target: "_blank", rel: "noopener noreferrer" }, ...children) : h("span", null, ...children);
}

/* 日付: 画面上の日付はすべて日本時間で数える */
const jstMidnight = (y, m, d) => new Date(Date.UTC(y, m, d) - JST);
const dayNum = (dt) => Math.floor((dt.getTime() + JST) / DAY); // 日本時間での通し日番号
const dayNumOfDate = (s) => { const [y, m, d] = s.split("-").map(Number); return Math.floor(Date.UTC(y, m - 1, d) / DAY); };
const fromDayNum = (n) => new Date(n * DAY - JST);
const ymd = (n) => { const x = new Date(n * DAY); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), wd: x.getUTCDay() }; };

/** 締切を実際の時刻（Date）に変換。時刻がなければ 23:59。AoE = UTC-12 */
function toInstant(dl) {
  const [h_, mi] = (dl.time || "23:59").split(":").map(Number);
  const [y, m, d] = dl.date.split("-").map(Number);
  if (dl.timezone === "AoE") return new Date(Date.UTC(y, m - 1, d, h_ + 12, mi));
  const guess = Date.UTC(y, m - 1, d, h_, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: dl.timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asLocal = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (asLocal - guess));
}

/* ---------------- 状態 ---------------- */
const params = new URLSearchParams(location.search);
const state = {
  lang: params.get("lang") === "en" || params.get("lang") === "ja" ? params.get("lang") : (navigator.language || "").startsWith("ja") ? "ja" : "en",
  place: params.get("place") || "", // "r:<地域>" か "c:<国コード>"
  genre: params.get("genre") || "", // "<分野>" か "<分野>/<下位分野>"（例: security/crypto）
  type: params.get("type") || "", // TYPES のどれか
  q: (params.get("q") || "").slice(0, 60),
  favOnly: params.get("fav") === "1",
  sel: null, // { id, idx } idx: 締切の番号 / "event" / null
  tlScroll: null,
};
let DATA = null, venues = {}, colors = {}, onColors = {};
const now = new Date();
const todayN = dayNum(now);
const t = () => I18N[state.lang];

/* お気に入り: 学会（venue）単位でブラウザに保存する。翌年のイベントにもそのまま引き継がれる */
const FAV_KEY = "deadlynx.favorites";
const favs = new Set((() => {
  try { const a = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; }
  catch { return []; }
})());
const isFav = (venueId) => favs.has(venueId);
function toggleFav(venueId) {
  if (favs.has(venueId)) favs.delete(venueId); else favs.add(venueId);
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch { /* 保存できない環境では、開いている間だけ有効 */ }
  render();
}

function syncUrl() {
  const p = new URLSearchParams();
  p.set("lang", state.lang);
  if (state.place) p.set("place", state.place);
  if (state.genre) p.set("genre", state.genre);
  if (state.type) p.set("type", state.type);
  if (state.q) p.set("q", state.q);
  if (state.favOnly) p.set("fav", "1");
  if (state.sel) p.set("sel", state.sel.id);
  history.replaceState(null, "", `?${p}`);
}

/* ---------------- データの整形 ---------------- */
const REGION = {
  asia: ["JP", "KR", "CN", "TW", "HK", "MO", "SG", "IN", "VN", "TH", "MY", "ID", "PH", "AE", "IL", "AU", "NZ"],
  europe: ["GB", "IE", "FR", "DE", "NL", "BE", "LU", "CH", "AT", "IT", "ES", "PT", "SE", "NO", "DK", "FI", "PL", "CZ", "GR", "HU", "RO", "EE", "LV", "LT", "IS", "SI", "HR", "TR"],
  americas: ["US", "CA", "MX", "BR", "AR", "CL", "CO", "PE", "BB", "CR", "PR"],
};
/* 分野: FIELDS に挙げたタグが大分類。それ以外のタグは、同じ学会に付いている大分類の下位分野として扱う */
const FIELDS = ["security", "network", "systems"];
/* 種類: 分野とは別の絞り込み。industry タグが付いていない学会は academic（国内の研究会も含む） */
const TYPE_TAGS = ["industry"];
/* 分野にも種類にも出さないタグ（国内かどうかは開催地で絞れる） */
const HIDDEN_TAGS = ["domestic"];
const TYPES = ["academic", ...TYPE_TAGS];
const typeOf = (v) => TYPE_TAGS.find((tg) => v?.tags.includes(tg)) ?? "academic";
function fieldTree() {
  return FIELDS.map((f) => {
    const vs = DATA.venues.filter((v) => v.tags.includes(f));
    const subs = [...new Set(vs.flatMap((v) => v.tags))].filter((tg) => !FIELDS.includes(tg) && !TYPE_TAGS.includes(tg) && !HIDDEN_TAGS.includes(tg));
    return { field: f, subs };
  }).filter((x) => DATA.venues.some((v) => v.tags.includes(x.field)));
}
const regionOf = (cc) => Object.keys(REGION).find((r) => REGION[r].includes(cc)) ?? "other";
function matchesFilters(ev) {
  if (state.favOnly && !isFav(ev.venue)) return false;
  const cc = ev.location?.country;
  if (state.place.startsWith("r:") && (!cc || regionOf(cc) !== state.place.slice(2))) return false;
  if (state.place.startsWith("c:") && cc !== state.place.slice(2)) return false;
  if (state.genre) {
    const tags = venues[ev.venue]?.tags ?? [];
    if (!state.genre.split("/").every((tg) => tags.includes(tg))) return false;
  }
  if (state.type && typeOf(venues[ev.venue]) !== state.type) return false;
  if (state.q) {
    // 略称・正式名称（英日）・id のどれかに含まれていれば一致。記号や空白の違いは無視する
    const norm = (x) => (x || "").normalize("NFKC").toLowerCase().replace(/[\s&.\-_'’]/g, "");
    const v = venues[ev.venue];
    const hay = [v?.short, v?.name?.en, v?.name?.ja, ev.venue, `${v?.short} ${ev.year}`].map(norm).join("|");
    if (!norm(state.q).split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
// 表示順は Tier 順（Tier 自体は画面に出さない）
function visibleEvents() {
  // お気に入りは、絞り込みの条件に合うものだけを一覧の上に固定する
  return DATA.events.filter(matchesFilters)
    .sort((a, b) => Number(isFav(b.venue)) - Number(isFav(a.venue)) || (venues[a.venue]?.tier ?? 9) - (venues[b.venue]?.tier ?? 9) || DATA.venues.findIndex((v) => v.id === a.venue) - DATA.venues.findIndex((v) => v.id === b.venue) || a.year - b.year);
}
function deadlinesOf(ev) {
  return ev.deadlines.map((d, idx) => ({ ...d, idx, at: toInstant(d) })).sort((a, b) => a.at - b.at);
}
const isPast = (dt) => dt < now;
const fmt = (dt, opts) => new Intl.DateTimeFormat(t().locale, { timeZone: "Asia/Tokyo", ...opts }).format(dt);
const fmtDateTime = (dt) => fmt(dt, { month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fmtDay = (dt) => fmt(dt, { month: "short", day: "numeric", weekday: "short" });
const fmtLocalDate = (s, withYear) => new Intl.DateTimeFormat(t().locale, { timeZone: "UTC", ...(withYear ? { year: "numeric" } : {}), month: "short", day: "numeric", weekday: "short" }).format(new Date(`${s}T00:00:00Z`));
function country(code) {
  try { return new Intl.DisplayNames([t().locale], { type: "region" }).of(code); } catch { return code; }
}
/* 国内研究会は年に数回、毎回違う場所で開かれるので開催地を出さない（country は開催地の絞り込みにだけ使う）。
   年 1 回のシンポジウムなど、都市まで書いてある国内イベントは開催地を出す */
const hidePlace = (ev) => (venues[ev.venue]?.tags ?? []).includes("domestic") && !ev.location?.city;
function placeText(ev) {
  const l = ev.location;
  if (!l || hidePlace(ev)) return null;
  return [l.city, l.country && country(l.country)].filter(Boolean).join(", ");
}
/* 締切の表示名: データに label があればそれを、なければ種類名を使う */
const kindText = (d) => (d.label ? d.label[state.lang] ?? d.label.en : t().kinds[d.kind]);
const venueName = (ev) => venues[ev.venue]?.short ?? ev.venue;
const daysLeft = (dt) => dayNum(dt) - todayN;

/* ---------------- 描画: 共通 ---------------- */
function render() {
  document.documentElement.lang = state.lang;
  renderFilters();
  document.title = state.lang === "ja" ? "Deadlynx — 学会の締切と日程" : "Deadlynx — Conference deadlines & dates";
  document.querySelectorAll("#lang button").forEach((b) => b.classList.toggle("on", b.dataset.lang === state.lang));
  $("todayBtn").textContent = t().today;
  $("disclaimer").textContent = t().disclaimer;
  renderTimeline();
  renderDetail();
  syncUrl();
}

function renderFilters() {
  const ccs = [...new Set(DATA.events.map((e) => e.location?.country).filter(Boolean))];
  const regions = Object.keys(t().regions).filter((r) => ccs.some((cc) => regionOf(cc) === r));
  dropdown($("ddPlace"), {
    label: t().place, value: state.place,
    groups: [
      { options: [{ value: "", label: t().all }] },
      { label: t().regionsH, options: regions.map((r) => ({ value: `r:${r}`, label: t().regions[r] })) },
      { label: t().countriesH, options: ccs.map((cc) => ({ value: `c:${cc}`, label: country(cc) })).sort((a, b) => a.label.localeCompare(b.label, t().locale)) },
    ],
    onChange: (v) => { state.place = v; render(); },
  });
  const tagLabel = (tg) => t().tags[tg] ?? tg;
  dropdown($("ddGenre"), {
    label: t().genre, value: state.genre,
    groups: [
      { options: [{ value: "", label: t().all }] },
      {
        options: fieldTree().map(({ field, subs }) => ({
          value: field, label: tagLabel(field),
          children: [
            { value: field, label: t().all },
            ...subs.map((s) => ({ value: `${field}/${s}`, label: tagLabel(s), btnLabel: `${tagLabel(field)} › ${tagLabel(s)}` })),
          ],
        })),
      },
    ],
    onChange: (v) => { state.genre = v; render(); },
  });
  const types = TYPES.filter((ty) => DATA.venues.some((v) => typeOf(v) === ty));
  dropdown($("ddType"), {
    label: t().type, value: state.type,
    groups: [{ options: [{ value: "", label: t().all }] }, { options: types.map((ty) => ({ value: ty, label: t().types[ty] })) }],
    onChange: (v) => { state.type = v; render(); },
  });
  const fb = $("favOnly");
  fb.classList.toggle("on", state.favOnly);
  fb.setAttribute("aria-pressed", String(state.favOnly));
  fb.replaceChildren(icon(state.favOnly ? "starOn" : "star"), h("span", null, t().favOnly));
  $("q").placeholder = t().search;
  $("q").closest(".search").classList.toggle("active", !!state.q);
}

/* 自前のドロップダウン（ボタン＋リスト）。矢印キー・Enter・Esc・外側クリックに対応。
   children を持つ項目は、カーソルを載せる（または → キー）と右にサブメニューを開く */
let openDD = null;
function dropdown(root, { label, value, groups, onChange }) {
  if (openDD?.root === root) openDD = null;
  const all = groups.flatMap((g) => g.options.flatMap((o) => [o, ...(o.children ?? [])]));
  const cur = all.find((o) => o.value === value) ?? all[0];
  const btn = h("button", { type: "button", class: `dd-btn${value ? " active" : ""}`, "aria-haspopup": "listbox", "aria-expanded": "false" },
    h("span", { class: "dd-l" }, label), h("span", { class: "dd-v" }, cur.btnLabel ?? cur.label), icon("chev"));
  const menu = h("div", { class: "dd-menu", role: "listbox", tabindex: "-1", "aria-label": label, hidden: true });
  const sub = h("div", { class: "dd-menu dd-sub", role: "listbox", tabindex: "-1", hidden: true });
  const isSel = (o) => o.value === value || (o.children ?? []).some((c) => c.value === value);

  // 一覧（本体とサブメニュー）ごとのハイライト
  const list = (container) => {
    const L = { els: [], hi: -1 };
    L.highlight = (i) => {
      L.hi = i;
      L.els.forEach((o, j) => o.classList.toggle("hi", j === i));
      L.els[i]?.scrollIntoView({ block: "nearest" });
    };
    L.key = (e, extra) => {
      if (e.key === "ArrowDown") { e.preventDefault(); L.highlight(Math.min(L.els.length - 1, L.hi + 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); L.highlight(Math.max(0, L.hi - 1)); }
      else if (e.key === "Home") { e.preventDefault(); L.highlight(0); }
      else if (e.key === "End") { e.preventDefault(); L.highlight(L.els.length - 1); }
      else if (e.key === "Tab") close();
      else extra(e);
    };
    L.container = container;
    return L;
  };
  const main = list(menu), side = list(sub);

  const option = (o, L, extra = {}) => {
    const el = h("div", {
      class: `dd-o${o.children ? " has-sub" : ""}${isSel(o) ? " sel" : ""}`, role: "option", "aria-selected": String(isSel(o)),
      ...(o.children ? { "aria-haspopup": "listbox" } : {}),
      ...extra,
    }, h("span", null, o.label), icon(o.children ? "chev" : "check"));
    el._opt = o;
    L.els.push(el);
    return el;
  };

  let subFor = null, subTimer = 0, lastPointer = "mouse";
  const closeSub = () => {
    clearTimeout(subTimer);
    sub.hidden = true; subFor = null;
    main.els.forEach((e) => e.classList.remove("open"));
  };
  const openSub = (el, focus) => {
    clearTimeout(subTimer);
    if (subFor !== el) {
      subFor = el;
      side.els = []; side.hi = -1;
      sub.replaceChildren(...el._opt.children.map((c) => {
        const ce = option(c, side, { onclick: () => choose(c), onpointermove: () => side.highlight(side.els.indexOf(ce)) });
        return ce;
      }));
      sub.setAttribute("aria-label", el._opt.label);
      main.els.forEach((e) => e.classList.toggle("open", e === el));
      sub.hidden = false;
      // 本体メニューの右に、項目の高さをそろえて出す。画面の右端からはみ出すなら左に出す
      sub.style.top = `${menu.offsetTop + el.offsetTop - menu.scrollTop - 5}px`;
      sub.style.left = `${menu.offsetLeft + menu.offsetWidth + 4}px`;
      if (sub.getBoundingClientRect().right > window.innerWidth - 8) sub.style.left = `${menu.offsetLeft - sub.offsetWidth - 4}px`;
    }
    if (focus) {
      side.highlight(Math.max(0, side.els.findIndex((e) => e.classList.contains("sel"))));
      sub.focus({ preventScroll: true });
    }
  };

  const close = () => {
    closeSub();
    menu.hidden = true; btn.setAttribute("aria-expanded", "false"); root.classList.remove("open");
    if (openDD?.root === root) openDD = null;
  };
  const choose = (o) => { close(); btn.focus(); if (o.value !== value) onChange(o.value); };

  groups.forEach((g, gi) => {
    if (!g.options.length) return;
    if (gi > 0) menu.append(h("div", { class: "dd-sep" }));
    if (g.label) menu.append(h("div", { class: "dd-h" }, g.label));
    for (const o of g.options) {
      const el = option(o, main, {
        onpointerdown: (e) => { lastPointer = e.pointerType; },
        onclick: () => {
          // タッチではカーソルを載せられないので、1 回目のタップでサブメニューを開く
          if (o.children && lastPointer === "touch" && subFor !== el) openSub(el, false);
          else choose(o);
        },
        onpointermove: (e) => {
          main.highlight(main.els.indexOf(el));
          if (e.pointerType === "touch") return;
          clearTimeout(subTimer);
          // 開いているサブメニューへ斜めに移動する途中でほかの項目を通っても、すぐには切り替えない
          const act = () => (o.children ? openSub(el, false) : closeSub());
          if (subFor && subFor !== el) subTimer = setTimeout(act, 180); else act();
        },
      });
      menu.append(el);
    }
  });
  sub.addEventListener("pointerenter", () => clearTimeout(subTimer));

  const open = () => {
    openDD?.close();
    menu.hidden = false; btn.setAttribute("aria-expanded", "true"); root.classList.add("open");
    main.highlight(Math.max(0, main.els.findIndex((o) => o.classList.contains("sel"))));
    menu.focus({ preventScroll: true });
    openDD = { root, close };
  };
  btn.addEventListener("click", () => (menu.hidden ? open() : close()));
  btn.addEventListener("keydown", (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(); } });
  menu.addEventListener("keydown", (e) => main.key(e, (e) => {
    const el = main.els[main.hi];
    if (e.key === "ArrowRight" && el?._opt.children) { e.preventDefault(); openSub(el, true); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (el) choose(el._opt); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
  }));
  sub.addEventListener("keydown", (e) => side.key(e, (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (side.els[side.hi]) choose(side.els[side.hi]._opt); }
    else if (e.key === "ArrowLeft" || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSub(); menu.focus({ preventScroll: true }); }
  }));
  // 本体メニューのスクロールでサブメニューの位置がずれるので閉じる
  menu.addEventListener("scroll", closeSub);
  root.replaceChildren(btn, menu, sub);
}
document.addEventListener("pointerdown", (e) => { if (openDD && !openDD.root.contains(e.target)) openDD.close(); });

/* ---------------- 描画: タイムライン ---------------- */
const TL = { startN: 0, endN: 0, px: 6 };
let measureCtx = null;
function textWidth(s, weight, size) {
  measureCtx ||= document.createElement("canvas").getContext("2d");
  measureCtx.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  return measureCtx.measureText(s).width;
}

function renderTimeline() {
  const px = (TL.px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--px-per-day")) || 6);
  const nameW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--name-w")) || 220;
  const tp = ymd(todayN);
  const startD = new Date(Date.UTC(tp.y, tp.m - 2, 1));
  const endD = new Date(Date.UTC(tp.y, tp.m + 13, 1));
  TL.startN = Math.floor(startD.getTime() / DAY);
  TL.endN = Math.floor(endD.getTime() / DAY);
  const W = (TL.endN - TL.startN) * px;
  const x = (n) => (n - TL.startN) * px;

  // 月の見出しと縦線
  const months = h("div", { class: "tl-months", style: { width: `${W}px` } });
  const lines = h("div", { class: "gridlines", style: { width: `${W}px` } });
  for (let d = new Date(startD); d < endD; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const n = Math.floor(d.getTime() / DAY);
    const y = d.getUTCFullYear(), m = d.getUTCMonth();
    const isCur = y === tp.y && m === tp.m;
    const label = state.lang === "ja" ? `${m + 1}月` : new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(d);
    months.append(h("div", { class: `tl-month${isCur ? " current" : ""}`, style: { left: `${x(n)}px` } },
      label, m === 0 || n === TL.startN ? h("small", null, String(y)) : null));
    lines.append(h("i", { style: { left: `${x(n)}px` } }));
  }

  // 1 行に収める: 締切チップと開催の帯をまとめて、重ならない範囲で同じ段に詰める
  const CHIP_H = 24, LANE = 30, PAD = 9;
  const rows = [];
  for (const ev of visibleEvents()) {
    const col = colors[ev.venue];
    const items = [];
    const all = deadlinesOf(ev);
    for (const d of all) {
      const n = dayNum(d.at);
      if (n < TL.startN || n >= TL.endN) continue;
      if (d.kind === "abstract" && all.some((o) => o.kind === "submission" && o.cycle === d.cycle)) continue;
      let k = kindText(d);
      let dateText = fmtDay(d.at);
      let left = x(n);
      if (d.kind === "submission") {
        // 同じサイクルの論文登録は投稿締切のチップにまとめる（登録日から投稿日まで伸びる）
        const abs = all.find((o) => o.kind === "abstract" && o.cycle === d.cycle);
        if (abs && dayNum(abs.at) >= TL.startN) {
          left = x(dayNum(abs.at));
          dateText = `${fmt(abs.at, { month: "numeric", day: "numeric" })} → ${fmtDay(d.at)}`;
          k = `${kindText(abs)} → ${kindText(d)}`;
        }
      }
      const cyW = d.cycle ? textWidth(d.cycle, 600, 10.5) + 10 + 6 : 0;
      const w = Math.ceil(Math.max(textWidth(k, 650, 12) + cyW + textWidth(dateText, 400, 11.5) + 6, x(n) - left)) + 18;
      const sel = state.sel && state.sel.id === ev.id && state.sel.idx === d.idx;
      items.push({ left, w, el: h("button", {
        type: "button", class: `chip ${d.kind}${isPast(d.at) ? " past" : ""}${sel ? " sel" : ""}`, "data-key": `${ev.id}|${d.idx}`,
        style: { left: `${left}px`, "min-width": `${w}px` },
        title: `${venueName(ev)} ${ev.year} — ${kindText(d)}${d.cycle ? ` (${d.cycle})` : ""}\n${fmtDateTime(d.at)} JST`,
        onclick: () => select(ev.id, d.idx),
      }, h("span", { class: "k" }, k), d.cycle ? h("span", { class: "cy" }, d.cycle) : null, h("span", { class: "d" }, dateText)) });
    }
    if (ev.event) {
      const s = dayNumOfDate(ev.event.start), e = dayNumOfDate(ev.event.end);
      if (e >= TL.startN && s < TL.endN) {
        const left = x(Math.max(s, TL.startN));
        const past = e < todayN;
        const md = (n) => fmt(fromDayNum(n), { month: "numeric", day: "numeric" });
        const sp = ymd(s), ep = ymd(e);
        const range = `${md(s)}–${sp.m === ep.m ? ep.d : md(e)}`;
        const city = hidePlace(ev) ? "" : ev.location?.city ?? (ev.location?.country ? country(ev.location.country) : "");
        const label = t().conference;
        const w = Math.ceil(textWidth(label, 750, 12) + textWidth(range, 650, 12) + (city ? textWidth(`· ${city}`, 500, 12) + 6 : 0) + 12 + 18 + 4);
        const sel = state.sel && state.sel.id === ev.id && state.sel.idx === "event";
        items.push({ left, w, el: h("button", {
          type: "button", class: `conf${past ? " past" : ""}${sel ? " sel" : ""}`, "data-key": `${ev.id}|event`, style: { left: `${left}px` },
          title: `${venueName(ev)} ${ev.year} — ${fmtLocalDate(ev.event.start)} – ${fmtLocalDate(ev.event.end)}${placeText(ev) ? ` · ${placeText(ev)}` : ""}`,
          onclick: () => select(ev.id, "event"),
        }, h("b", null, label), h("span", { class: "dt" }, range), city ? h("span", { class: "city" }, `· ${city}`) : null) });
      }
    }
    items.sort((a, b) => a.left - b.left);
    const laneEnds = [];
    for (const it of items) {
      let lane = laneEnds.findIndex((end) => end + 6 <= it.left);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(0); }
      laneEnds[lane] = it.left + it.w;
      it.el.style.setProperty("top", `${PAD + lane * LANE}px`);
    }
    const lanes = Math.max(laneEnds.length, 1);
    const track = h("div", { class: "tl-track", style: { width: `${W}px`, height: `${Math.max(PAD * 2 + (lanes - 1) * LANE + CHIP_H, 56)}px` } },
      items.map((it) => it.el));

    const place = placeText(ev);
    const name = h("button", {
      type: "button", class: "tl-name", style: { "--c": col }, onclick: () => select(ev.id, null),
    },
    // 1 行目: 会議名（長ければ省略）。2 行目: 開催地（省略）＋ 右端にラベル。どちらも欄からはみ出さない
    h("span", { class: "n", title: `${venueName(ev)} ${ev.year}` }, isFav(ev.venue) ? icon("starOn") : null, `${venueName(ev)} ${ev.year}`),
    h("span", { class: "loc" },
      place ? icon("pin") : null,
      h("span", { class: "pl", title: place ?? "" }, place ?? ""),
      ev.status === "estimated" ? h("span", { class: "m" }, t().estimated) : null,
      ev.deadlines.length === 0 ? h("span", { class: "m" }, t().tba) : null));
    rows.push(h("div", { class: `tl-row${isFav(ev.venue) ? " fav" : ""}`, style: { "--c": col, "--on-c": onColors[ev.venue] } }, name, track));
  }

  const nowX = nameW + (now.getTime() - fromDayNum(TL.startN).getTime()) / DAY * px;
  const canvas = h("div", { class: "tl-canvas", style: { width: `${nameW + W}px` } },
    h("div", { class: "tl-head" }, h("div", { class: "tl-corner" }, t().venueCol), months),
    lines,
    ...rows,
    h("div", { class: "now-line", style: { left: `${nowX}px` } }),
    h("div", { class: "now-badge", style: { left: `${nowX}px` } }, fmt(now, { month: "numeric", day: "numeric" })),
  );
  const scroller = h("div", { class: "tl", onscroll: () => { state.tlScroll = scroller.scrollLeft; } }, canvas);
  $("view").replaceChildren(scroller);
  if (rows.length === 0) $("view").append(h("div", { class: "empty-view" }, state.favOnly && favs.size === 0 ? t().favEmpty : t().noMatch));
  if (state.tlScroll == null) scrollTimelineTo(todayN, false);
  else scroller.scrollLeft = state.tlScroll;
}

function trackWidthVisible(scroller) {
  const nameW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--name-w")) || 220;
  return { nameW, w: scroller.clientWidth - nameW };
}
function scrollTimelineTo(n, smooth) {
  const scroller = document.querySelector(".tl");
  if (!scroller) return;
  const { w } = trackWidthVisible(scroller);
  const target = (n - TL.startN) * TL.px - w * 0.22;
  scroller.scrollTo({ left: Math.max(0, target), behavior: smooth ? "smooth" : "auto" });
  state.tlScroll = Math.max(0, target);
}
/* ---------------- 詳細パネル ---------------- */
// 選択の切り替えでは画面全体を描き直さない（スクロール位置を保つため）
function select(id, idx) {
  state.sel = { id, idx };
  updateSelection();
}
function closeDetail() {
  state.sel = null;
  updateSelection();
}
function updateSelection() {
  const key = state.sel ? `${state.sel.id}|${state.sel.idx}` : "";
  document.querySelectorAll("[data-key]").forEach((el) => el.classList.toggle("sel", el.dataset.key === key));
  renderDetail();
  syncUrl();
}

function renderDetail() {
  const panel = $("detail");
  const ev = state.sel && DATA.events.find((e) => e.id === state.sel.id);
  panel.classList.toggle("open", !!ev);
  panel.setAttribute("aria-hidden", String(!ev));
  if (!ev) { panel.replaceChildren(); return; }
  const v = venues[ev.venue];
  const col = colors[ev.venue];
  panel.style.setProperty("--c", col);

  const rows = h("div", { class: "d-rows" });
  if (ev.event) {
    rows.append(h("div", { class: "d-row" }, icon("cal"), h("div", null,
      h("div", { class: "v" }, `${fmtLocalDate(ev.event.start, true)} – ${fmtLocalDate(ev.event.end)}`),
      h("div", { class: "s" }, t().conference))));
  }
  if (placeText(ev)) {
    rows.append(h("div", { class: "d-row" }, icon("pin"), h("div", null,
      h("div", { class: "v" }, placeText(ev)),
      ev.location.venue ? h("div", { class: "s" }, ev.location.venue) : null)));
  }

  // 締切（サイクルごと）
  const dls = deadlinesOf(ev);
  const dl = h("div", { class: "dl" });
  if (dls.length === 0) dl.append(h("p", { class: "empty-note" }, t().tba));
  let lastCycle;
  for (const d of dls) {
    if (d.cycle !== lastCycle) { if (d.cycle) dl.append(h("div", { class: "dl-cycle" }, d.cycle)); lastCycle = d.cycle; }
    const left = daysLeft(d.at);
    const sel = state.sel.idx === d.idx;
    const item = h("div", { class: `dl-item ${d.kind}${isPast(d.at) ? " past" : ""}${sel ? " sel" : ""}` },
      h("span", { class: "bar" }),
      h("div", null,
        h("div", { class: "k" }, kindText(d)),
        h("div", { class: "w" }, `${fmtDateTime(d.at)} JST`),
        h("div", { class: "o" }, `${d.date}${d.time ? ` ${d.time}` : ""} ${d.timezone}${d.time ? "" : ` — ${t().noTime}`}`)),
      h("span", { class: `left${left >= 0 && left <= 30 ? " soon" : ""}` }, t().left(left)));
    dl.append(item);
    if (sel) requestAnimationFrame(() => item.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  const links = h("div", { class: "d-links" });
  if (ev.links?.website) links.append(safeLink(ev.links.website, t().website, icon("ext")));
  if (ev.links?.cfp) links.append(safeLink(ev.links.cfp, t().cfp, icon("ext")));

  panel.replaceChildren(
    h("div", { class: "d-actions" },
      h("button", {
        type: "button", class: `icon-btn d-fav${isFav(ev.venue) ? " on" : ""}`, "aria-pressed": String(isFav(ev.venue)),
        "aria-label": isFav(ev.venue) ? t().favRemove : t().favAdd, title: isFav(ev.venue) ? t().favRemove : t().favAdd,
        onclick: () => toggleFav(ev.venue),
      }, icon(isFav(ev.venue) ? "starOn" : "star")),
      h("button", { type: "button", class: "icon-btn", "aria-label": t().close, onclick: closeDetail }, icon("x"))),
    h("span", { class: "d-tag" }, h("i"), `${v?.short ?? ev.venue}`, 
      ev.status === "estimated" ? h("span", { class: "d-badge" }, t().estimated) : null),
    h("h2", { class: "d-title" }, `${v?.name?.[state.lang] ?? v?.name?.en ?? ev.venue} ${ev.year}`),
    rows,
    h("div", { class: "d-h" }, h("span", null, t().deadlines), h("span", null, t().jst)),
    dl,
    ev.note ? h("div", { class: "d-h" }, t().note) : null,
    ev.note ? h("p", { class: "d-note" }, ev.note[state.lang] ?? ev.note.en) : null,
    links.childElementCount ? h("div", { class: "d-h" }, t().links) : null,
    links.childElementCount ? links : null,
    h("div", { class: "d-meta" },
      h("div", null, `${t().verified}: ${ev.verified_at}`),
      h("div", null, `${t().sources}: `, ...ev.sources.flatMap((s, i) => [i ? ", " : "", safeLink(s, new URL(s).hostname)]))),
  );
}

/* ---------------- 操作 ---------------- */
function shift(k) {
  document.querySelector(".tl")?.scrollBy({ left: k * 30 * TL.px, behavior: "smooth" });
}
function goToday() {
  scrollTimelineTo(todayN, true);
}

function wire() {
  $("lang").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { state.lang = b.dataset.lang; render(); } });
  $("todayBtn").addEventListener("click", goToday);
  $("favOnly").addEventListener("click", () => { state.favOnly = !state.favOnly; render(); });
  const q = $("q");
  q.value = state.q;
  q.addEventListener("input", () => { state.q = q.value.slice(0, 60); render(); });
  q.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (q.value) { q.value = ""; state.q = ""; render(); } else q.blur(); }
  });
  $("prevBtn").addEventListener("click", () => shift(-1));
  $("nextBtn").addEventListener("click", () => shift(1));
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof Element && e.target.closest("input, textarea, select, .dd"))) return;
    if (e.key === "/") { e.preventDefault(); $("q").focus(); $("q").select(); return; }
    if (e.key === "Escape" && state.sel) closeDetail();
    else if (e.key === "t" || e.key === "T") goToday();
    else if (e.key === "ArrowLeft") shift(-1);
    else if (e.key === "ArrowRight") shift(1);
  });
  let resizeTimer;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 150); });
}

async function main() {
  const res = await fetch("data.json", { cache: "no-store" });
  DATA = await res.json();
  venues = Object.fromEntries(DATA.venues.map((v) => [v.id, v]));
  // タイムラインと同じ並び（ティア順 → venues.yaml の順）で色を割り当てる
  const order = DATA.venues.map((v, i) => [v, i]).sort((a, b) => a[0].tier - b[0].tier || a[1] - b[1]).map(([v]) => v.id);
  const vc = venueColors(order);
  colors = Object.fromEntries(Object.entries(vc).map(([id, x]) => [id, x.c]));
  onColors = Object.fromEntries(Object.entries(vc).map(([id, x]) => [id, x.on]));
  const selId = params.get("sel");
  if (selId && DATA.events.some((e) => e.id === selId)) state.sel = { id: selId, idx: null };
  wire();
  render();
}
main().catch((e) => {
  $("view").replaceChildren(h("p", { class: "empty-note", style: { padding: "24px" } }, `Failed to load data: ${e.message}`));
});
