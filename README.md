# Deadlynx

学会の締切と開催日程を、横長のタイムラインで見られるサイトです（Deadlynx = deadline + lynx）。
*A timeline of academic conference deadlines and dates.*

> ⚠️ 掲載情報は必ず各学会の公式サイトで確認してください。誤りを見つけたら [Issue で報告](../../issues/new?template=report-error.yml)してください。
> *Always confirm dates on the official conference website. Found a mistake? Please open an issue.*

## 収録している分野 / Fields

| 分野 | 下位分野 |
|---|---|
| セキュリティ | プライバシー、ユーザビリティ、無線・モバイル、暗号 |
| ネットワーク | 計測、無線・モバイル |
| システム | OS・分散、アーキテクチャ、ストレージ、HPC・並列、組込み・実時間、ディペンダビリティ、データベース |

国際会議のほか、国内の研究会と産業系イベント（Black Hat、DEF CON など）も載せています。学会の一覧は [`data/venues.yaml`](data/venues.yaml) を見てください。

## データ / Data

- `data/venues.yaml` — 学会の一覧
- `data/events/<venue>-<year>.yaml` — 学会・年ごとの日程
- 形は [`schema/event.ts`](schema/event.ts) で定義しています（Zod）
- 締切のタイムゾーンは `AoE`（UTC-12）か IANA 名（例: `Asia/Tokyo`）
- 各ファイルに出典 URL（`sources`）と確認日（`verified_at`）が必須です

### データを追加・修正する

```sh
npm install
npm run validate   # データの検証
npm run typecheck  # 型チェック
npm run preview    # http://localhost:4321 で表示を確認
```

Pull Request では CI が同じ検証をします。

## 自動更新 / Automatic updates

GitHub Actions が週 2 回、各学会の公式ページを確認します（[`watch.yml`](.github/workflows/watch.yml)）。

1. ページを取得し、本文が前回から変わったかをハッシュで比べます（[`scripts/watch.ts`](scripts/watch.ts)）。
2. 変わったページは、Claude（Haiku）が日程を読み取ります（[`scripts/extract.ts`](scripts/extract.ts)）。日付ごとにページ上の文を引用させ、その文が本文に実在するものだけを採用します。
3. 結果は Pull Request になります。**マージする前に、必ず人が出典と差分を確認します。**

Pull Request には、セキュリティの機械チェックと Claude によるレビューが付きます（[`security-review.yml`](.github/workflows/security-review.yml)）。

ページの本文は他者の著作物なので、リポジトリには入れていません（Actions のキャッシュにだけ置きます）。

## 出典 / Sources

日程は各学会の公式サイト（CFP ページなど）から取っています。各イベントの出典は `sources` に書いています。

## ライセンス / License

コード: [MIT](LICENSE)。
