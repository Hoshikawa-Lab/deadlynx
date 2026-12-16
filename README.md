# Deadlynx

学会の締切と開催日程を、横長のタイムラインで見られるサイトです（Deadlynx = deadline + lynx）。
*A timeline of academic conference deadlines and dates.*

> ⚠️ 掲載情報は必ず各学会の公式サイトで確認してください。誤りを見つけたら [Issue で報告](../../issues/new?template=report-error.yml)してください。
> *Always confirm dates on the official conference website. Found a mistake? Please open an issue.*

<img width="2545" height="1224" alt="image" src="https://github.com/user-attachments/assets/93e1a44a-819b-4bf8-a88b-12e573025065" />


## 収録している分野 / Fields

| 分野 | 下位分野 |
|---|---|
| セキュリティ | プライバシー、ユーザビリティ、無線・モバイル、暗号 |
| ネットワーク | 計測、無線・モバイル、運用・管理 |
| システム | OS・分散、アーキテクチャ、ストレージ、HPC・並列、組込み・実時間、ディペンダビリティ、データベース |

国際会議のほか、国内の研究会・シンポジウムと産業系イベントも載せています。学会の一覧は [`data/venues.yaml`](data/venues.yaml) をご参照ください。

## 自動更新 / Automatic updates

GitHub Actions が週 2 回、各学会の公式ページを確認します（[`watch.yml`](.github/workflows/watch.yml)）。

## 出典 / Sources

日程は各学会の公式サイト（CFP ページなど）から取っています。各イベントの出典は `sources` に書いています。

## ライセンス / License

[MIT](LICENSE)
