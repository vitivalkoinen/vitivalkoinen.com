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
    ├── lib/
    │   └── strat-board/       # ストラテジーボード共有コードのデコーダ（ADR-003）と SVG 描画
    └── pages/
        ├── index.astro        # トップページ
        ├── blog/index.astro   # /blog（プレースホルダ）
        └── games/index.astro  # /games（プレースホルダ）
```

## 運用ルール

1. **ADR 運用**: ADR の作成・更新は [docs/adr/adr-authoring.md](docs/adr/adr-authoring.md) に従う。
2. **AGPL コードを複写しない**: コミュニティ製ストラテジーボードビューア（AGPL-3.0）のコードをこのリポジトリへ複写しない。共有コードのデコーダは自前実装する（[ADR-003](docs/adr/003-strategy-board-decoder-in-house.md)）。参考にしてよいのは形式仕様・データ配置・種別 ID 対応表などの事実情報だけで、コミュニティ実装のコードは転用・翻訳しない。
3. **攻略中ページの非公開扱い**: 攻略中のストラテジーページはサイト内の一覧に載せず、`noindex` とする（ブラインド攻略のため）。踏破後に記録として公開へ回す。
4. **デプロイは push で自動実行**: ドメイン（vitivalkoinen.com）は取得済みで、`wrangler.jsonc` を作成し、Cloudflare Workers Builds で GitHub リポジトリを接続済み（2026-12-04）。`main` への push で自動デプロイされ、カスタムドメイン vitivalkoinen.com が割り当て済み。
5. **コンテンツは日本語**: ブログ記事などのコンテンツ本文は日本語で書く。
