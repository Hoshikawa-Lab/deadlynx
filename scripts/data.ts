/** data/ の YAML を読み込み、検証済みのデータを返す（プレビューとビルドで共用） */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { Event, VenueList } from "../schema/event.ts";

export const root = fileURLToPath(new URL("..", import.meta.url));

export function loadData() {
  const venues = VenueList.parse(parse(readFileSync(join(root, "data/venues.yaml"), "utf8")));
  const dir = join(root, "data/events");
  const events = readdirSync(dir)
    .filter((f) => f.endsWith(".yaml"))
    .map((f) => Event.parse(parse(readFileSync(join(dir, f), "utf8"))));
  return { generated_at: new Date().toISOString(), venues, events };
}
