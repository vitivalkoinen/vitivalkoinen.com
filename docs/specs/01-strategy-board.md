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

### 共有コードの形式（未検証の前提）

公開された逆解析情報に基づく前提。**2026-12-04 時点でこのリポジトリ内では裏取り・検証できていない**（下記「デコーダ実装の状況」）。

- 符号化パイプライン（デコードはこの逆順）: `[stgy:...]` ラッパー（先頭 1 文字はバージョン / シード側の情報）→ 固定の単一換字（置換暗号）の解除 → シードに基づくインデックス単位の文字シフトの解除 → Base64 の URL-safe variant（`+` → `-`、`/` → `_`）→ 先頭に CRC32 と展開後長が付いたデータ → zlib（DEFLATE）展開
- バイナリ構造: ヘッダ 28 バイト（バージョン、長さ、オブジェクト数、タイトル長など）、タイトル（UTF-8、4 バイト境界にパディング）、オブジェクトごとのブロック群（種別 ID、座標 ※int16 で実値の 10 倍、角度、サイズ、透過色 RGBA、種別固有パラメータ A/B/C、テキストオブジェクトは文字列を内包）、フッタ 8 バイト
- デコーダの出力: ボードのタイトル、背景 ID、オブジェクトの配列（種別 ID、x、y、角度、サイズ、色、パラメータ、テキスト ※あるもののみ）

### デコーダ実装の状況

2026-12-04 の Phase 2 前半の作業では、デコーダは**未完成**。次の理由で形式の裏取りとテストベクタでの検証ができなかったため、デコーダのコードはコミットしていない。

- 作業環境から参考資料（公開リポジトリ Ennea/ffxiv-strategy-board-viewer、chompy/ffxiv_strat_board_viewer、wtw0212/ff14-strategyboard-decode）へのアクセス手段（Web 取得、Web 検索、`gh`、`curl`）がすべて許可されておらず、置換表・シフト規則・ヘッダのオフセットなどの具体値を確認できなかった。
- 同じ環境ではスクリプトの実行（Python、Node）とビルドも許可されておらず、テストベクタからの形式の逆算や検証スクリプトの実行もできなかった。
- 置換表（暗号文字 64 文字 → Base64 文字の対応）は推測で埋められる値ではなく、誤った表ではどの段階も通らないため、推測による実装は行っていない。

検証に使うテストベクタ（公開ガイド Icy Veins 掲載の実在コード）:

- Gaze of the Void: `[stgy:a8MRAOfalq5bip8oqMf0eDRfFEzfwe7cdRaPKzkVSNwyQU59QNqrxyksyCw7HENKyoauzpwEzQPW4QjvIKAokMFOnQKJxHdJ9k+F9fF7NaO2XXXiVaj1zLgQiufq3ZzcJOSV1uP8RWcwNqNuKIo6Tr59Yd6nSF1UiUm3L4wNdL0Kpu8AUI4p2wtjr4FVIQVkFCdkswMaCFEbjsTamkAmZsoOSw5Umh-23WbkzhpC-kMq9SjWKHH2EnC1p+s1re5EFYOwk0BxCpuy0J2IHqcaQ4KfFxriFT2JGd6jjx6d2Ja5LIQEszz8BDl4OB2pnxfk8MfGvarj1Ri0kHjY3niwDFYqbQrrdFT-wCZXj4qjSRv3wLAjSj1YLB7kFLAm7IpjZTr4Z9FhJju-rlH0Vp5J3FU0PF5TO35VRbt-NYNOvX0SrR3nFPiWw2V2KXQWd3KhnOF9MQQuChdcpFAUbf4pFOD9pJbTiwH6JsVi2+0PDsNlzuhZ51yox7Uf-D3XgsSVzH9iDwVGmb+9oYC9Ll-meQmvbFwD1aMJ-9ZBgYsv0pEI2l1mIJ1TGnuK4ES96u-c6TSsV5g1Dq2eXk2U+VKJhCrCAhe95HnftQDJAQr1uuwqlNqDzryZqKDR7]`
- Adds: `[stgy:abNBREDtLdpzt8a0+CzH9yaDjAxUz4EKP1so6aw6PQbK+-6nMchAtme3CbedFLEgS+LcesKnB1u5L3YLS-EanmSAhuIiG2G51QpWUMGFpBOddKsC8VcjSmEy8wxZSWWob3hOe+6hLkY9pOOKaQvanRxlKtYwOOsvVf2VsjFSGvFScvxjF36T7-Pa+1CbgH62NgGWOsHT6NqSWz6OVUx+I92ASIUY2lQLayluS-+B2AXTmUTE3BmL5QNwDMqetcMTlC6CKxGsAKzO-hKsXIEbLjUmQ2wdtjrTSp7eMXXo7wJCBGlE1HrNyv0ls-YtsJzvtxhlihdRFKfB6v5w4r-7yT1f7jKdGomcWJNcmtulLf]`

目視で確認できた事実（実行による検証ではない）:

- 2 件とも `[stgy:` で始まり `]` で終わり、ラッパー直後の先頭文字はどちらも `a`。
- 暗号文側の文字には `+` と `-` の両方が現れる。暗号文は URL-safe Base64 そのものではなく、置換後の独自の 64 文字集合で書かれている、という前提と矛盾しない。

検証の合格条件（次回の作業で満たすべきもの）: 両ベクタとも、難読化解除後の Base64 が正しく復号できること、CRC32 と展開後長が一致すること、zlib 展開が成功すること、ヘッダとオブジェクトが妥当な値（座標がボード範囲内のオーダー、オブジェクト数がヘッダと整合）で読み取れること。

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
- **デコーダは未実装**: 共有コードの解釈と図の描画は行っていない（Phase 2 の範囲。デコーダ方式は [ADR-003](../adr/003-strategy-board-decoder-in-house.md) で自前実装に決定済みだが、実装は上記「デコーダ実装の状況」のとおり未完成）。
