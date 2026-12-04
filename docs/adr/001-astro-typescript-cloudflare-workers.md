---
id: ADR-001
status: Accepted
date: 2026-12-04
---

# ADR-001: 技術スタックに Astro + TypeScript と Cloudflare Workers を採用する

## Context

技術ブログとゲームの記録を公開する場所が欲しい。

あわせて、FF14 のブラインド攻略固定（攻略情報を見ずに挑む固定パーティ）向けに、ゲーム内ストラテジーボードの共有コードを図解化して共有するページを置きたい。このページには、共有コードを貼り付けると図に起こす、図から共有コードをコピーする、複数ステップの動きを再生する、といった対話的な部品が必要になる。

Markdown から静的な HTML を生成するだけのドキュメント生成ツールでは、ブログや記録の公開は満たせても、この対話的な部品の要件を満たせない。そのため、静的なコンテンツ配信を基本にしつつ、必要なページにだけ対話的なコンポーネントを組み込める構成が必要である。

## Decision

- サイトの構築には Astro と TypeScript を使う。
- 公開先には Cloudflare Workers（Static Assets）を使う。

### 本 ADR で決定しないこと

- ストラテジーボード共有コードのデコーダ方式（自前実装にするか、既存ビューアを埋め込むか）。[docs/specs/01-strategy-board.md](../specs/01-strategy-board.md) の仕様検討で決める。
- ドメインの選定と登録先。[ADR-002](002-domain-vitivalkoinen-com-cloudflare-registrar.md) で扱う。

## Consequences

- ブログ記事やゲーム記録は静的コンテンツとして扱い、対話的な部品が必要なページだけにクライアント側のスクリプトを載せられる。
- 対話部品を TypeScript で型付きに実装できる。
- 公開先が Cloudflare に依存する。デプロイ設定はドメイン取得と Cloudflare 連携（オーナー作業）の後に行う。

## Alternatives Considered

2026-12-04 にオーナーと実際に検討した記録のある案のみを記載する。

### MkDocs Material + Cloudflare Pages

当初の案。ブログや記録の静的公開には十分だったが、ストラテジーボードの対話部品が要件に加わったことで、静的ドキュメント生成だけでは要件を満たさないため撤回した。

### Astro + Cloudflare Pages

Astro の採用は維持したまま、公開先を Cloudflare Pages とする案。Cloudflare 公式が新規プロジェクトには Workers を推奨していることを受けて、公開先を Workers に変更した。
