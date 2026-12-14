# vitivalkoinen.com

vitivalkoinen の個人サイトのリポジトリです。

## 概要

次の内容を公開する個人サイトです。

- **技術ブログ**（`/blog`）
- **ゲームの記録**（`/games`）
- **FF14 ストラテジーボードページ**: ブラインド攻略固定向けに、ストラテジーボードの共有コードを図解化して共有する対話的なページ

技術スタックは Astro + TypeScript、公開先は Cloudflare Workers（Static Assets）です。

## 目的

- 技術的な学びや作業記録を公開する場所を持つ。
- プレイしたゲームの記録を残す。
- FF14 のブラインド攻略固定で、作戦の相談・共有・記録にストラテジーボードの図解を使う。

## 現状

**初期構築中**です。

- [x] リポジトリ作成と初期ドキュメントの整備
- [ ] ドメイン（vitivalkoinen.com）の取得 — オーナーが Cloudflare Registrar で取得予定（未取得）
- [ ] Cloudflare 連携・デプロイ設定 — ドメイン取得後に実施
- [x] Astro のスキャフォールド（トップページと `/blog`・`/games` のプレースホルダ）

## 開発手順

### 前提

- Node.js LTS を [fnm](https://github.com/Schniz/fnm) で導入済みであること（この環境では `~/.local/bin/fnm`）

```sh
fnm install --lts
fnm default lts-latest
```

fnm のシェル連携（`eval "$(fnm env)"`）を設定していない場合は、各コマンドを `fnm exec --using lts-latest -- <コマンド>` の形で実行してください。

### コマンド

| コマンド | 内容 |
| --- | --- |
| `npm install` | 依存関係のインストール |
| `npm run dev` | 開発サーバーの起動（`http://localhost:4321`） |
| `npm run build` | 静的サイトを `dist/` へビルド |
| `npm run preview` | ビルド結果のローカル確認 |

## ディレクトリ構成

```
.
├── README.md          # このファイル
├── SPEC.md            # サイト全体の仕様
├── CLAUDE.md          # Claude Code 向けの作業ガイド・運用ルール
├── docs/
│   ├── adr/           # Architecture Decision Records
│   └── specs/         # 機能ごとの仕様書
├── astro.config.mjs   # Astro の設定（静的出力）
├── wrangler.jsonc     # Cloudflare Workers（Static Assets）の設定
├── public/            # そのまま配信する静的ファイル
└── src/
    └── pages/         # ページ（/, /blog, /games）
```

## ドキュメント

| ドキュメント | 内容 |
| --- | --- |
| [SPEC.md](SPEC.md) | サイト全体の仕様（目的、想定読者、セクション構成、公開方針） |
| [CLAUDE.md](CLAUDE.md) | Claude Code 向けの作業ガイドと運用ルール |
| [docs/adr/](docs/adr/) | 設計上の決定の記録（ADR）。一覧は [docs/adr/README.md](docs/adr/README.md)、書き方は [docs/adr/adr-authoring.md](docs/adr/adr-authoring.md) |
| [docs/specs/](docs/specs/) | 機能ごとの仕様書。テンプレートは [docs/specs/template.md](docs/specs/template.md) |

## 権利表記

`public/icons/jobs/` 配下のジョブアイコン画像は、公式ファンキット「FFXIVIcons JobIcons」由来の素材です。

© SQUARE ENIX

これらの画像は「ファイナルファンタジーXIV 著作物利用条件」に基づき、非営利の範囲で無改変のまま利用しています。本リポジトリの公開は、これらの画像の再利用・再配布を許諾するものではありません。詳細は [`public/icons/jobs/NOTICE.md`](public/icons/jobs/NOTICE.md) を参照してください。
