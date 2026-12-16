/** 公開用の静的ファイルを dist/ に出力する（GitHub Pages 用）。 npm run build */
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadData, root } from "./data.ts";

const out = join(root, "dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ["index.html", "style.css", "app.js", "favicon.svg"]) cpSync(join(root, "site", f), join(out, f));
writeFileSync(join(out, "data.json"), JSON.stringify(loadData()));
console.log(`built: ${out}`);
