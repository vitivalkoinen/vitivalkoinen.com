# SPEC: vitivalkoinen.com

サイト全体の仕様です。機能ごとの詳細は [docs/specs/](docs/specs/) に置きます。

## 目的

- 技術的な学びや作業記録を技術ブログとして公開する。
- プレイしたゲームの記録を残す。
- FF14 のブラインド攻略固定で、ストラテジーボードの共有コードを図解化して共有し、作戦の相談と記録に使う。

## 想定読者

- 技術ブログ: 同じような技術課題に取り組むエンジニア、および将来のオーナー自身
- ゲーム記録: ゲームに関心のある読者、および将来のオーナー自身
- ストラテジーボードページ: オーナーが参加する FF14 ブラインド攻略固定のメンバー（攻略中）、攻略記録に関心のある読者（踏破後）

## セクション構成

| パス | セクション | 内容 |
| --- | --- | --- |
| `/blog` | 技術ブログ | 技術記事 |
| `/games` | ゲーム記録 | プレイしたゲームの記録 |
| `/games/ff14/strats/` | FF14 ストラテジーページ | ストラテジーボード共有コードの図解化と、ステップを追った説明。図の描画は [docs/specs/01-strategy-board.md](docs/specs/01-strategy-board.md)、ページの形式は [docs/specs/02-strat-pages.md](docs/specs/02-strat-pages.md) |

ボードの説明は、専用のストラテジーページ（ステップの並び）と、ブログ記事に埋め込むボード部品の 2 か所で書きます（[ADR-005](docs/adr/005-board-explanation-format.md)）。

## 公開方針

- コンテンツ本文は日本語で書く。
- 攻略中のストラテジーボードページは、ブラインド攻略を妨げないよう次のように扱う。
  - サイト内の一覧・ナビゲーションに載せない。
  - `noindex` を指定し、検索エンジンにインデックスさせない。
  - URL を知っている固定メンバーだけが参照する。
- 踏破後は、そのページを攻略の記録として公開へ回す（一覧への掲載、`noindex` の解除）。

## 技術スタック

- Astro + TypeScript
- 公開先: Cloudflare Workers（Static Assets）
- ドメイン: vitivalkoinen.com（Cloudflare Registrar で取得予定、未取得）

決定の経緯は [docs/adr/](docs/adr/) を参照してください。

## 未決定事項

- 攻略中ページを公開へ回す具体的な手順（ストラテジーページは frontmatter の `status` で切り替える。[docs/specs/02-strat-pages.md](docs/specs/02-strat-pages.md)「攻略中の扱い」。それ以外のページの扱いは未定）
- ストラテジーボード共有コードのデコーダ方式（[docs/specs/01-strategy-board.md](docs/specs/01-strategy-board.md) で検討）
