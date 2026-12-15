/**
 * data/ 以下のデータを検証する。
 *   npm run validate
 * エラーがあれば一覧を出して終了コード 1 で終わる（CI で使う）。
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { Event, VenueList } from "../schema/event.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const errors: string[] = [];

const venuesRaw = parse(readFileSync(join(root, "data/venues.yaml"), "utf8"));
const venues = VenueList.safeParse(venuesRaw);
if (!venues.success) {
  for (const i of venues.error.issues) errors.push(`venues.yaml ${i.path.join(".")}: ${i.message}`);
}
const venueIds = new Set(venues.success ? venues.data.map((v) => v.id) : []);
if (venues.success && venueIds.size !== venues.data.length) errors.push("venues.yaml: id が重複しています");

const eventsDir = join(root, "data/events");
const files = readdirSync(eventsDir).filter((f) => f.endsWith(".yaml"));
const seen = new Set<string>();

for (const file of files) {
  const raw = parse(readFileSync(join(eventsDir, file), "utf8"));
  const res = Event.safeParse(raw);
  if (!res.success) {
    for (const i of res.error.issues) errors.push(`${file} ${i.path.join(".")}: ${i.message}`);
    continue;
  }
  const ev = res.data;
  if (basename(file, ".yaml") !== ev.id) errors.push(`${file}: ファイル名と id (${ev.id}) が一致しません`);
  if (!venueIds.has(ev.venue)) errors.push(`${file}: venue "${ev.venue}" が venues.yaml にありません`);
  if (seen.has(ev.id)) errors.push(`${file}: id "${ev.id}" が重複しています`);
  seen.add(ev.id);
}

if (errors.length > 0) {
  console.error(`検証エラー ${errors.length} 件:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`OK: 学会 ${venueIds.size} 件, イベント ${files.length} 件`);
