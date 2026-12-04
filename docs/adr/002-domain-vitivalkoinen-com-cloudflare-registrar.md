---
id: ADR-002
status: Accepted
date: 2026-12-04
---

# ADR-002: ドメインに vitivalkoinen.com を取得し Cloudflare Registrar で登録する

## Context

このサイトは、技術ブログ・ゲームの記録・FF14 ストラテジーボードページを置く個人の公開場所として、長期的に使うことを想定している。

ホスティングプラットフォームが提供するサブドメインで公開すると、URL がプラットフォームに紐づくため、将来プラットフォームを変えたときに URL が変わり、過去の記事へのリンクが切れる。長期的に使う公開場所としては、プラットフォームから独立した独自ドメインを使いたい。

また、オーナーは GitHub や X で `vitivalkoinen` というハンドルを使っており、サイトのドメインもこれに一致させたい。

## Decision

- サイトのドメインとして `vitivalkoinen.com` を取得する。
- ドメインの登録には Cloudflare Registrar を使う。

### 本 ADR で決定しないこと

- ドメインの実際の取得手続きの時期。オーナー作業として行う。

## Consequences

- サイトの URL がホスティングプラットフォームから独立し、ハンドルと一致する。
- 公開先（[ADR-001](001-astro-typescript-cloudflare-workers.md) の Cloudflare Workers）と同じ Cloudflare 上でドメインを管理できる。
- ドメインの年間更新費用が継続的に発生する。
- ドメイン取得までは独自ドメインでの公開ができない。デプロイ設定はドメイン取得と Cloudflare 連携の後に行う。

## Alternatives Considered

検討記録のある案のみを記載する。

### 独自ドメインなしで workers.dev のサブドメインから始める

費用はかからないが、URL がプラットフォームに紐づき、長期的な公開場所という目的に合わないため採用しなかった。

### vitivalkoinen.dev

ハンドルとは一致するが、更新料が .com より高いため採用しなかった。
