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
