# 学会タイムテーブル 計画書（セキュリティ分野 v1）

作成日: 2026-12-15  
仮リポジトリ名: `conf-timetable`

---

## 1. 目的

- セキュリティ系の学会情報（投稿締切・採否通知・開催期間・開催地）を**自動で集め**、
- **Notion Calendar のように見やすいタイムテーブル**として Web で公開する。
- 研究室メンバーが「次にどこへ出せるか」「いつ何があるか」をひと目でわかるようにする。

### 成功の基準（v1）

| 項目 | 基準 |
|---|---|
| 収録対象 | 下記 Tier 1〜2 の学会 約20件が載っている |
| 鮮度 | 毎日自動更新。新しい CFP が出てから 1 週間以内に反映 |
| 正確さ | 締切日時はタイムゾーン込み（AoE など）で正しく表示 |
| 見た目 | 月 / 週 / タイムライン表示、ダークモード、スマホ対応 |
| 連携 | ICS フィードで Google / Notion Calendar に取り込める |

---

## 2. 対象学会（v1 はセキュリティ特化）

**Tier 1（トップ 4）**  
IEEE S&P (Oakland) / USENIX Security / ACM CCS / NDSS

**Tier 2（主要国際会議）**  
EuroS&P / AsiaCCS / ACSAC / RAID / ESORICS / CSF / PETS / CHES / WiSec / DIMVA / SOUPS / CRYPTO / EUROCRYPT / ASIACRYPT

**Tier 3（国内・産業系、v1 後半）**  
SCIS（暗号と情報セキュリティシンポジウム） / CSS（コンピュータセキュリティシンポジウム） / CODE BLUE / Black Hat / DEF CON / 情報処理学会 CSEC 研究会（すべて入れる。扱いは §10 を参照）

> 学会リストは `data/venues.yaml` で管理し、あとから分野（ネットワーク、AI など）を増やせる形にする。

---

## 3. 全体の構成

```
          ┌───────────────── GitHub Actions（毎日 cron）─────────────────┐
          │                                                                │
 情報源 ──▶ collectors/（取得） ──▶ normalize（正規化・検証） ──▶ data/*.json
          │                                   │                            │
          │                         差分があれば PR を自動作成              │
          └────────────────────────────────────────────────────────────────┘
                                              │ マージ
                                              ▼
                         静的サイトをビルド ──▶ GitHub Pages / Cloudflare Pages
                                              ├─ タイムテーブル画面
                                              └─ calendar.ics（購読用）
```

ポイント:

- **サーバーを持たない**。データは JSON としてリポジトリに置き、静的サイトとして配信する（無料・保守が楽）。
- **自動収集の結果は PR として出し、人が確認してからマージ**する。誤った締切が公開されるのを防ぐ。

---

## 4. データ収集

### 4.1 情報源（優先順）

| 優先 | 情報源 | 使い方 | 備考 |
|---|---|---|---|
| 1 | sec-deadlines（GitHub 上の YAML） | 締切データの土台として取り込む | コミュニティが手で更新している。ライセンスを確認して出典を明記 |
| 2 | 各学会の公式サイト / CFP ページ | 開催日・開催地・締切の確認 | 最も正確。ページ構造は学会ごとに違う |
| 3 | DBLP | 学会名・回次・過去の開催情報 | API あり |
| 4 | WikiCFP | 補助的に参照 | 情報が古いことがあるので単独では使わない |

### 4.2 取得の方針

- 公式サイトは**学会ごとに小さな取得スクリプト**（`collectors/<venue>.ts`）を作る。
- 構造が読み取りにくいページは、ページ本文から日付を抜き出す処理を**オプション**で LLM に任せることも検討する（v2）。その場合も必ず PR レビューを通す。
- `robots.txt` を守り、アクセスは 1 サイトあたり 1 日 1 回程度にする。
- 取得に失敗したら前回のデータを残し、Actions のログと Issue で知らせる。

### 4.3 データの形（例）

