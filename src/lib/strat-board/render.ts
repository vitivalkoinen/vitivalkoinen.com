// デコード済みストラテジーボード（StratBoard）を SVG 文字列に描画する。Phase 2-b。
//
// このファイルは描画の司令塔: 背景・描画順・種別 → 描画カテゴリ → 描画関数の対応と renderBoardSvg() 本体だけを持つ。
// 種別ごとの描画は render/ 以下のファイルに、複数の種別で共有する定数は render/constants.ts に置く（ADR-004）。
//
// 基本は SVG の図形とテキストラベルで描く。ジョブ・クラス・ロール系だけは、公式ファンキット
// 「FFXIVIcons JobIcons」の画像（public/icons/jobs/、© SQUARE ENIX、無改変）を <image> で参照する。
// 画像の表示サイズは <image> の width/height 属性で指定し、画像ファイル自体は加工しない。
// 座標系はゲームと同じ 512×384・左上原点で、viewBox="0 0 512 384" をそのまま使う。
//
// 実例で確認済みの事実:
//   - 線（種別 12）: パラメータ A/B は終点座標の ×10 値（デコーダは生値のまま返すので、ここで 10 で割る）。
//     パラメータ C は太さ（実例は 6）。角度は始点→終点の向きと一致し、0° = 右、時計回りが正（SVG の rotate と同じ）。
//   - 扇形（種別 10）・円形アリーナ・背景色・頭割り・ターゲットマーカー等のグリフ: 2026-12-05 にゲーム内スクショ
//     （テストベクタ 3・4）で実測して合わせた。根拠は docs/specs/01-strategy-board.md と各定数・draw 関数のコメント。
//   - 範囲系の大きさ（円形・ドーナツ・扇形の半径、General Marker の幅・高さ、範囲系アイコンの大きさ）: 2026-12-05 に
//     範囲系をサイズ 50 で並べた見本（テストベクタ 5）のスクショで実測して合わせ、半径は第 2 弾の見本（テストベクタ 6）で
//     クロスチェックして外縁基準に改めた。
//   - 記号（○×△□・上矢印・回転・強調記号・回転方向）: 2026-12-05 にテストベクタ 6 のスクショで実測して合わせた。
//   - ギミック予兆アイコン（視線・連続頭割り・距離減衰・距離減衰（プレイヤー）・タンクバスター・放射状 / 直線ノックバック・塔・
//     対象・移動円）: 2026-12-05 にテストベクタ 5 のスクショをデコード座標ごとに切り出し、形・色・向きを実物に合わせた。
//   - 全種別の総点検（2026-12-05、テストベクタ 3〜6）: 描画を PNG 化して実物と並べ、頭割り・1〜4 人用範囲・強調記号・
//     回転方向・上矢印・回転の矢じり・図形記号・強化/弱体の人型・ロックオン（青・紫・緑）・範囲のグラデーションを直し、
//     描画順をゲームと同じ「index 0 が最前面」に改めた。結果表は docs/specs/01-strategy-board.md「全種別の総点検」。
//   - 敵（60 / 62 / 64）の絵柄: 2026-12-05 にテストベクタ 4 の見本をデコード座標ごとに切り出し、魔物の頭の輪郭と顔をなぞった
//     （render/enemy.ts の ENEMY_HEADS。根拠は docs/specs/01-strategy-board.md「敵の絵柄」）。
//   - フィールド（4 / 8 / 124 / 125）: 2026-12-05 に市松をテストベクタ 7、灰色をテストベクタ 8 のスクショで実測した（render/field.ts）。
// 未校正（実例がない）: 直線範囲（種別 1）の大きさとパラメータの意味、ドーナツの 360° 未満の弧、扇形の 30°・90° 以外の弧と
//   片方だけの反転、General Marker の A/B と幅・高さの対応・サイズ%・角度、四角形・灰色の背景、アイコン類の
//   「角度 0° = 上向き」、回転記号（103）の flags による左右反転（反転した実物）、記号の色フィールドの効き方、テキストの中央揃え。

