# SPEC: FF14 ストラテジーボードページ

- ステータス: Draft
- 最終更新: 2026-12-04
- 関連 ADR: [ADR-001](../adr/001-astro-typescript-cloudflare-workers.md), [ADR-003](../adr/003-strategy-board-decoder-in-house.md)

## 目的

FF14 のブラインド攻略固定で、ゲーム内ストラテジーボードの共有コードを Web 上で図として表示し、作戦の相談・共有・記録に使う。共有コードは文字列のままでは内容が分からないため、図に起こして一覧・比較できるようにし、図からゲームへ戻すための共有コードも簡単に取り出せるようにする。

## 範囲

### 対象

- ストラテジーボード共有コードの解釈（デコード）と図への描画
- 図から共有コードをコピーする操作
- 複数ステップを順に再生するアニメーション表示
- 攻略中ページの公開範囲の扱い（非掲載 + `noindex`）

### 対象外

- ゲーム内で共有コードを生成・編集する機能の再現（Web 上での図の編集機能は本仕様の範囲外）
- サイト全体のナビゲーションやレイアウト（[SPEC.md](../../SPEC.md) で扱う）

## 要件

### 機能要件

1. **共有コードの図解化**: 共有コードを貼り付けると、その内容を解釈してストラテジーボードの図として描画する。
2. **共有コードのコピー**: 描画された図をクリックすると、その図に対応する共有コードをクリップボードへコピーする。
3. **複数ステップの再生**: 複数の共有コード（ステップ）を順に並べ、ステップ間の動きをアニメーションとして再生できる動きのある説明を提供する。

### 非機能要件

- **ブラインド攻略への配慮**: 攻略中のページはサイト内の一覧・ナビゲーションに載せず、`noindex` を指定する。踏破後に記録として公開へ回す。
- **ライセンス**: コミュニティ製ストラテジーボードビューア（AGPL-3.0）のコードをこのリポジトリへ複写しない。
- **静的配信との両立**: サイト全体は静的に配信し、対話的な部品はこのページにだけ載せる（[ADR-001](../adr/001-astro-typescript-cloudflare-workers.md)）。

## 設計

### デコーダ方式（決定済み）

共有コードのデコーダは TypeScript で自前実装し、クライアントサイドで動かす（[ADR-003](../adr/003-strategy-board-decoder-in-house.md)）。コミュニティ実装のコードは転用・翻訳せず、公開された形式仕様・データ配置・種別 ID 対応表などの事実情報だけを参考にする。新しい依存パッケージは追加せず、zlib 展開は実行環境の標準機能（ブラウザでは `DecompressionStream`、Node では標準 `zlib`）で行う。

### 共有コードの形式（2026-12-04 検証済み）

難読化・コンテナ層は wtw0212/ff14-strategyboard-decode（MIT）のコーデック記述で裏取りした。展開後のバイナリ配置はその資料に記述がなく、下記テストベクタ 2 件を展開した結果から読み取った。実装は `src/lib/strat-board/decode.ts`（各段階の詳細はソースのコメント）。

- 符号化パイプライン（デコードはこの逆順）: バイナリ → zlib 圧縮（ヘッダ `78 9C`）→ 先頭に CRC32（u32 LE）と展開後長（u16 LE）を付ける → URL-safe Base64（パディングなし）→ シード付きインデックスシフト → 固定の単一換字 → `[stgy:a...]`
  - `a` は形式バージョン。本文の先頭 1 文字（換字解除後）の 6 ビット値がシード `s`。残りの `i` 文字目（0 始まり）は `(v - i - s) mod 64` で元の値に戻る。
  - CRC32 は展開後長のフィールドと zlib ストリーム（バイト 4 以降の全体）が対象。展開後のデータは対象外。
