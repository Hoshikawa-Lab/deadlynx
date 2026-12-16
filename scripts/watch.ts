/**
 * 公式ページの変更検知（M2a、LLM なし）
 *
 * 各イベントの links / sources に載っている URL を取得し、本文のテキストを取り出してハッシュを比べる。
 * - 本文は data/watch/pages/<key>.txt に保存する。他者の文章なのでリポジトリには入れない（.gitignore 済み。Actions ではキャッシュに置く）
 *   リポジトリに残すのは state.json のハッシュだけ。変わった行の抜粋はレポートに載せる
 * - 状態は data/watch/state.json に保存する（毎回変わる「確認日時」は持たない。変化があったときだけ差分が出る）
 * - 結果は Markdown のレポートにまとめる（Actions では PR 本文や Issue に使う）
 *
 * 使い方: npm run watch -- [--report <path>] [--only <venue-id,...>]
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadData } from "./data.ts";
import { PAGES_DIR, STATE_FILE, keyOf } from "./pages.ts";

/* ---------------- 設定 ---------------- */
const USER_AGENT = "Mozilla/5.0 (compatible; conference-deadline-watcher/0.1)";
const TIMEOUT_MS = 30_000;
const CONCURRENCY = 4; // 全体の同時取得数（同じホストへは 1 本ずつ）
const SHORT_TEXT = 400; // これより短い本文は「JavaScript で描画するページかも」として知らせる
const STALE_DAYS = 30; // verified_at がこれより古いイベントを知らせる


type PageState = {
  url: string;
  events: string[];
  hash: string | null;
  status: "ok" | "error";
  error?: string;
  http?: number;
  chars?: number;
  first_seen: string;
  last_changed: string | null;
  /** 失敗が続いている場合、最初に失敗した日時 */
  error_since?: string;
};
type State = Record<string, PageState>; // キーは keyOf(url)

/* ---------------- 引数 ---------------- */
const args = process.argv.slice(2);
const argOf = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const reportPath = argOf("--report");
/** 変更があったページを参照しているイベントの一覧（JSON）の出力先。M2b の抽出が読む */
const changedOut = argOf("--changed-out");
const only = argOf("--only")?.split(",").map((s) => s.trim()).filter(Boolean);

/* ---------------- HTML → テキスト ---------------- */
const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", middot: "·", copy: "©", reg: "®",
};
function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}
/** 本文の比較に使うテキスト。見た目に関係しない部分（script, style, 属性など）は捨てる */
export function htmlToText(html: string) {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|svg|template|head|iframe)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(p|div|section|article|header|footer|main|nav|aside|li|ul|ol|tr|table|thead|tbody|h[1-6]|dt|dd|dl|blockquote|pre|form|fieldset)\b[^>]*>/gi, "\n")
    .replace(/<\/?(td|th)\b[^>]*>/gi, "\t")
    .replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  return s
    .split("\n")
    .map((line) => line.replace(/[ \t 　]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/* ---------------- 変わった行の抜粋 ---------------- */
const DIFF_MAX_LINES = 12;
const DIFF_MAX_CHARS = 200;
/** 前回と今回の本文で、片方にしかない行を抜き出す（順序は今回の本文に合わせる）。引用は短く切る */
function lineDiff(before: string, after: string): string[] {
  const a = before.split("\n"), b = after.split("\n");
  const inA = new Set(a), inB = new Set(b);
  const cut = (l: string) => (l.length > DIFF_MAX_CHARS ? `${l.slice(0, DIFF_MAX_CHARS)}…` : l);
  const out = [...a.filter((l) => l && !inB.has(l)).map((l) => `- ${cut(l)}`), ...b.filter((l) => l && !inA.has(l)).map((l) => `+ ${cut(l)}`)];
  return out.length > DIFF_MAX_LINES ? [...out.slice(0, DIFF_MAX_LINES), `…（ほか ${out.length - DIFF_MAX_LINES} 行）`] : out;
}

/* ---------------- 取得 ---------------- */
async function fetchText(url: string): Promise<{ text: string; http: number }> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "accept-language": "en,ja;q=0.8" },
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { http: res.status });
      const type = res.headers.get("content-type") ?? "";
      if (!/html|text\/plain/i.test(type)) throw new Error(`HTML ではない応答です（${type || "content-type なし"}）`);
      const body = await res.text();
      return { text: htmlToText(body), http: res.status };
    } catch (e) {
      last = e;
      const http = (e as { http?: number }).http;
      if (http && http >= 400 && http < 500 && http !== 429) break; // 404 などは再試行しない
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw last;
}

