# Architecture Decision Records

このディレクトリには、vitivalkoinen.com の設計上の決定を ADR として記録します。

- 執筆ガイドライン: [adr-authoring.md](adr-authoring.md)
- 雛形: [000-format.md](000-format.md)

## 一覧

| 番号 | タイトル | ステータス | 日付 |
| --- | --- | --- | --- |
| [ADR-001](001-astro-typescript-cloudflare-workers.md) | 技術スタックに Astro + TypeScript と Cloudflare Workers を採用する | Accepted | 2026-12-04 |
| [ADR-002](002-domain-vitivalkoinen-com-cloudflare-registrar.md) | ドメインに vitivalkoinen.com を取得し Cloudflare Registrar で登録する | Accepted | 2026-12-04 |
| [ADR-003](003-strategy-board-decoder-in-house.md) | ストラテジーボード共有コードのデコーダを自前実装する | Accepted | 2026-12-04 |
| [ADR-004](004-strat-board-render-module-split.md) | ストラテジーボードの描画コードを描画対象ごとに分割し、定数の置き場所を共有の要否で決める | Accepted | 2026-12-05 |
| [ADR-005](005-board-explanation-format.md) | ボードの説明は「共有コードのスナップショット + 説明文」のステップの並びで書き、ブログ用の共通部品と専用のストラテジーページの両方で使う | Accepted | 2026-12-06 |
