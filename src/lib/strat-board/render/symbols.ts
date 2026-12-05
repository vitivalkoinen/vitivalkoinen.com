// 記号（○ × △ □・上矢印・回転、強調記号、回転方向）。描画カテゴリ 'symbol' の種別
// （87〜90・94・103・135〜140）。

import type { StratBoardObject } from '../decode.ts';
import { deg2rad, gimmick, n, place, polar, rgb } from './helpers.ts';

/** このファイルの drawSymbol() で描く種別（描画カテゴリ 'symbol'。render.ts の種別 → カテゴリの表に入る） */
export const SYMBOL_TYPES: readonly number[] = [87, 88, 89, 90, 94, 103, 135, 136, 137, 138, 139, 140];

/**
 * 記号の部品: [path の d, 線の太さ（0 = 塗りつぶしの図形）, 本体の色（省略時は記号の本体色）]。
 * 座標はサイズ 100%・(0, 0) 中心のローカル座標（place() で配置する）。
 */
type SymbolPart = readonly [d: string, width: number, color?: string];
/** 本体の下に敷く層: [色, 線の太さに足す幅（両側の合計）, 不透明度] */
type SymbolUnderlay = readonly [paint: string, extra: number, opacity: number];

/** 白い記号（87〜90・94・103）の縁取り: 実測 ≈ (101, 89, 49) の細い金茶色の線（片側 ≈ 0.4 px @ サイズ 50） */
const SYMBOL_EDGE: SymbolUnderlay = ['#6e5a2a', 1.6, 0.9]; // ベクタ 6 実測（2026-12-05）

/** 強調記号（135〜138）: 本体色・明るい縁・発光（テストベクタ 6 のスクショから採色、2026-12-05） */
const HIGHLIGHT_SYMBOL_COLORS: Readonly<Record<number, readonly [core: string, edge: string, glow: string]>> = {
	135: ['#9c2622', '#f5bed2', '#ff9ac0'], // 赤
	136: ['#164e8c', '#b9f4ff', '#4fd8ff'], // 青
	137: ['#7a1a92', '#f6b6ff', '#e070ff'], // 紫
	138: ['#0b6e62', '#ccfff2', '#5fe0b0'], // 緑
};

/**
 * 部品を「下地の層（縁取り・発光）→ 本体」の順に重ねて描く。下地の層は各部品を太さ + extra で描き
 * （塗りの部品は extra の線で縁取る）、部品どうしの境目に縁が出ないよう、全部品の下地を先に描く。
 */
function layeredSymbol(parts: readonly SymbolPart[], body: string, underlays: readonly SymbolUnderlay[]): string {
	const layer = (paint: string | undefined, extra: number) =>
		parts
			.map(([d, w, own]) => {
				const p = paint ?? own ?? body;
				if (w > 0) return `<path d="${d}" fill="none" stroke="${p}" stroke-width="${n(w + extra)}"/>`;
				return extra > 0 ? `<path d="${d}" fill="${p}" stroke="${p}" stroke-width="${n(extra)}"/>` : `<path d="${d}" fill="${p}"/>`;
			})
			.join('');
	const under = underlays
		.map(([paint, extra, opacity]) => `<g${opacity < 1 ? ` opacity="${n(opacity)}"` : ''}>${layer(paint, extra)}</g>`)
		.join('');
	return `<g stroke-linecap="butt" stroke-linejoin="miter">${under}${layer(undefined, 0)}</g>`;
}

/** 円（中心 (0, 0)・半径 r）の path */
function ringPath(r: number): string {
	return `M${n(r)} 0 A${n(r)} ${n(r)} 0 1 1 ${n(-r)} 0 A${n(r)} ${n(r)} 0 1 1 ${n(r)} 0 Z`;
}

