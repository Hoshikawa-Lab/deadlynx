/** data/events/*.yaml と同じ書き方（1 行のフロー形式）で YAML を書く */

/** 値を YAML のスカラーとして書く。既存のファイルと同じく、時刻は引用符で囲み、紛らわしい文字列も引用符で囲む */
const scalar = (k: string, v: unknown): string => {
  if (typeof v !== "string") return JSON.stringify(v);
  if (k === "time") return `"${v}"`;
  const plain = /^[^\s:,{}[\]#&*!|>'"%@`?-][^:,{}[\]#]*$/.test(v) && !/\s$/.test(v) &&
    !/^(true|false|null|yes|no|on|off|~|[-+]?\d+(\.\d+)?)$/i.test(v);
  return plain ? v : JSON.stringify(v);
};
/** { a: 1, b: x } の形で 1 行に書く（既存のファイルと同じ書き方） */
export const flowMap = (o: object): string =>
  `{ ${Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}: ${typeof v === "object" ? flowMap(v as object) : scalar(k, v)}`)
    .join(", ")} }`;
