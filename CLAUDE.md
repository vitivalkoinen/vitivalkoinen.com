# CLAUDE.md

このファイルは、このリポジトリで作業する Claude Code 向けのガイドです。

## プロジェクト概要

vitivalkoinen.com は個人サイトです。次の内容を公開します。

- 技術ブログ
- ゲームの記録
- FF14 ブラインド攻略固定向けのストラテジーボード対話ページ

サイト全体像は [SPEC.md](SPEC.md) を参照してください。

## 技術スタック

- Astro 7 + TypeScript（`astro/tsconfigs/strict`）、静的出力（`output: 'static'`）
- 公開先: Cloudflare Workers（Static Assets。`wrangler.jsonc` で `dist/` を配信、Worker スクリプトなし）
- Node.js: fnm で導入した LTS。PATH が通っていない環境では `~/.local/bin/fnm exec --using lts-latest -- npm ...` で実行する

採用理由は [ADR-001](docs/adr/001-astro-typescript-cloudflare-workers.md) を参照してください。

## ディレクトリ構成

```
.
├── README.md          # プロジェクト概要・現状・ドキュメントへのリンク
├── SPEC.md            # サイト全体の仕様
├── CLAUDE.md          # このファイル
├── docs/
│   ├── adr/           # Architecture Decision Records
│   │   ├── README.md          # ADR 一覧
│   │   ├── adr-authoring.md   # ADR 執筆ガイドライン
│   │   ├── 000-format.md      # ADR 雛形
│   │   └── NNN-*.md           # 各 ADR
│   └── specs/         # 機能ごとの仕様書
│       ├── template.md        # 仕様書テンプレート
│       └── NN-*.md            # 各仕様書
├── astro.config.mjs   # Astro の設定（site, 静的出力）
├── wrangler.jsonc     # Cloudflare Workers（Static Assets）の設定
├── package.json       # 依存関係と npm scripts（dev / build / preview）
├── tsconfig.json      # TypeScript 設定（strict）
├── public/            # そのまま配信する静的ファイル（favicon など）
└── src/
    ├── content.config.ts      # コンテンツコレクションのスキーマ（strats / stratSummaries / stratSteps。docs/specs/02-strat-pages.md）
    ├── content/strats/        # ストラテジーページ（1 ディレクトリ = 1 ページ: index.yaml・summary.md・1 ステップ 1 ファイル）
    ├── components/
    │   └── strat-board/       # ボードの共通部品 StratBoard.astro とステップ再生 StepPlayer.astro（ADR-005）
    ├── layouts/
    │   └── StratPageLayout.astro  # ストラテジーページの枠（status に応じて noindex）
    ├── lib/
    │   ├── strat-pages.ts     # ストラテジーページのディレクトリ内のファイルを突き合わせて 1 ページにまとめる
    │   └── strat-board/       # ストラテジーボード共有コードのデコーダ（ADR-003）と SVG 描画
    │       ├── render.ts      # 描画の司令塔（背景・描画順・種別 → 描画関数の対応・renderBoardSvg）
    │       └── render/        # 種別ごとの描画（ranges/・gimmicks/ ほか）、共有定数 constants.ts、共通部品 helpers.ts（ADR-004）
    └── pages/
        ├── index.astro        # トップページ
        ├── blog/index.astro   # /blog（プレースホルダ）
        ├── games/index.astro  # /games（プレースホルダ）
        └── games/ff14/
            ├── strat-test.astro       # 検証用テストページ（未リンク・noindex）
            └── strats/[...id].astro   # ストラテジーページ /games/ff14/strats/<ID>/
```

## 運用ルール

1. **ADR 運用**: ADR の作成・更新は [docs/adr/adr-authoring.md](docs/adr/adr-authoring.md) に従う。
2. **AGPL コードを複写しない**: コミュニティ製ストラテジーボードビューア（AGPL-3.0）のコードをこのリポジトリへ複写しない。共有コードのデコーダは自前実装する（[ADR-003](docs/adr/003-strategy-board-decoder-in-house.md)）。参考にしてよいのは形式仕様・データ配置・種別 ID 対応表などの事実情報だけで、コミュニティ実装のコードは転用・翻訳しない。
3. **攻略中ページの非公開扱い**: 攻略中のストラテジーページはサイト内の一覧に載せず、`noindex` とする（ブラインド攻略のため）。踏破後に記録として公開へ回す。ストラテジーページでは `index.yaml` の `status`（既定 `in-progress`）で切り替える。ストラテジーページとブログへのボード埋め込みの形式は [docs/specs/02-strat-pages.md](docs/specs/02-strat-pages.md) に従う（[ADR-005](docs/adr/005-board-explanation-format.md)）。
4. **デプロイは push で自動実行**: ドメイン（vitivalkoinen.com）は取得済みで、`wrangler.jsonc` を作成し、Cloudflare Workers Builds で GitHub リポジトリを接続済み（2026-12-04）。`main` への push で自動デプロイされ、カスタムドメイン vitivalkoinen.com が割り当て済み。
5. **コンテンツは日本語**: ブログ記事などのコンテンツ本文は日本語で書く。
6. **ストラテジーボードの描画コードの置き場所**: 種別の描画は `src/lib/strat-board/render/` の該当ファイルに書く（対応表は [docs/specs/01-strategy-board.md](docs/specs/01-strategy-board.md)「描画コードの構成」）。定数は「変えたら他の種別も一緒に変わるべきか」で判定し、Yes なら `render/constants.ts`、No なら種別のファイルに置く。校正で決まった値には出典を横に書き、不明なら「出典不明」と書く（[ADR-004](docs/adr/004-strat-board-render-module-split.md)）。