/** 同じホストへは 1 本ずつ、全体では CONCURRENCY 本まで並べて実行する */
async function runLimited<T>(items: T[], host: (t: T) => string, fn: (t: T) => Promise<void>) {
  const busy = new Set<string>();
  const queue = [...items];
  let running = 0;
  await new Promise<void>((resolve) => {
    const pump = () => {
      if (!queue.length && !running) return resolve();
      for (let i = 0; i < queue.length && running < CONCURRENCY; ) {
        const item = queue[i]!;
        const h = host(item);
        if (busy.has(h)) { i++; continue; }
        queue.splice(i, 1);
        busy.add(h); running++;
        fn(item).finally(() => { busy.delete(h); running--; pump(); });
      }
    };
    pump();
  });
}

/* ---------------- 本体 ---------------- */
const now = new Date();
const nowIso = now.toISOString();
const today = nowIso.slice(0, 10);
const { venues, events } = loadData();
const venueName = Object.fromEntries(venues.map((v) => [v.id, v.short]));

// 監視する URL と、それを参照しているイベント
const targets = new Map<string, Set<string>>();
for (const ev of events) {
  if (only && !only.includes(ev.venue)) continue;
  for (const url of [ev.links?.website, ev.links?.cfp, ...(ev.sources ?? [])]) {
    if (!url) continue;
    if (!targets.has(url)) targets.set(url, new Set());
    targets.get(url)!.add(ev.id);
  }
}

mkdirSync(PAGES_DIR, { recursive: true });
const state: State = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};

type Result = {
  key: string; url: string; events: string[];
  kind: "new" | "changed" | "same" | "error" | "recovered";
  detail?: string; short?: boolean;
  /** 前回は取れていた（今回はじめて失敗した）。続けて失敗しているページは毎回は知らせない */
  newError?: boolean;
  /** 前回の本文があれば、変わった行の抜粋 */
  diff?: string[];
  since?: string;
};
const results: Result[] = [];

await runLimited([...targets.keys()], (u) => new URL(u).hostname, async (url) => {
  const key = keyOf(url);
  const evs = [...targets.get(url)!].sort();
  const prev = state[key];
  try {
    const { text, http } = await fetchText(url);
    const hash = createHash("sha256").update(text).digest("hex");
    const kind: Result["kind"] = !prev?.hash ? "new" : prev.hash !== hash ? "changed" : prev.status === "error" ? "recovered" : "same";
    const file = join(PAGES_DIR, `${key}.txt`);
    const diff = kind === "changed" && existsSync(file) ? lineDiff(readFileSync(file, "utf8"), `# ${url}\n\n${text}\n`) : undefined;
    writeFileSync(file, `# ${url}\n\n${text}\n`);
    state[key] = {
      url, events: evs, hash, status: "ok", http, chars: text.length,
      first_seen: prev?.first_seen ?? nowIso,
      last_changed: kind === "changed" || kind === "new" ? nowIso : prev?.last_changed ?? null,
    };
    results.push({ key, url, events: evs, kind, short: text.length < SHORT_TEXT, diff });
  } catch (e) {
    const http = (e as { http?: number }).http;
    const code = (e as { cause?: { code?: string } }).cause?.code;
    const msg = e instanceof Error && e.name === "TimeoutError" ? "タイムアウト"
      : http === 403 || code === "ECONNRESET" ? `アクセスを拒否されました（${http ? `HTTP ${http}` : code}。ボット対策の可能性）`
      : http ? `HTTP ${http}` : code ?? (e instanceof Error ? e.message : String(e));
    // 失敗しても前回の本文と hash は残す（次に取れたときに比べられるように）
    state[key] = {
      url, events: evs, hash: prev?.hash ?? null, status: "error", error: msg, http,
      chars: prev?.chars, first_seen: prev?.first_seen ?? nowIso, last_changed: prev?.last_changed ?? null,
      error_since: prev?.status === "error" ? prev.error_since ?? nowIso : nowIso,
    };
    results.push({ key, url, events: evs, kind: "error", detail: msg, newError: prev?.status !== "error", since: state[key]!.error_since });
  }
});