/** ネオン調の塗りの図形: 発光（太く薄い縁）→ 本体の塗り + 明るい縁の線 */
function neonFill(shapes: string, fill: string, edge: string, glow: string, edgeWidth = 0.7, glowWidth = 3): string {
	return (
		`<g stroke-linejoin="round">` +
		`<g fill="${glow}" stroke="${glow}" stroke-width="${n(glowWidth)}" opacity="0.35">${shapes}</g>` +
		`<g fill="${fill}" stroke="${edge}" stroke-width="${edgeWidth}">${shapes}</g>` +
		`</g>`
	);
}

/**
 * 記号（○ × △ □・上矢印・回転、強調記号、回転方向）。テストベクタ 6（すべてサイズ 50・角度 0）のスクショで実測して、
 * サイズ 100% のローカル座標（実測値の 2 倍）で組み、place() で格納座標を中心に角度・サイズ% をかける。
 *   - ○ × △ □・上矢印・回転（87〜90 / 94 / 103）: 白い太線 + 細い金茶色の縁。本体はオブジェクトの色（実例は白）。
 *     外形（縁込み、サイズ 50）: ○ 直径 22.5、× 19.7、△ 幅 22.8 × 高さ 20（頂点が上、外接矩形の中心 = 格納座標）、
 *     □ 20.3、上矢印 16.9 × 20.9（矢じり + 軸 + 軸の下の短い棒）、回転 21.6 × 20.9。
 *   - 回転（103）: 円弧の切れ目が左（8〜9 時）にあり、10 時の位置の矢じりが下を向く**反時計回り（↺）**。flags の 2 ビット目が
 *     立っていれば左右反転（時計回り）とみなす（テストベクタ 2 に flags 1 と 3 が 2 件ずつ。反転した実物は未確認）。
 *   - 強調記号（135〜138）: 固定色のネオン調の小さなアイコン。内側の模様まで実測した形で描く（glyphHighlight）。
 *     オブジェクトの色は使わない。
 *   - 回転方向（139 / 140）: 細い線の横長の楕円（回転の軌道）の手前下側に 3 連シェブロン（glyphRotateDirection）。
 *     139 = 橙で左向き（<<<）、140 = 青で右向き（>>>）。オブジェクトの色は使わない。
 */
export function drawSymbol(o: StratBoardObject): string {
	const c = rgb(o.color);
	const t = o.typeId;
	const hl = HIGHLIGHT_SYMBOL_COLORS[t];
	if (hl !== undefined) return gimmick(o, glyphHighlight(t, hl));
	switch (t) {
		case 87:
			return place(o, layeredSymbol([[ringPath(19.2), 4.4]], c, [SYMBOL_EDGE]));
		case 88:
			return place(o, layeredSymbol([[`M-18 -18 L18 18 M18 -18 L-18 18`, 4]], c, [SYMBOL_EDGE]));
		case 89:
			return place(o, layeredSymbol([[`M0 -15.8 L19.4 17.6 L-19.4 17.6 Z`, 3.6]], c, [SYMBOL_EDGE]));
		case 90:
			return place(o, layeredSymbol([[`M-18.2 -18.2 H18.2 V18.2 H-18.2 Z`, 3.6]], c, [SYMBOL_EDGE]));
		case 94:
			// 上向き矢印（0° = 上）: 塗りの矢じり（翼の端は軸に向かって斜めに切れる）+ 軸 + 軸の下に離れた短い棒。
			// 実測（サイズ 50、2026-12-05 再測）: 矢じりの先 y −10.2、翼の外端 (±8.3, 0.3)、翼の切り口の内側 (±6.6, 1.9)、
			// 翼の内縁が軸と出会う点 (±1.9, −3.0)。軸の白は ±1.6（縁込み ±1.9）、下端 7.35、下の棒 9.1〜10.3。
			// 変更前（太さ 3.2 の線の山形、翼の端 (±6.6, −1.1)）は矢じりが小さく、翼が 1〜3 px 短かった。
			return place(o, layeredSymbol([
				[`M0 -20.4 L16.6 0.6 L13.2 3.8 L3.8 -6 L-3.8 -6 L-13.2 3.8 L-16.6 0.6 Z`, 0],
				[`M0 -7 V14.8`, 7],
				[`M0 18.2 V20.6`, 7],
			], c, [SYMBOL_EDGE]));
		case 103: {
			// 反時計回り: 155°（左下）から上を回って 204°（左）まで反時計回りの弧（311°）、終点に進行方向（下）の矢じり。
			// 実測（サイズ 50、2026-12-05 再測）: 輪の外縁 ≈ 10.0・太さ ≈ 2.8、矢じりの底辺の両端 (−10.9, −4.7) と (−4.5, −2.1)、
			// 先端 (−9.1, 0.8)。変更前（弧の終点 210°・先端 (−9.7, −1.0)）は矢じりが約 1.5 上にずれ、短かった。
			const r = 17.2;
			const end = 204;
			const [sx, sy] = polar(r, 155);
			const [ex, ey] = polar(r, end);
			const a = deg2rad(end);
			const tan = [Math.sin(a), -Math.cos(a)]; // 反時計回りの接線
			const nrm = [Math.cos(a), Math.sin(a)];
			const head = `M${n(ex + tan[0] * 8.8)} ${n(ey + tan[1] * 8.8)} L${n(ex + nrm[0] * 6.9)} ${n(ey + nrm[1] * 6.9)} L${n(ex - nrm[0] * 6.9)} ${n(ey - nrm[1] * 6.9)} Z`;
			const body = layeredSymbol([
				[`M${n(sx)} ${n(sy)} A${n(r)} ${n(r)} 0 1 0 ${n(ex)} ${n(ey)}`, 5.6],
				[head, 0],
			], c, [SYMBOL_EDGE]);
			return place(o, (o.flags & 2) !== 0 ? `<g transform="scale(-1 1)">${body}</g>` : body);
		}
		default:
			return gimmick(o, glyphRotateDirection(t === 139));
	}
}