```yaml
# data/events/ccs-2027.yaml
id: ccs-2027
venue: CCS
name:
  en: ACM Conference on Computer and Communications Security
  ja: ACM コンピュータ・通信セキュリティ会議
year: 2027
tier: 1
tags: [security, systems]
location: { city: "Taipei", country: "TW" }
event: { start: 2027-10-18, end: 2027-10-22 }
deadlines:
  - label: "Cycle A 投稿締切"
    datetime: 2027-01-14T23:59
    timezone: AoE          # Anywhere on Earth = UTC-12
  - label: "Cycle A 採否通知"
    datetime: 2027-04-10
    timezone: AoE
links:
  website: https://example.org/ccs2027
  cfp: https://example.org/ccs2027/cfp
source: [official, sec-deadlines]
verified_at: 2026-12-15
status: confirmed          # confirmed / estimated（前年から推定）
```

- 情報がまだ出ていない回は**前年の日付から推定**し、`status: estimated` として画面上で薄く表示する。
- JSON Schema（または Zod）で形をチェックし、CI で不正データを弾く。

---

## 5. Web 画面（Notion Calendar 風）

### 5.1 画面

| 画面 | 内容 |
|---|---|
| 月表示 | 締切は細い色付きの点、開催期間は横に伸びる帯で表示 |
| 週表示 | 締切の時刻まで見える。AoE を自分のタイムゾーン（JST）に変換して表示 |
| タイムライン（年） | 学会ごとに 1 行。締切 → 通知 → 開催の流れを横棒で並べる（いちばんの目玉） |
| 一覧 | 「締切が近い順」のリスト。残り日数のカウントダウン付き |
| 詳細パネル | 右から出てくるパネル。リンク、過去の採択率、出典など |

### 5.2 デザインの方針

- 余白を広く、線は細く、色は控えめ（Notion Calendar のトーン）。
- 色は**種類で固定**: 投稿締切 = 赤系、通知 = 青系、開催 = 緑系。Tier は濃さで表す。
- ダークモード対応、キーボード操作（`T` で今日、`←/→` で移動、`M/W/Y` で表示切替）。
- フィルタ: Tier、タグ、国内/海外、「締切が過ぎたものを隠す」。
- 選んだ条件は URL に残し、そのまま共有できるようにする。

### 5.3 カレンダー連携

- `calendar.ics`（全件）と `calendar-tier1.ics` などの購読用フィードを出力する。
- Notion Calendar / Google カレンダーで URL を登録すれば自動で更新される。

> 「WebView」はスマホアプリへの埋め込みも視野に入れる場合、レスポンシブ対応を最初から入れておけば同じページをそのまま使える。

---

## 6. 技術の選択（案）

| 役割 | 第一案 | 理由 |
|---|---|---|
| サイト | Astro + React（必要な部分だけ） | 静的出力が得意で表示が速い |
| カレンダー表示 | 自作（CSS Grid）＋ date-fns-tz | 既存ライブラリより見た目を細かく作り込める |
| スタイル | Tailwind CSS | 素早くきれいに揃えられる |
| 収集スクリプト | TypeScript（Node）＋ cheerio | サイトと同じ言語で揃える |
| 検証 | Zod | データの形チェック |
| ICS 生成 | ics（npm） | |
| 自動実行 | GitHub Actions（cron） | 無料・リポジトリと一体 |
| 公開 | GitHub Pages（または Cloudflare Pages） | 無料 |

---

## 7. リポジトリ構成（案）

```
conf-timetable/
├─ data/
│  ├─ venues.yaml          # 対象学会の一覧と設定
│  └─ events/*.yaml        # 学会×年ごとのデータ
├─ collectors/             # 情報源ごとの取得スクリプト
├─ scripts/
│  ├─ collect.ts           # 全 collector を実行して差分を作る
│  ├─ validate.ts          # スキーマチェック
│  └─ build-ics.ts
├─ site/                   # Astro のサイト本体
├─ .github/workflows/
│  ├─ collect.yml          # 毎日: 収集 → PR 作成
│  └─ deploy.yml           # main への push で: 検証 → ビルド → 公開
└─ PLAN.md
```

---

## 8. 進め方（マイルストーン）