// どのイベントからも参照されなくなった URL は片づける（--only のときは他を消さない）
if (!only) {
  const live = new Set([...targets.keys()].map(keyOf));
  for (const key of Object.keys(state)) if (!live.has(key)) delete state[key];
  for (const f of readdirSync(PAGES_DIR)) if (f.endsWith(".txt") && !live.has(f.slice(0, -4))) rmSync(join(PAGES_DIR, f));
}
const sorted = Object.fromEntries(Object.entries(state).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(STATE_FILE, `${JSON.stringify(sorted, null, 2)}\n`);

/* ---------------- 期限切れ・古いデータ ---------------- */
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const stale = events
  .filter((ev) => (!only || only.includes(ev.venue)) && daysBetween(ev.verified_at, today) > STALE_DAYS)
  .map((ev) => ev.id);
const ended = events
  .filter((ev) => (!only || only.includes(ev.venue)) && ev.event && ev.event.end < today)
  .map((ev) => ev.id);
const noDeadlines = events.filter((ev) => (!only || only.includes(ev.venue)) && !ev.deadlines.length).map((ev) => ev.id);

/* ---------------- レポート ---------------- */
const by = (k: Result["kind"]) => results.filter((r) => r.kind === k).sort((a, b) => a.url.localeCompare(b.url));
const changed = by("changed"), added = by("new"), errors = by("error"), recovered = by("recovered");
const newErrors = errors.filter((r) => r.newError), oldErrors = errors.filter((r) => !r.newError);
const shortPages = results.filter((r) => r.short && r.kind !== "error");
const evLabel = (ids: string[]) => ids.map((id) => {
  const ev = events.find((e) => e.id === id);
  return ev ? `${venueName[ev.venue] ?? ev.venue} ${ev.year}` : id;
}).join(", ");
const line = (r: Result) => `- ${evLabel(r.events)}: <${r.url}>${r.detail ? ` — ${r.detail}` : ""}`;

const md: string[] = [];
md.push(`## 公式ページの変更検知（${today}）`, "");
md.push(`確認したページ: ${results.length} 件 ／ 変更あり: ${changed.length} ／ 新規: ${added.length} ／ 取得失敗: ${errors.length}`, "");
if (changed.length) {
  md.push("### 変更があったページ", "", "変わった行の抜粋を載せます（- が消えた行、+ が増えた行）。締切や開催日が変わっていれば `data/events/` を直します。", "");
  for (const r of changed) {
    md.push(line(r));
    if (r.diff?.length) md.push("", "  ```diff", ...r.diff.map((d) => `  ${d.replace(/`/g, "'")}`), "  ```", "");
  }
  md.push("");
}
if (added.length) md.push("### 新しく監視を始めたページ", "", ...added.map(line), "");
if (recovered.length) md.push("### 取得できるようになったページ", "", ...recovered.map(line), "");
if (newErrors.length) md.push("### 新しく取得できなくなったページ", "", "ページが移動・削除された可能性があります。出典 URL を確認してください。", "", ...newErrors.map(line), "");
if (oldErrors.length) {
  md.push("### 前から取得できていないページ", "", "自動では確認できないので、ときどき手で確認してください。", "");
  md.push(...oldErrors.map((r) => `${line(r)}（${r.since?.slice(0, 10)} から）`), "");
}
if (shortPages.length) {
  md.push("### 本文がほとんど取れなかったページ", "", "JavaScript で描画するページかもしれません。この方法では変更を検知できないことがあります。", "");
  md.push(...shortPages.map((r) => `- ${evLabel(r.events)}: <${r.url}>（${state[r.key]?.chars ?? 0} 文字）`), "");
}
if (ended.length) md.push("### 開催が終わったイベント", "", "翌年の回を追加する時期です。", "", ...ended.map((id) => `- ${evLabel([id])}`), "");
if (noDeadlines.length) md.push("### 締切が未発表のイベント", "", ...noDeadlines.map((id) => `- ${evLabel([id])}`), "");
if (stale.length) md.push(`### ${STALE_DAYS} 日以上確認していないイベント`, "", ...stale.map((id) => `- ${evLabel([id])}`), "");
const report = md.join("\n");

if (reportPath) writeFileSync(reportPath, `${report}\n`);
if (changedOut) {
  const ids = [...new Set(changed.flatMap((r) => r.events))].sort();
  writeFileSync(changedOut, `${JSON.stringify({ events: ids, pages: changed.map((r) => r.url) }, null, 2)}\n`);
}
console.log(report);

// GitHub Actions に結果を渡す
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, [
    `changed=${changed.length}`,
    `new=${added.length}`,
    `errors=${errors.length}`,
    `new_errors=${newErrors.length}`,
    // 人が見る必要があるもの（毎週同じ内容で通知しないよう、続いている失敗は数えない）
    `attention=${changed.length + newErrors.length}`,
  ].join("\n") + "\n");
}
