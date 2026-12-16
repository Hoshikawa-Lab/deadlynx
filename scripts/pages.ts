/** 公式ページのスナップショット（data/watch/pages/）の置き場所。watch.ts と extract.ts で共用する */
import { createHash } from "node:crypto";
import { join } from "node:path";
import { root } from "./data.ts";

export const WATCH_DIR = join(root, "data/watch");
export const PAGES_DIR = join(WATCH_DIR, "pages");
export const STATE_FILE = join(WATCH_DIR, "state.json");

/** URL からスナップショットのファイル名（拡張子なし）を作る */
export const keyOf = (url: string) => {
  const u = new URL(url);
  const slug = `${u.hostname}${u.pathname}${u.search}`.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${slug}-${createHash("sha256").update(url).digest("hex").slice(0, 8)}`;
};

export const pagePath = (url: string) => join(PAGES_DIR, `${keyOf(url)}.txt`);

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