import type { StratBoard, StratBoardObject } from './decode.ts';
import { backgroundName, jobIconHref } from './object-types.ts';
import { drawFallback, drawLine, drawText } from './render/basic.ts';
import { BOARD } from './render/constants.ts';
import { drawEnemy } from './render/enemy.ts';
import { drawFieldMarker, fieldMarkerStyles, isFieldMarker } from './render/field-marker.ts';
import { drawField } from './render/field.ts';
import { drawRangeMarker, RANGE_MARKER_LABELS } from './render/gimmicks/index.ts';
import { drawStack } from './render/gimmicks/stack.ts';
import { esc, n, transparencyToOpacity, type DrawContext, type TokenStyle } from './render/helpers.ts';
import { drawJobIcon, drawToken, jobTokenStyles } from './render/job-icon.ts';
import { drawCircleAoe } from './render/ranges/circle.ts';
import { drawDonutAoe } from './render/ranges/donut.ts';
import { drawFanAoe } from './render/ranges/fan.ts';
import { drawGeneralMarker } from './render/ranges/general-marker.ts';
import { drawLineAoe } from './render/ranges/line.ts';
import { drawSymbol } from './render/symbols.ts';
import { drawTargetMarker, TARGET_MARKER_TYPES } from './render/target-markers.ts';

export { transparencyToOpacity };

export const BOARD_WIDTH = BOARD.WIDTH;
export const BOARD_HEIGHT = BOARD.HEIGHT;

// ---------------------------------------------------------------------------
// 種別 → 描画カテゴリ

type Category =
	| 'circle-aoe'
	| 'fan-aoe'
	| 'line-aoe'
	| 'donut-aoe'
	| 'general-marker'
	| 'range-marker'
	| 'stack'
	| 'glyph'
	| 'field'
	| 'line'
	| 'symbol'
	| 'enemy'
	| 'token'
	| 'text'
	| 'fallback';

/** トークンの見た目を持つ種別（ジョブ・クラス・ロール、フィールドマーカー） */
const TOKENS: ReadonlyMap<number, TokenStyle> = new Map([...jobTokenStyles(), ...fieldMarkerStyles()]);

function categoryOf(typeId: number): Category {
	switch (typeId) {
		case 9:
			return 'circle-aoe';
		case 10:
			return 'fan-aoe';
		case 1:
			return 'line-aoe';
		case 17:
			return 'donut-aoe';
		case 11:
			return 'general-marker';
		case 12:
			return 'line';
		case 100:
			return 'text';
		case 60:
		case 62:
		case 64:
			return 'enemy';
		case 4:
		case 8:
		case 124:
		case 125:
			return 'field';
		case 87: case 88: case 89: case 90: case 94: case 103: case 139: case 140:
		case 135: case 136: case 137: case 138:
			return 'symbol';
		case 14:
			return 'stack';
	}
	if (TARGET_MARKER_TYPES.has(typeId)) return 'glyph';
	if (typeId in RANGE_MARKER_LABELS) return 'range-marker';
	if (TOKENS.has(typeId)) return 'token';
	return 'fallback';
}

function drawObject(o: StratBoardObject, category: Category, ctx: DrawContext): string {
	switch (category) {
		case 'circle-aoe':
			return drawCircleAoe(o, ctx);
		case 'fan-aoe':
			return drawFanAoe(o, ctx);
		case 'line-aoe':
			return drawLineAoe(o);
		case 'donut-aoe':
			return drawDonutAoe(o);
		case 'general-marker':
			return drawGeneralMarker(o);
		case 'range-marker':
			return drawRangeMarker(o, ctx);
		case 'stack':
			return drawStack(o);
		case 'glyph':
			return drawTargetMarker(o, ctx);
		case 'field':
			return drawField(o, ctx);
		case 'line':
			return drawLine(o);
		case 'symbol':
			return drawSymbol(o);
		case 'enemy':
			return drawEnemy(o);
		case 'token': {
			// ジョブ・クラス・ロール系でアイコンの対応があれば画像、なければ従来のトークン
			const href = jobIconHref(o.typeId);
			if (href !== undefined) return drawJobIcon(o, href);
			const style = TOKENS.get(o.typeId)!;
			return isFieldMarker(o.typeId) ? drawFieldMarker(o, style) : drawToken(o, style);
		}
		case 'text':
			return drawText(o);
		case 'fallback':
			return drawFallback(o);
	}
}

// ---------------------------------------------------------------------------
// 背景
//
// オブジェクトのフィールド（render/field.ts）とは別物なので、定数は共有しない。

type ArenaShape = 'circle' | 'square' | 'full';

interface ArenaStyle {
	shape: ArenaShape;
	checkered: boolean;
}

/** 背景 ID → アリーナの形（1 = なし、2〜4 = 市松、5〜7 = 灰色）。未知の ID は undefined */
const ARENA_STYLES: Readonly<Record<number, ArenaStyle | null>> = {
	1: null,
	2: { shape: 'full', checkered: true },
	3: { shape: 'circle', checkered: true },
	4: { shape: 'square', checkered: true },
	5: { shape: 'full', checkered: false },
	6: { shape: 'circle', checkered: false },
	7: { shape: 'square', checkered: false },
};

