攻略中のため未リンク・`noindex` のページです。

## 基本情報

- マーカー: A・B・C・D = 北・東・南・西、1 = 北東、2 = 南東、3 = 南西、4 = 北西。
- 模倣体の出現パターンは2種類
  1. 1・2・3・4（斜め）→ A・B・C・D（十字）の順に4体ずつ出現のパターン
  1. A・B・C・D（十字）→ 1・2・3・4（斜め）の順に4体ずつ出現のパターン
- 分身体は A・C → 1・3 → B・D → 2・4 の順に2体ずつ出現し、処理もその順でペアが同時に来る。

## 重要なこと

- 模倣体の位置で出させる攻撃を固定する。A・1・C・3 は円、B・2・D・4 は頭割り。
- 変則ライトPTでギミック処理ができるように構成している。
- 交代後は両チームとも円2・頭割り2のライトPT構成になる。
- 線取り（新方式）: 散開したまま真上の分身体を見る。欲しい攻撃なら線を取ってタゲサ外で待機し、違うなら前に出る。
- 前に出た人同士で入れ替わる。各ライトPT内で前に出るのは0名・2名・4名のみ。2名ならその2名で交代し、4名ならタンクと遠隔、ヒーラーと近接が交代する。
- 線取り例のボードでは、赤マルが円範囲の分身体、青バツが頭割りの分身体を表す。

プレイヤーへの攻撃に関する処理の順番は分身体の出現順（A・C → 1・3 → B・D → 2・4）で決まる。
対象ペアは線の位置の対角ペアで、西LPT組と東LPT組に分かれる。パターンで変わるのは、最初が頭割りか円かだけ。

<table class="order-table">
<thead>
<tr><th scope="col">処理</th><th scope="col"><span>1</span><br><span class="sub"><span>（分身体</span><span>A・C）</span></span></th><th scope="col"><span>2</span><br><span class="sub"><span>（分身体</span><span>1・3）</span></span></th><th scope="col"><span>3</span><br><span class="sub"><span>（分身体</span><span>B・D）</span></span></th><th scope="col"><span>4</span><br><span class="sub"><span>（分身体</span><span>2・4）</span></span></th></tr>
</thead>
<tbody>
<tr><th scope="row"><span>パターン</span><span>1</span></th><td class="stack">頭割り</td><td class="circle">円</td><td class="stack">頭割り</td><td class="circle">円</td></tr>
<tr><th scope="row"><span>パターン</span><span>2</span></th><td class="circle">円</td><td class="stack">頭割り</td><td class="circle">円</td><td class="stack">頭割り</td></tr>
</tbody>
</table>