- バイナリ構造（整数はリトルエンディアン）:
  - ヘッダ 24 バイト: 0x00 u32 形式バージョン（2）、0x04 u32 全体長 − 16、0x12 u32 全体長 − 28、他は 0
  - オブジェクト列: `tag(u16)` で始まる要素の並び。tag 1 = タイトル（u16 長 + UTF-8、NUL で 4 バイト境界まで埋める）、tag 2 = オブジェクト 1 件（u16 種別 ID）、tag 3 = 直前のテキストオブジェクトの文字列（タイトルと同じ形式）
  - 属性セクション: `tag(u16) / 要素型(u16) / 要素数(u16) / データ`。要素型 0 = 1 バイト、1 = 2 バイト、2 = 4 バイト、3 = i16 × 2。tag 4 = フラグ（u16）、5 = 座標（i16 × 10）、6 = 角度（i16、度）、7 = サイズ（u8、%）、8 = 色（R, G, B, 透明度 0〜100）、10 / 11 / 12 = パラメータ A / B / C（i16）。各セクションの要素数はオブジェクト数と一致する
  - 末尾 8 バイト: tag 3 / 型 1 / 要素数 1 / 背景 ID（3 = Checkered Circle）
- デコーダの出力: ボードのタイトル、背景 ID、オブジェクトの配列（種別 ID、x、y、角度、サイズ、色、パラメータ A/B/C、フラグ、テキスト ※あるもののみ）

### デコーダ実装の状況

2026-12-04 の Phase 2-a でデコーダを実装し、下記テストベクタ 2 件で検証した（難読化解除 → Base64 復号 → CRC32・展開後長一致 → zlib 展開 → ヘッダ・全セクションの要素数の整合 → 座標がボード範囲内）。テストページ（`/games/ff14/strat-test?code=...`）の閲覧モードにデコード結果をデバッグ表示する。図の描画は未実装。

未解明・未確認の点:

- フラグ（tag 4）の各ビットの意味（フィールドマーカーは 9、回転記号の一部は 3、その他は 1）。
- ヘッダの 0x08〜0x11、0x16〜0x17 の 0 埋め領域の意味。タイトルが空のときに tag 1 が省略されるか。
- 1 バイト要素のセクション（サイズ）の要素数が奇数のときの埋め方（2 バイト境界まで埋める想定で実装。実例では未確認）。
- 背景 ID 3 以外、およびオブジェクト種別ごとのパラメータ A/B/C の意味（参考資料の記述のみで、実例による確認は線 = 終点座標 × 10 と太さ程度）。

検証に使うテストベクタ（公開ガイド Icy Veins 掲載の実在コード。2 件ともタイトルは `Replication 1 Spots`）:

- Gaze of the Void: `[stgy:a8MRAOfalq5bip8oqMf0eDRfFEzfwe7cdRaPKzkVSNwyQU59QNqrxyksyCw7HENKyoauzpwEzQPW4QjvIKAokMFOnQKJxHdJ9k+F9fF7NaO2XXXiVaj1zLgQiufq3ZzcJOSV1uP8RWcwNqNuKIo6Tr59Yd6nSF1UiUm3L4wNdL0Kpu8AUI4p2wtjr4FVIQVkFCdkswMaCFEbjsTamkAmZsoOSw5Umh-23WbkzhpC-kMq9SjWKHH2EnC1p+s1re5EFYOwk0BxCpuy0J2IHqcaQ4KfFxriFT2JGd6jjx6d2Ja5LIQEszz8BDl4OB2pnxfk8MfGvarj1Ri0kHjY3niwDFYqbQrrdFT-wCZXj4qjSRv3wLAjSj1YLB7kFLAm7IpjZTr4Z9FhJju-rlH0Vp5J3FU0PF5TO35VRbt-NYNOvX0SrR3nFPiWw2V2KXQWd3KhnOF9MQQuChdcpFAUbf4pFOD9pJbTiwH6JsVi2+0PDsNlzuhZ51yox7Uf-D3XgsSVzH9iDwVGmb+9oYC9Ll-meQmvbFwD1aMJ-9ZBgYsv0pEI2l1mIJ1TGnuK4ES96u-c6TSsV5g1Dq2eXk2U+VKJhCrCAhe95HnftQDJAQr1uuwqlNqDzryZqKDR7]`
- Adds: `[stgy:abNBREDtLdpzt8a0+CzH9yaDjAxUz4EKP1so6aw6PQbK+-6nMchAtme3CbedFLEgS+LcesKnB1u5L3YLS-EanmSAhuIiG2G51QpWUMGFpBOddKsC8VcjSmEy8wxZSWWob3hOe+6hLkY9pOOKaQvanRxlKtYwOOsvVf2VsjFSGvFScvxjF36T7-Pa+1CbgH62NgGWOsHT6NqSWz6OVUx+I92ASIUY2lQLayluS-+B2AXTmUTE3BmL5QNwDMqetcMTlC6CKxGsAKzO-hKsXIEbLjUmQ2wdtjrTSp7eMXXo7wJCBGlE1HrNyv0ls-YtsJzvtxhlihdRFKfB6v5w4r-7yT1f7jKdGomcWJNcmtulLf]`

