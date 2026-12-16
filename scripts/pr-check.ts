/**
 * PR の機械的なチェック（LLM を使わない）
 *
 * - 自動更新の PR（watch/ で始まるブランチ）が data/ の外を変えていないか
 * - data/ に新しく出てきた URL の一覧。今まで出典にない新しいドメインには印を付ける
 *
 * 使い方: npm run pr-check -- --base <ref> [--head-ref <branch>] [--report <path>]
 * 問題があれば終了コード 1 で終わる
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const argOf = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = argOf("--base") ?? "origin/main";
const headRef = argOf("--head-ref") ?? "";
const reportPath = argOf("--report");

const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const files = git("diff", "--name-only", `${base}...HEAD`).split("\n").filter(Boolean);
const problems: string[] = [];

// 自動更新の PR は data/ だけを変える
const isBot = headRef.startsWith("watch/");
if (isBot) {
  const outside = files.filter((f) => !f.startsWith("data/"));
  if (outside.length) problems.push(`自動更新の PR が data/ の外を変更しています: ${outside.join(", ")}`);
}

// data/ の YAML に追加された URL（スナップショットの本文は除く）
const diff = git("diff", "-U0", `${base}...HEAD`, "--", "data", ":(exclude)data/watch/pages");
const added = new Set<string>();
for (const line of diff.split("\n")) {
  if (!line.startsWith("+") || line.startsWith("+++")) continue;
  for (const m of line.matchAll(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)\]},]+/gi)) added.add(m[0]);
}
const knownText = git("grep", "-h", "-o", "-I", "-E", "https?://[^ \"'<>)]+", base, "--", "data/events", "data/venues.yaml").toString();
const knownHosts = new Set(
  knownText.split("\n").map((u) => { try { return new URL(u.replace(/^[^:]+:(?=https?:)/, "")).hostname; } catch { return ""; } }).filter(Boolean),
);
const rows: string[] = [];
for (const u of [...added].sort()) {
  let host = "";
  try { host = new URL(u).hostname; } catch { problems.push(`URL として読めません: ${u}`); continue; }
  if (!u.startsWith("https://")) problems.push(`https 以外の URL です: ${u}`);
  rows.push(`- ${knownHosts.has(host) ? "" : "**新しいドメイン** "}\`${host}\` — ${u}`);
}

const md = [
  "## PR の機械チェック",
  "",
  `変更されたファイル: ${files.length} 件${isBot ? "（自動更新の PR）" : ""}`,
  "",
  problems.length ? "### 問題" : "### 問題はありませんでした",
  ...(problems.length ? ["", ...problems.map((p) => `- ${p}`)] : []),
  "",
  "### 追加された URL",
  "",
  ...(rows.length ? rows : ["（なし）"]),
  "",
].join("\n");
if (reportPath) writeFileSync(reportPath, md);
console.log(md);
if (problems.length) process.exit(1);
