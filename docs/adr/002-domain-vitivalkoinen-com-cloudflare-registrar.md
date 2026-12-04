---
id: ADR-002
status: Accepted
date: 2026-12-04
---

# ADR-002: ドメインに vitivalkoinen.com を取得し Cloudflare Registrar で登録する

## Context

このサイトは、技術ブログ・ゲームの記録・FF14 ストラテジーボードページを置く個人の公開場所として、長期的に使うことを想定している。

ホスティングプラットフォームが提供するサブドメイン（workers.dev）でも公開は始められるが、オーナーは個人の公開場所として独自ドメインを取得する意向を当初から持っていた。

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

ドメインを取得しない場合の公開先として、計画の初期段階で名前が挙がった案。独自ドメインを取得する方針が先に固まっていたため、この案との比較検討は行っていない。

### vitivalkoinen.dev

ハンドルとは一致するが、更新料が .com より高いため採用しなかった。