/**
 * 円形アリーナの半径（縁のリングの中心線）。2026-12-05 にゲーム内スクショ（テストベクタ 3）で実測:
 * リングの明るい帯の中心が上下で半径 173.9、左右で 172.8（ボード px）。
 */
const ARENA_RADIUS = 173; // ベクタ 3 実測（2026-12-05。従来の仮置き 176 から変更）

/**
 * 背景の配色。2026-12-05 にゲーム内スクショ（テストベクタ 3 = Checkered Circle、テストベクタ 4 = None）で実測した値を基にする。
 *   - アリーナ外（および背景 None の全面）: 実測 RGB 72〜80 の暗いグレー（細かいノイズ入り）→ #4b4b4b。
 *   - 市松: 範囲の重なりがない升目で暗い升 60〜75・明るい升 80〜120。中心ほど明るく縁ほど暗い照明がかかっている。
 *     実測はほぼ無彩色だが、オーナーの指定に合わせてわずかに暖色へ寄せた。
 *   - 円形アリーナの縁: 明るい帯（実測 204〜229 の銀色、幅 ≈ 3.3 px）の外側下寄りに暗い影（20 前後、幅 ≈ 2.8 px）。
 *     縁には 45° ごとに小さな突起がある。
 * 市松でない「灰色」の背景（5〜7）と四角形・全面の形は実例がなく、配色は市松から類推した（未校正）。
 */
const BG_OUTSIDE = '#4b4b4b'; // ベクタ 3・4 実測（2026-12-05）
const CHECKER_DARK = '#6e6b67'; // ベクタ 3 実測 + オーナー指定の暖色寄せ（2026-12-05）
const CHECKER_LIGHT = '#817d78'; // ベクタ 3 実測 + オーナー指定の暖色寄せ（2026-12-05）
const GREY_ARENA = '#7a7774'; // 市松から類推（未校正。実例なし）

function drawBackground(backgroundId: number, id: (s: string) => string): string {
	const { WIDTH, HEIGHT, CX, CY } = BOARD;
	const defs =
		`<defs>` +
		`<pattern id="${id('checker')}" width="64" height="64" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
		`<rect width="64" height="64" fill="${CHECKER_DARK}"/><rect width="32" height="32" fill="${CHECKER_LIGHT}"/><rect x="32" y="32" width="32" height="32" fill="${CHECKER_LIGHT}"/>` +
		`</pattern>` +
		`<pattern id="${id('grid')}" width="32" height="32" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
		`<path d="M32 0 L0 0 0 32" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1"/>` +
		`</pattern>` +
		// アリーナの照明: 中心を明るく、縁を暗く
		`<radialGradient id="${id('light')}" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${ARENA_RADIUS * 1.05}">` +
		`<stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.06"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/>` +
		`</radialGradient>` +
		// 金属質のリング: 上下で明暗が変わる銀色
		`<linearGradient id="${id('ring')}" gradientUnits="userSpaceOnUse" x1="0" y1="${CY - ARENA_RADIUS}" x2="0" y2="${CY + ARENA_RADIUS}">` +
		`<stop offset="0" stop-color="#e6e6e6"/><stop offset="0.5" stop-color="#b9b4ae"/><stop offset="1" stop-color="#d0d0d2"/>` +
		`</linearGradient>` +
		`</defs>`;
	const base = `<rect width="${WIDTH}" height="${HEIGHT}" fill="${BG_OUTSIDE}"/>`;
	const known = backgroundId in ARENA_STYLES;
	const style = ARENA_STYLES[backgroundId];
	if (!known) {
		// 未知の背景 ID: 矩形 + グリッドの汎用ボード
		return (
			defs +
			base +
			`<rect x="8" y="8" width="${WIDTH - 16}" height="${HEIGHT - 16}" fill="#5a5a5a" stroke="#8a8a8a" stroke-width="2"/>` +
			`<rect x="8" y="8" width="${WIDTH - 16}" height="${HEIGHT - 16}" fill="url(#${id('grid')})"/>`
		);
	}
	if (style === null) return defs + base;
	const fill = style.checkered ? `url(#${id('checker')})` : GREY_ARENA;
	const light = `url(#${id('light')})`;
	const R = ARENA_RADIUS;
	switch (style.shape) {
		case 'circle': {
			// 縁の突起（45° ごと、内向きの小さな三角）
			const ticks = [0, 45, 90, 135, 180, 225, 270, 315]
				.map((a) => `<polygon points="-1.6,${-R - 1} 1.6,${-R - 1} 0,${-R + 5}" transform="translate(${CX} ${CY}) rotate(${a})"/>`)
				.join('');
			return (
				defs +
				base +
				`<circle cx="${CX}" cy="${CY}" r="${R}" fill="${fill}"/>` +
				`<circle cx="${CX}" cy="${CY}" r="${R}" fill="${light}"/>` +
				`<circle cx="${CX}" cy="${CY + 1.2}" r="${R + 2.4}" fill="none" stroke="#151515" stroke-opacity="0.85" stroke-width="2.8"/>` +
				`<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="url(#${id('ring')})" stroke-width="3.3"/>` +
				`<g fill="#2a2a2a" stroke="#9a9a9a" stroke-width="0.4">${ticks}</g>`
			);
		}
		case 'square': {
			const sq = (d: number, attrs: string) =>
				`<rect x="${CX - R - d}" y="${CY - R - d}" width="${2 * (R + d)}" height="${2 * (R + d)}" ${attrs}/>`;
			return (
				defs +
				base +
				sq(0, `fill="${fill}"`) +
				sq(0, `fill="${light}"`) +
				sq(2.4, `fill="none" stroke="#151515" stroke-opacity="0.85" stroke-width="2.8"`) +
				sq(0, `fill="none" stroke="url(#${id('ring')})" stroke-width="3.3"`)
			);
		}
		case 'full':
			return defs + base + `<rect width="${WIDTH}" height="${HEIGHT}" fill="${fill}"/>`;
	}
}

