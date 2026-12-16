import { z } from "zod";

/** YYYY-MM-DD */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD の形式で書いてください")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "存在しない日付です");

/** 締切のタイムゾーン: "AoE"（UTC-12）または IANA 名（例: Asia/Tokyo） */
const timezone = z.string().refine((tz) => {
  if (tz === "AoE") return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "AoE か IANA タイムゾーン名（例: Asia/Tokyo）を指定してください");

/** 画面にリンクとして出すので https のみ許可する（javascript: などを防ぐ） */
const httpsUrl = z.string().url().refine((u) => u.startsWith("https://"), "https:// で始まる URL にしてください");

const localized = z.object({
  en: z.string().min(1),
  ja: z.string().min(1).optional(),
});

export const DeadlineKind = z.enum([
  "abstract", // 要旨・論文登録
  "submission", // 投稿
  "rebuttal", // 反論期間
  "notification", // 採否通知
  "camera_ready", // 最終原稿
  "cfp", // 産業系イベントの発表募集
  "other",
]);

export const Deadline = z
  .object({
    kind: DeadlineKind,
    /** 複数サイクルの学会ではサイクル名（例: "Cycle 1", "Fall"） */
    cycle: z.string().optional(),
    /** kind だけでは伝わらない場合の補足 */
    label: localized.optional(),
    date: isoDate,
    /** 時刻の指定がなければ、その日の 23:59 とみなす */
    time: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "HH:MM の形式で書いてください")
      .optional(),
    timezone,
  })
  .strict();

export const Venue = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    short: z.string().min(1),
    name: localized,
    tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    tags: z.array(z.string()).default([]),
    website: httpsUrl.optional(),
  })
  .strict();

export const Event = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+-\d{4}$/, "<venue>-<year> の形式にしてください"),
    venue: z.string(),
    year: z.number().int().min(2000).max(2100),
    location: z
      .object({
        city: z.string().optional(),
        country: z.string().length(2, "ISO 3166-1 alpha-2（例: JP, US）").optional(),
        venue: z.string().optional(),
      })
      .strict()
      .optional(),
    event: z.object({ start: isoDate, end: isoDate }).strict().optional(),
    deadlines: z.array(Deadline).default([]),
    links: z
      .object({
        website: httpsUrl.optional(),
        cfp: httpsUrl.optional(),
      })
      .strict()
      .default({}),
    /** 情報の出典 URL（必須） */
    sources: z.array(httpsUrl).min(1, "出典 URL を少なくとも 1 つ書いてください"),
    verified_at: isoDate,
    /** confirmed: 公式発表済み / estimated: 前年などからの推定 */
    status: z.enum(["confirmed", "estimated"]),
    note: localized.optional(),
  })
  .strict()
  .superRefine((ev, ctx) => {
    if (ev.event && ev.event.start > ev.event.end) {
      ctx.addIssue({ code: "custom", path: ["event"], message: "開催の終了日が開始日より前です" });
    }
    if (!ev.id.startsWith(`${ev.venue}-`) || !ev.id.endsWith(`-${ev.year}`)) {
      ctx.addIssue({ code: "custom", path: ["id"], message: "id は <venue>-<year> と一致させてください" });
    }
  });

export const VenueList = z.array(Venue);

export type Venue = z.infer<typeof Venue>;
export type Event = z.infer<typeof Event>;
export type Deadline = z.infer<typeof Deadline>;
