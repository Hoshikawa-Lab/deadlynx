# conf-timetable

セキュリティ分野の学会の締切・開催日程を、カレンダー形式のタイムテーブルで公開するプロジェクトです。
*A calendar-style timetable of security conference deadlines and dates.*

> ⚠️ 掲載情報は必ず各学会の公式サイトで確認してください。誤りを見つけたら [Issue で報告](../../issues/new?template=report-error.yml)してください。
> *Always confirm dates on the official conference website. Found a mistake? Please open an issue.*

## 状況 / Status

M0（データの形と Tier 1 の 4 学会）まで完了。計画は [PLAN.md](PLAN.md) を参照。

| 学会 | 年 | 状態 |
|---|---|---|
| IEEE S&P | 2027 | 公式発表済み |
| USENIX Security | 2027 | 公式発表済み |
| NDSS | 2027 | 公式発表済み |
| ACM CCS | 2027 | 開催日のみ発表（締切は未発表） |

## データ / Data

- `data/venues.yaml` — 対象学会の一覧
- `data/events/<venue>-<year>.yaml` — 学会・年ごとの日程
- 形は [`schema/event.ts`](schema/event.ts) で定義（Zod）
- 締切のタイムゾーンは `AoE`（UTC-12）または IANA 名（例: `Asia/Tokyo`）
- 各ファイルに出典 URL（`sources`）と確認日（`verified_at`）が必須

### データを追加・修正する

```sh
npm install
npm run validate   # データの検証
npm run typecheck  # 型チェック
```

Pull Request では CI が同じ検証を実行します。

## 出典 / Sources

日程は各学会の公式サイト（CFP ページ）から取得しています。各イベントの出典は `sources` に記載しています。

## ライセンス / License

コード: [MIT](LICENSE)。