| 段階 | 期間の目安 | やること | 完成の目印 |
|---|---|---|---|
| M0 準備 | 1〜2 日 | 研究室 Org に公開リポジトリを作成、データの形を決める、Tier 1 の 4 学会を手入力、README・ライセンス・Issue テンプレート | `data/` に 4 件、検証が通る |
| M1 見た目 | 1 週間 | 月表示・一覧・詳細パネル、ダークモード、**日英切替**、Pages で一般公開 | 公開 URL を共有できる |
| M2 自動収集 | 1 週間 | sec-deadlines 取り込み、Tier 1 の公式サイト collector、毎日の PR 自動作成 | 何もしなくても更新 PR が届く |
| M3 拡充 | 1〜2 週間 | 週表示・年タイムライン、ICS フィード、Tier 2 追加、前年からの推定 | Notion Calendar で購読できる |
| M4 国内・産業系 | 1 週間 | Tier 3 全件（SCIS / CSS / CSEC / CODE BLUE / Black Hat / DEF CON）、「産業系」タグとフィルタ | Tier 3 の締切も一覧で見える |
| v2 以降 | — | 他分野の追加、LLM による CFP 読み取り、採択率データ、Slack 通知 | — |

---

## 9. リスクと対策

| リスク | 対策 |
|---|---|
| 公式サイトの構造が変わって取得が壊れる | 失敗しても前回データを残す。失敗が続いたら Issue を自動作成 |
| 締切の誤り（タイムゾーン違い・延長の見落とし） | PR レビュー必須、出典 URL と確認日を必ず残す、延長は履歴として保持 |
| 外部データのライセンス | 取り込む前にライセンスを確認し、サイトに出典を明記 |
| 推定データを確定と誤解される | `estimated` は薄い表示＋「推定」ラベル |
| サイトへの過剰アクセス | 1 日 1 回、robots.txt 順守、User-Agent に一般的なツール名を設定 |

---

## 10. 決定事項（2026-12-15）

| 項目 | 決定 |
|---|---|
| 公開範囲 | **一般公開（Public）**。リポジトリもサイトも公開する |
| 置き場所 | **研究室の GitHub Organization** に作る |
| Tier 3 の範囲 | §2 に挙げた **SCIS / CSS / CODE BLUE / Black Hat / DEF CON / CSEC 研究会をすべて入れる** |
| 表示言語 | **日本語 / 英語の切替を付ける** |

### 決定に伴う追加事項

- **公開に伴う対応**
  - README とサイトのフッターに、出典（sec-deadlines、各学会公式サイト）とデータのライセンスを書く。
  - 「情報は必ず公式サイトで確認してください」という注意書きを入れる。
  - 外部からの修正提案を受けられるように、Issue テンプレート「締切の誤りを報告」を用意する。
  - Secrets（API キーなど）は Actions の Secrets にだけ置き、リポジトリには入れない。
- **Organization に置くための準備**
  - Org の管理者に、リポジトリ作成と GitHub Pages・Actions の有効化を頼む。
  - Actions が PR を作れるように、`GITHUB_TOKEN` の権限（contents / pull-requests の write）を設定する。
  - 公開 URL は `https://<org>.github.io/conf-timetable/` になる（独自ドメインは後で決めればよい）。
- **Tier 3 の扱い**
  - Black Hat / DEF CON / CODE BLUE は論文の締切ではなく、**発表募集（CFP）の締切と開催期間**を載せる。画面上では「産業系」タグで区別し、フィルタで隠せるようにする。
  - CSEC 研究会は年に何度も開かれるので、回ごとに 1 件として登録する。
- **日英切替**
  - 画面の文言は `site/i18n/ja.json`・`en.json` に分けて書く。
  - 学会データには日英両方の名前を持たせる（`name: { ja, en }`）。英語名しかない学会は英語名をそのまま使う。
  - 日付は言語に合わせて表示する（例: `1月14日(木)` / `Thu, Jan 14`）。タイムゾーンの切替は言語とは別の設定にする。
  - 選んだ言語は URL（`/ja/`、`/en/`）で切り替え、そのまま共有できるようにする。
  - 作業は M1 の時点から入れる（後から付けると手間が増えるため）。
