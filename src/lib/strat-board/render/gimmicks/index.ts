// ギミック予兆アイコン（範囲系アイコン: 視線・直線頭割り・距離減衰・連続頭割り・タンクバスター・ノックバック・塔・対象・移動円・
// 1〜4 人用範囲）の振り分け。頭割り（14）は描画カテゴリが別なので stack.ts の drawStack() を render.ts から直接呼ぶ。
//
// テストベクタ 5（すべてサイズ 50・角度 0）のスクショから、デコード座標に対応する領域を切り出して形・色・向きを実測した
// （1 ボード px = 3.2 画像 px。直線頭割り 15 だけはテストベクタ 9 のサイズ 100 の実例を 1/2 にした値）。各グリフは「サイズ 50 のときのボード px」の座標（格納座標 = 原点、角度 0 の向き）で組み、
// gimmick() でサイズ 100% の 2 倍に直してから place() で配置する（角度・サイズ% は他のアイコンと同じくかける）。
// 色はゲーム内の固定色で、オブジェクトの色フィールド（実例はすべて白）は使わない。発光はぼかしの代わりに、太く薄い下地の線で近似する。
// 根拠の詳細は docs/specs/01-strategy-board.md「ギミック予兆アイコンの照合」。

import type { StratBoardObject } from '../../decode.ts';
import { gimmick, label, n, scale, type DrawContext } from '../helpers.ts';
import { glyphGaze } from './gaze.ts';
import { glyphLinearKnockback, glyphRadialKnockback } from './knockback.ts';
import { glyphLineStack } from './line-stack.ts';
import { drawMovingCircle } from './moving-circle.ts';
import { glyphPartyAoe } from './party-aoe.ts';
import { drawProximity, glyphProximityPlayer } from './proximity.ts';
import { glyphStackMultihit } from './stack.ts';
import { glyphTankbuster } from './tankbuster.ts';
import { glyphTargeting } from './targeting.ts';
import { glyphTower } from './tower.ts';

/** 範囲系アイコン（位置と大きさのみ意味を持つもの）の短いラベル。この表にある種別が範囲系アイコンのカテゴリになる */
export const RANGE_MARKER_LABELS: Readonly<Record<number, string>> = {
	13: '視線', 14: '頭割', 15: '直線頭割', 16: '距離減衰', 106: '連続頭割', 107: '距離減衰',
	108: 'TB', 109: 'KB', 110: '直線KB', 111: '塔', 112: '対象', 126: '移動円',
	127: '1', 128: '2', 129: '3', 130: '4',
};

/** 実物どおりのグリフがない種別（現在は該当なし。表に足したのに描画を用意していない種別の保険）の破線の円の半径: サイズ 100% あたりの px */
const MARKER_RADIUS_PER_100 = 20; // 仮置き（出典なし）

/** 実物どおりのグリフで描く種別（範囲の塗りを持たないもの）。塔・1〜4 人用範囲はグラデーションの id を使う */
const GIMMICK_GLYPHS: Readonly<Record<number, (gradId: string) => string>> = {
	13: glyphGaze,
	15: glyphLineStack,
	106: glyphStackMultihit,
	107: glyphProximityPlayer,
	108: glyphTankbuster,
	109: glyphRadialKnockback,
	111: glyphTower,
	112: glyphTargeting,
	127: (g) => glyphPartyAoe(1, g),
	128: (g) => glyphPartyAoe(2, g),
	129: (g) => glyphPartyAoe(3, g),
	130: (g) => glyphPartyAoe(4, g),
};

/**
 * 範囲系アイコン。
 *   - 13 / 15 / 106〜109 / 111 / 112 / 127〜130: 実物どおりのグリフ（GIMMICK_GLYPHS）。直線頭割り（15）はテストベクタ 9 で実測（line-stack.ts）。
 *   - 直線ノックバック（110）: 基本グリフを横にパラメータ A 個 × 縦に B 個並べる（knockback.ts。テストベクタ 10 で実測）。
 *   - 距離減衰（16）: 橙の範囲（半径 = 円形範囲の 1/2）+ 中央の太陽状のアイコン（proximity.ts）。
 *   - 移動円（126）: 縁が桃色に光る範囲（半径 = 円形範囲の 1/4）+ 移動方向の 3 連シェブロン（moving-circle.ts）。
 *   - それ以外（現在は該当なし）: 中心 (x, y)、半径 = MARKER_RADIUS_PER_100 × サイズ% の
 *     破線の円 + 短いラベル（簡易表示のまま）。
 * ゲーム側の色は固定なので、オブジェクトの色（既定は白）ではなく固定色で描く（距離減衰の範囲の塗りだけは範囲系と同じく色を乗算）。
 */
export function drawRangeMarker(o: StratBoardObject, ctx: DrawContext): string {
	const glyph = GIMMICK_GLYPHS[o.typeId];
	if (glyph !== undefined) return gimmick(o, glyph(`${ctx.uid}-g`));
	if (o.typeId === 110) return gimmick(o, glyphLinearKnockback(o.paramA, o.paramB));
	if (o.typeId === 16) return drawProximity(o, ctx);
	if (o.typeId === 126) return drawMovingCircle(o, ctx);
	const r = MARKER_RADIUS_PER_100 * scale(o);
	const text = label(o.x, o.y, RANGE_MARKER_LABELS[o.typeId] ?? '?', Math.max(7, Math.min(12, r * 0.6)), '#ffd7b0');
	return `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="#f08a3c" fill-opacity="0.3" stroke="#f5a65c" stroke-width="1.5" stroke-dasharray="4 2"/>` + text;
}
