/**
 * 開発用サーバー: site/ の画面と、data/ から作った data.json を配信する。
 *   npm run preview  → http://localhost:4321
 * ファイルを保存したらブラウザを再読み込みすれば反映される。
 */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadData, root } from "./data.ts";

const PORT = Number(process.env.PORT ?? 4321);

// 配信するファイルを固定する（リクエストのパスをそのまま使わない）
const FILES: Record<string, [string, string]> = {
  "/": ["site/index.html", "text/html; charset=utf-8"],
  "/index.html": ["site/index.html", "text/html; charset=utf-8"],
  "/style.css": ["site/style.css", "text/css; charset=utf-8"],
  "/app.js": ["site/app.js", "text/javascript; charset=utf-8"],
  "/favicon.svg": ["site/favicon.svg", "image/svg+xml"],
};

createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0] ?? "/";
  try {
    if (path === "/data.json") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(loadData()));
      return;
    }
    const f = FILES[path];
    if (!f) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": f[1], "cache-control": "no-store" }).end(readFileSync(join(root, f[0])));
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end(String(e));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`preview: http://localhost:${PORT}`));