検証結果（2026-12-04）:

- Gaze of the Void: CRC32 `0x437445e9` 一致、展開後 1054 バイト、オブジェクト 38 件（フィールドマーカー 8、ロール 9、線 8、円記号 4、1 人用範囲 4、テキスト 4、大型の敵 1）、背景 ID 3。
- Adds: CRC32 `0x47796080` 一致、展開後 610 バイト、オブジェクト 22 件（フィールドマーカー 8、ロール 8、回転記号 4、線 1、大型の敵 1）、背景 ID 3。

## 未決定事項

- **ページのパス**: ストラテジーボードページを置くパスは未定（[SPEC.md](../../SPEC.md) の未決定事項と共通）。
- **ステップの定義方法**: 複数ステップをどの形式で記述・管理するか（記事内に共有コードを列挙するか、別データとして持つかなど）。
- **攻略中 → 公開の切り替え方法**: 非掲載 + `noindex` の状態から公開へ回す具体的な手順。

## 受け入れ条件

- [ ] 共有コードを貼り付けると、対応するストラテジーボードの図が表示される。
- [ ] 表示された図をクリックすると、その図に対応する共有コードがクリップボードへコピーされる。
- [ ] 複数ステップを指定したページで、ステップを順にアニメーションとして再生できる。
- [ ] 攻略中のページがサイト内の一覧に表示されず、`noindex` が出力されている。
- [ ] リポジトリ内に AGPL-3.0 のビューアから複写したコードが含まれていない。

## 実装メモ: Phase 1 検証用テストページ

本仕様の決定事項ではなく、Phase 1 の検証（固定メンバーが外部 URL を開けるか、クリックコピーで共有コードをゲーム内に持ち込めるか）のための仮ページの記録。

- **パス**: `/games/ff14/strat-test`（`src/pages/games/ff14/strat-test.astro`）。`noindex, nofollow` を指定し、サイト内からはリンクしない。正式なページのパス（未決定事項）とは別扱い。
- **`?code=` の仕様**: クエリパラメータ `code` に共有コードを URL エンコードして渡す（例: `?code=%5Bstgy%3A...%5D`）。ページ側で URL デコードして取得する。`code` がない（または空の）場合は作成モードになり、貼り付けたコードから `?code=` 付きの共有 URL を生成し、その URL をコピーできる。
- **クリックコピーの挙動**: 閲覧モードではアリーナ風グリッド背景のカードに共有コードを文字列のまま表示する。カードのクリック（キーボードでは Enter / Space）で `navigator.clipboard.writeText` によりコード全体をコピーし、「コピーしました」を数秒表示する。Clipboard API が使えない・失敗した場合は、コード全体を readonly の textarea に表示して手動コピーを案内する。`[stgy:` で始まり `]` で終わらないコードには警告を出すが、コピーは可能。
- **デコード結果のデバッグ表示（Phase 2-a）**: 閲覧モードではカードの下にデコード結果（タイトル、背景 ID、オブジェクト数、オブジェクト一覧の表）を表示する。デコードに失敗した場合は失敗した段階とエラー内容を表示する。デコードの成否にかかわらずクリックコピーはそのまま使える。図の描画は未実装。
