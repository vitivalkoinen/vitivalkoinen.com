---
title: '処理: 円'
code: '[stgy:aQiA+EZlPmPJ5BV3MuH2v7K8f4-qQb7woe3XrALYabLmYBBpTtXSI+qd0Jx1GnbHosNKwkE9k2Id5rHm2W+m8YeN1KsJ3JpjwoS7R8AWHfQXwxakPx2l-3uIxxzeT1D5NMrUTZDejbaf8FyMo2XxsJ8+dYaoAy9tib9k5DZ-7HUnparEkRq-y3DFnP-yPHkFyIGc61hIMN58aQAgRXmUf1xMj2lvqNVACKxNqhbpxtrK06NDnNFAKJAe1xB4xqAZOpgzNTad6rszp+v1jl8kAU8JjqYvMsvF1etCImX-ENT7eVy-ru9f+m8znf5ms2H67QTt1nTijIk0GepGxVkTtbSNYNKA72yJ+rKSEu6vxb8rfRAW9EukiIg4lROO7MRNEeNSQcYsJpkH3kpFXKQnwd]'
---

何番目の何の攻撃の線を取っていたかを覚えておいて、
円範囲であれば以下のように処理する。

西LPTの円範囲処理 ⇒ Cマーカーの外 フィールド外周
東LPTの円範囲処理 ⇒ Aマーカーの外 フィールド外周

対象は線の位置の対角ペア（西LPT・東LPT）。
円の対象者以外は以下のように処理する。

西LPTの円処理以外 ⇒ Dマーカーより西側
東LPTの円処理以外 ⇒ Bマーカーより東側