/**
 * 強調記号（135〜138）。テストベクタ 6 の #2〜#5（サイズ 50）を、本体・縁・発光の色で分けた画素の地図から実測（2026-12-05）。
 * 座標はサイズ 50 のボード px（gimmick() で配置）。
 *   - 135（赤）: 2 つの鉤形を 180° 回して組んだ渦巻き。各鉤形は外周の帯（中心線の半径 ≈ 5.5、太さ ≈ 2.2）を右下 (6.0, 3.0) から
 *     上を回って左上へ進み、内側へ折れて x = −3.55 を下へ y 0.7 まで降りる。中央の灰色の穴は S 字になる。
 *   - 136（青）: 中央のひし形（対角の半分 3.0）と、対角線方向の 4 枚の長方形（中心から 3.0〜7.75、幅 3.6）。各タイルを明るい縁で囲む。
 *   - 137（紫）: 外形 ±5.9 の正方形の中を、段差のある溝（明るい紫）で左上の「Γ」と右下の「⌐」の 2 つの濃い紫の領域に分ける。
 *     左上の領域 = 上の帯（y −5.85〜−2.7）+ 左の柱（x −5.9〜−2.25、y 1.35 まで）、右下は 180° 回した形。
 *   - 138（緑）: 下向きの三角（左上 (−8.6, −6.6)、右上 (9.0, −7.1)、下 (0.1, 7.2)。上辺は x 2.5 で段差）の中に、ひびのような線
 *     （左辺から上辺へ折れる線、中央の V 字、右辺へ抜ける線）。
 * 変更前は 135 = 横棒で区切った 2 つの半円、136 = 太い ×、137 = 四角 + 段差の線、138 = 三角 + 稲妻の線で、内側の模様が実物と違っていた。
 */