// ---------------------------------------------------------------------------
// 公開 API

export interface RenderOptions {
	/** SVG 内の id（pattern など）の接頭辞。同じページに複数の図を置くときに変える */
	idPrefix?: string;
}

export interface BoardCaption {
	title: string;
	backgroundName: string;
}

/** 図の見出し用: ボードのタイトルと背景名 */
export function boardCaption(board: StratBoard): BoardCaption {
	return { title: board.title, backgroundName: backgroundName(board.backgroundId) };
}

/**
 * デコード済みボードを SVG 文字列にする。
 * 各オブジェクトは <g data-index data-type data-category> 1 個に対応する（未対応の種別もフォールバックで必ず描く）。
 * 描画順はゲームと同じく「デコード順の先頭（index 0）が最前面」: 末尾のオブジェクトから順に描き、先頭を最後に描く。
 * 根拠（2026-12-05、テストベクタ 3・5 のスクショ）: ベクタ 5 では円形範囲（#18）・ドーナツ（#12）の上に、それより前の
 * アイコン（#0〜#11）が範囲の橙に染まらずに見える。ベクタ 3 では同じ大型の敵（64）のうち、より前の扇形（#16）に覆われる
 * #25 だけが橙に染まり（実測 (152, 101, 98)）、後ろの扇形（#29）に覆われる #20 や覆われない #30 は紫のまま（(28, 4, 62) 前後）。
 * 以前は種別のカテゴリで「範囲 → 敵 → トークン → テキスト」の順に固定していた（読みやすさ優先の仮置き）。
 */
export function renderBoardSvg(board: StratBoard, options: RenderOptions = {}): string {
	const prefix = options.idPrefix ?? 'sb';
	const id = (s: string) => `${prefix}-${s}`;
	const caption = boardCaption(board);
	const ariaLabel = caption.title === '' ? caption.backgroundName : `${caption.title}（${caption.backgroundName}）`;

	const items = board.objects.map((o, index) => ({ o, index, category: categoryOf(o.typeId) }));
	items.reverse();

	const body = items
		.map(({ o, index, category }) => {
			const opacity = transparencyToOpacity(o.color.transparency);
			const op = opacity < 1 ? ` opacity="${n(opacity)}"` : '';
			return `<g data-index="${index}" data-type="${o.typeId}" data-category="${category}"${op}>${drawObject(o, category, { uid: id(`o${index}`) })}</g>`;
		})
		.join('');

	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}" role="img" aria-labelledby="${id('title')}" ` +
		`font-family="system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Noto Sans JP', sans-serif" style="display:block;width:100%;height:auto">` +
		`<title id="${id('title')}">${esc(ariaLabel)}</title>` +
		drawBackground(board.backgroundId, id) +
		`<g class="objects">${body}</g>` +
		`</svg>`
	);
}