function glyphHighlight(t: number, [core, edge, glow]: readonly [string, string, string]): string {
	switch (t) {
		case 135: {
			const hook = 'M6 3 Q6.1 0.5 5.4 -1 A5.5 5.5 0 0 0 -2.75 -4.76 Q-3.55 -3.6 -3.55 -2 L-3.55 0.7';
			const both = `<path d="${hook}"/><path d="${hook}" transform="rotate(180)"/>`;
			return (
				`<g fill="none" stroke-linecap="butt" stroke-linejoin="round">` +
				`<g stroke="${glow}" stroke-opacity="0.35" stroke-width="5.2">${both}</g>` +
				`<g stroke="${edge}" stroke-width="3.4">${both}</g>` +
				`<g stroke="${core}" stroke-width="2.2">${both}</g>` +
				`</g>`
			);
		}
		case 136: {
			const arm = '<polygon points="3,-1.8 7.75,-1.8 7.75,1.8 3,1.8"';
			const tiles = [45, 135, 225, 315].map((a) => `${arm} transform="rotate(${a})"/>`).join('') + '<polygon points="0,-3 3,0 0,3 -3,0"/>';
			return neonFill(tiles, core, edge, glow, 0.8);
		}
		case 137: {
			const tl = '-5.9,-5.85 5.9,-5.85 5.9,-2.7 -2.25,-2.7 -2.25,1.35 -5.9,1.35';
			return (
				neonFill('<rect x="-5.9" y="-5.85" width="11.8" height="11.7"/>', '#aa3cbe', edge, glow) +
				`<g fill="${core}" stroke="${edge}" stroke-width="0.7" stroke-linejoin="miter">` +
				`<polygon points="${tl}"/><polygon points="${tl}" transform="rotate(180)"/>` +
				`</g>`
			);
		}
		default:
			return (
				neonFill('<polygon points="-8.6,-6.6 2.5,-6.6 2.5,-7.1 9,-7.1 0.1,7.2"/>', core, edge, glow) +
				`<path d="M-6.1 -2 L-3.4 -3 L2.5 -3 V-6.8 M-2.1 -3 L0 0.3 L2.1 -3 M0 0.3 L1.8 1.5 L3.4 1.9" fill="none" stroke="${edge}" stroke-width="0.7" stroke-linejoin="round"/>`
			);
	}
}

/**
 * 回転方向（139 = 橙・左向き <<<、140 = 青・右向き >>>）: 細い線の横長の楕円（回転の軌道）と、その手前下側の 3 連シェブロン。
 * テストベクタ 6 の #1 / #0（サイズ 50）で実測（2026-12-05）。139: 楕円の中心 (0.2, −0.15)・半径 9.5 × 3.95・線の太さ ≈ 0.45。
 * シェブロンは y 0.3〜6.8（中央 3.55）、左向きの先端の外縁 x −5.4 / −0.8 / 3.75、幅 3.6、腕の水平方向の太さ ≈ 2.0。
 * 140 は 139 を x = 0.45 で左右反転した位置（楕円の中心 x 0.9、右向きの先端 x 6.3 / 1.7 / −2.85。実測 6.6 / 1.8 / −2.7）。
 * 変更前は楕円が縦に大きく（半径 9.5 × 4.5 + 太い線）、シェブロンが y −0.6〜5.4 と約 1 上で、細い線の折れ線だった。
 */
function glyphRotateDirection(left: boolean): string {
	const [ring, chev, edge, glow] = left ? ['#f19729', '#fb9614', '#a03c14', '#ff7a1a'] : ['#7fd0f8', '#89e1ff', '#1d4f9a', '#2a8cff'];
	const chevrons = [-5.4, -0.8, 3.75]
		.map((x) => `<polygon points="${n(x + 1.6)},0.3 ${n(x + 3.6)},0.3 ${n(x + 2)},3.55 ${n(x + 3.6)},6.8 ${n(x + 1.6)},6.8 ${n(x)},3.55"/>`)
		.join('');
	const body =
		`<ellipse cx="0.2" cy="-0.15" rx="9.5" ry="3.95" fill="none" stroke="${glow}" stroke-opacity="0.35" stroke-width="1.4"/>` +
		`<ellipse cx="0.2" cy="-0.15" rx="9.5" ry="3.95" fill="none" stroke="${ring}" stroke-width="0.45"/>` +
		neonFill(chevrons, chev, edge, glow, 0.5, 1.2);
	return left ? body : `<g transform="translate(0.9 0) scale(-1 1)">${body}</g>`;
}
