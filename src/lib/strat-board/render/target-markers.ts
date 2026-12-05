// ターゲットマーカー（攻撃 1〜8・足止め 1〜3・禁止 1〜2・図形記号 □ ○ ＋ △）、強化 / 弱体、ロックオン（機構アイコン）。
//
// legend.jpg = テストベクタ 4 の公式アイコン見本を簡略化した SVG。各グリフはサイズ 100%・(0, 0) 中心のローカル座標
// （単位 = ボード px）で組み、place() で配置する。寸法は見本のスクショ（ボード 1 px = 画面 1.798 px）から測った。
// 色はゲーム内の固定色。オブジェクトの色フィールド（実例はすべて白）は使わない。

import type { StratBoardObject } from '../decode.ts';
import { deg2rad, esc, n, place, type DrawContext } from './helpers.ts';

/** 攻撃 1〜8（金の六角形 + 番号）の種別 ID → 番号 */
const ATTACK_NUMBERS: Readonly<Record<number, number>> = { 65: 1, 66: 2, 67: 3, 68: 4, 69: 5, 115: 6, 116: 7, 117: 8 };

/** このファイルのグリフで描く種別（描画カテゴリ 'glyph'） */
export const TARGET_MARKER_TYPES: ReadonlySet<number> = new Set([
	...Object.keys(ATTACK_NUMBERS).map(Number),
	70, 71, 72, 73, 74, 75, 76, 77, 78, 113, 114, 131, 132, 133, 134,
]);

/** 発光風の線: 太く薄い下地（glow）の上に本体の線を重ねる */
function neon(shape: string, color: string, glow: string, width: number, glowWidth = width * 3): string {
	return (
		`<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
		`<g stroke="${glow}" stroke-opacity="0.45" stroke-width="${n(glowWidth)}">${shape}</g>` +
		`<g stroke="${color}" stroke-width="${n(width)}">${shape}</g>` +
		`</g>`
	);
}

/** グリフ用の小さな番号 */
function glyphNumber(x: number, y: number, text: string, size: number, fill: string, edge: string): string {
	return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" fill="${fill}" text-anchor="middle" dominant-baseline="central" stroke="${edge}" stroke-width="${n(size * 0.16)}" paint-order="stroke">${esc(text)}</text>`;
}

/** 攻撃 1〜8: 金の六角形（左右が頂点）+ 番号 + 左下の小さな札。見本（テストベクタ 4）で幅 24・高さ 25 px（サイズ 100%） */
function glyphAttack(num: number): string {
	const cx = 1;
	const cy = -2;
	const r = 10.5;
	const hex = [0, 60, 120, 180, 240, 300].map((a) => `${n(cx + r * Math.cos(deg2rad(a)))},${n(cy + r * Math.sin(deg2rad(a)))}`).join(' ');
	return (
		`<polygon points="${hex}" fill="#000" fill-opacity="0.25"/>` +
		`<path d="M-4.2 7.1 L-6.6 9.4" stroke="#ffe2a0" stroke-width="2.5"/>` +
		`<rect x="-9.6" y="6.4" width="6" height="6" rx="1.6" fill="#fdebc0" stroke="#ff9a1a" stroke-opacity="0.6" stroke-width="1"/>` +
		neon(`<polygon points="${hex}"/>`, '#ffe2a0', '#ff8c1a', 1.6) +
		glyphNumber(cx, cy, String(num), 10, '#fff6e0', '#b0700f')
	);
}

/** 足止め 1〜3: 紫の鎖（細長い輪 2 つ + つなぎ）+ 右上の番号。見本（テストベクタ 4）で幅 21・高さ 29 px */
function glyphBind(num: number): string {
	const link = (cx: number, cy: number, len: number, w: number, angle: number) =>
		`<rect x="${n(cx - len / 2)}" y="${n(cy - w / 2)}" width="${n(len)}" height="${n(w)}" rx="${n(w / 2)}" transform="rotate(${angle} ${n(cx)} ${n(cy)})"/>`;
	const shape = link(-3.5, -7.5, 14, 6.5, 55) + link(1, 8.5, 16, 6.5, 25) + link(0, 0.5, 9, 4, -35);
	return neon(shape, '#f0d4ff', '#a44fe0', 1.4) + glyphNumber(8, -9, String(num), 9, '#f8ecff', '#6a2a9a');
}

/** 禁止 1〜2: 桃色の禁止マーク（円 + 斜線）+ 左上の番号。見本（テストベクタ 4）で円の半径 8.5 px */
function glyphIgnore(num: number): string {
	const shape = `<circle cx="0.7" cy="3.2" r="8.5"/><path d="M-5.3 9.2 L6.7 -2.8"/>`;
	return neon(shape, '#ff9aac', '#ff2a50', 1.9) + glyphNumber(-7.5, -7, String(num), 9, '#ffe0e5', '#9a1a30');
}

/**
 * 図形記号 □ ○ ＋ △（種別 75〜78）: 水色のネオン管風の多重線。テストベクタ 4（サイズ 100）を 1 ボード px あたり 21.6 画面 px に
 * 拡大して線の中心を読み取った（2026-12-05 再測）:
 *   - □: 角丸の正方形 3 重。半辺 10.6（角の丸み 3）/ 7.0 / 3.9。
 *   - ○: 円 3 重。半径 11.0 / 8.5 / 5.4。外側と中間の輪は真上と真下が小さく途切れる。
 *   - ＋: 外枠の十字（縦の腕の半幅 3.4・横の腕の半幅 4.3・先端 ±11.8）+ 内枠の十字（1.4 / 1.9・先端 ±9.0）+ 中央の十字線（±8.6）。
 *   - △: 頂点が上の正三角形 3 重（外接矩形の中心付近 = 格納座標）。外: 頂点 y −10.9・底辺 y 11.2、中: −8.7 / 7.9、内: −1.5 / 4.3。
 *     外側の三角は底辺の中央が小さく途切れる。
 * 変更前（□ 9.5 / 7 / 3.8、○ 9.5 / 7 / 3.8、＋ 先端 10 の 1 重 + 十字線、△ 高さ 17.25）は外側の線が 1〜2 px 小さく、
 * ＋ の内枠と △ の大きさが実物と違っていた。
 */
function glyphShape(typeId: number): string {
	let shape: string;
	switch (typeId) {
		case 75:
			shape = `<rect x="-10.6" y="-10.6" width="21.2" height="21.2" rx="3"/><rect x="-7" y="-7" width="14" height="14" rx="1.5"/><rect x="-3.9" y="-3.9" width="7.8" height="7.8" rx="0.8"/>`;
			break;
		case 76:
			// 上下の切れ目（幅 ≈ 1.2）: 右端（0°）から時計回りに、真下と真上の手前で線を切る
			shape = [11, 8.5]
				.map((r) => {
					const q = (Math.PI * r) / 2;
					return `<circle r="${r}" stroke-dasharray="${n(2 * q - 1.2)} 1.2" stroke-dashoffset="${n(q - 0.6)}"/>`;
				})
				.join('') + `<circle r="5.4"/>`;
			break;
		case 77: {
			const plus = (a: number, b: number, e: number) =>
				[[-a, -e], [a, -e], [a, -b], [e, -b], [e, b], [a, b], [a, e], [-a, e], [-a, b], [-e, b], [-e, -b], [-a, -b]].map((p) => p.join(',')).join(' ');
			shape = `<polygon points="${plus(3.4, 4.3, 11.8)}"/><polygon points="${plus(1.4, 1.9, 9)}"/><path d="M0 -8.6 L0 8.6 M-8.6 0 L8.6 0"/>`;
			break;
		}
		default: {
			// 頂点 y と底辺 y から正三角形の頂点を求める（高さ h、半幅 h / √3）
			const tri = (top: number, base: number) => {
				const hw = (base - top) / Math.sqrt(3);
				return `0,${n(top)} ${n(hw)},${n(base)} ${n(-hw)},${n(base)}`;
			};
			// 外側は底辺の中央（頂点 → 右下 → 底辺の順に辺 1 本 + 半辺の位置）に幅 1.2 の切れ目
			const hw = (11.2 + 10.9) / Math.sqrt(3);
			const side = 2 * hw;
			shape =
				`<polygon points="${tri(-10.9, 11.2)}" stroke-dasharray="${n(3 * side - 1.2)} 1.2" stroke-dashoffset="${n(2 * side - hw - 0.6)}"/>` +
				`<polygon points="${tri(-8.7, 7.9)}"/><polygon points="${tri(-1.5, 4.3)}"/>`;
		}
	}
	return neon(shape, '#d4f7ff', '#2aa8ff', 1.1, 3.8);
}

/**
 * 強化（113）/ 弱体（114）: 青 / 赤の角を落とした四角 + 人型。見本（テストベクタ 4）で約 21 px 四方。
 * 人型は白ではなく暗い影絵（強化 = 濃紺、弱体 = 暗い赤）に明るい縁取り（2026-12-05 再確認。強化は両腕を上げて力こぶを作る姿、
 * 弱体は頭を抱えてうずくまる姿）。姿勢の細部は単純な図形で近似している。
 */
function glyphEffect(typeId: number, gradId: string): string {
	const buff = typeId === 113;
	const pts = buff ? '-10,-6 -6,-10 6,-10 10,-6 10,10 -10,10' : '-10,-10 10,-10 10,6 6,10 -6,10 -10,6';
	const [c0, c1] = buff ? ['#5ab8ec', '#1d5f94'] : ['#e8503c', '#8a1a14'];
	const [dark, rim] = buff ? ['#0e2236', '#8ae6ff'] : ['#2a0806', '#ff7060'];
	const paint = `fill="${dark}" stroke="${rim}" stroke-width="0.6" stroke-linejoin="round"`;
	const figure = buff
		? `<path d="M-6.5 -7.5 Q-7.5 -0.5 -2.5 -0.2 L2.5 -0.2 Q7.5 -0.5 6.5 -7.5 L4.6 -7.2 Q5 -2.8 2.4 -2.6 L-2.4 -2.6 Q-5 -2.8 -4.6 -7.2 Z" ${paint}/>` +
			`<path d="M-3 -1 L3 -1 L4.5 10 L-4.5 10 Z" ${paint}/><circle cx="0" cy="-4" r="2.3" ${paint}/>`
		: `<path d="M-6 9.5 L-4 3 Q-3.5 -1 0 -1.5 L3.5 -2 Q6 1 4 4 L6 9.5 L3.5 9.5 L2 5.5 L-1.5 5.5 L-3.5 9.5 Z" ${paint}/>` +
			`<circle cx="-1" cy="-4.5" r="2.4" ${paint}/><path d="M-3.5 -1 Q-5.5 -4 -3 -6.5" fill="none" stroke="${rim}" stroke-width="1.2" stroke-linecap="round"/>`;
	return (
		`<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs>` +
		`<polygon points="${pts}" fill="url(#${gradId})" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/>` +
		figure
	);
}

/** 台座（色付きの楕円）。見本（テストベクタ 4）で中心は格納座標の 16 px 下、横半径 17.5・縦半径 6 px */
function pedestal(color: string): string {
	return `<ellipse cx="0" cy="16" rx="17.5" ry="6" fill="${color}" fill-opacity="0.75"/><ellipse cx="0" cy="16" rx="11" ry="3.6" fill="#fff" fill-opacity="0.18"/>`;
}

/** ロックオン系の機構アイコン（種別 131〜134）。見本（テストベクタ 4）: 赤 = 炎状、青 = 棘玉、紫 = 短剣、緑 = 結晶 */
function glyphMechanic(typeId: number): string {
	switch (typeId) {
		case 131: {
			const pts = '0,-21 4,-12 2.5,-9 9,-11.5 8,-3 3,-1 1.5,6 0,15 -1.5,6 -3,-1 -8,-3 -9,-11.5 -2.5,-9 -4,-12';
			return pedestal('#e8607e') + `<polygon points="${pts}" fill="#8a1e10" stroke="#ff8a3a" stroke-width="1.3" stroke-linejoin="round"/><path d="M0 -15 L0 9" stroke="#ffb070" stroke-width="1" stroke-opacity="0.8"/>`;
		}
		case 132: {
			// 2026-12-05 再測（中心からの全方向平均の色）: 白い芯（半径 ≈ 1.5、3 まで光る）、濃い青緑の円盤の中に明るい水色の輪（半径 ≈ 6）、
			// 円盤の縁の水色の輪（半径 ≈ 11.8）、外側の半径 ≈ 14〜20 に 8 本の棘。変更前は円盤の半径 9・芯の半径 4.2 で小さく、内側の輪がなかった。
			const spikes = [0, 1, 2, 3, 4, 5, 6, 7]
				.map((i) => {
					const a = deg2rad(i * 45 + 22.5);
					const p = (r: number, da: number) => `${n(r * Math.cos(a + da))},${n(r * Math.sin(a + da))}`;
					return `<polyline points="${p(14, 0)} ${p(17, 0.12)} ${p(17.5, -0.1)} ${p(20.5, 0.05)}"/>`;
				})
				.join('');
			return (
				neon(spikes, '#4fc8ff', '#1a8cff', 1.4, 3.2) +
				`<circle r="12.3" fill="#0a2836" stroke="#2fb4d0" stroke-width="1.4"/>` +
				`<circle r="6" fill="none" stroke="#3cc8e8" stroke-opacity="0.4" stroke-width="2.6"/>` +
				`<circle r="6" fill="none" stroke="#5fe0ff" stroke-width="1"/>` +
				`<circle r="3" fill="#c8f4ff" fill-opacity="0.5"/><circle r="1.6" fill="#ffffff"/>`
			);
		}
		case 133:
			// 刃は短剣形（2026-12-05 再測: 首 ±2.2 @ y −6 から広がり、y −0.5 で ±4.8、先端 y 15）。目は塗りではなく輪郭だけ
			return (
				pedestal('#7b35c8') +
				`<path d="M-10 -8.5 Q-11 -20 0 -20 Q11 -20 10 -8.5 Q5.5 -7.5 2.2 -6 L3.5 -3 L4.8 -0.5 L3.5 4 L1.2 9 L0 15 L-1.2 9 L-3.5 4 L-4.8 -0.5 L-3.5 -3 L-2.2 -6 Q-5.5 -7.5 -10 -8.5 Z" fill="#2a0e52" stroke="#c08af5" stroke-width="1.2" stroke-linejoin="round"/>` +
				`<ellipse cx="-4.3" cy="-13.5" rx="2.6" ry="3.2" fill="none" stroke="#c08af5" stroke-width="1"/><ellipse cx="4.3" cy="-13.5" rx="2.6" ry="3.2" fill="none" stroke="#c08af5" stroke-width="1"/>`
			);
		default:
			// 結晶は暗い緑（上が黒に近く下ほど明るい）に黄緑の縁（2026-12-05 再確認。変更前は明るすぎた）
			return (
				pedestal('#33b85a') +
				`<polygon points="-2,-16 6,-13 10.5,-1 7,10 -3,11.5 -9,0 -8,-10" fill="#0f4a1a" stroke="#c4ffbc" stroke-width="1.1" stroke-linejoin="round"/>` +
				`<polygon points="-3,0 7,-1 7,10 -3,11.5 -9,0" fill="#2a8a3a" fill-opacity="0.45"/>`
			);
	}
}

/** ターゲットマーカー等（TARGET_MARKER_TYPES の種別）を描く */
export function drawTargetMarker(o: StratBoardObject, ctx: DrawContext): string {
	const t = o.typeId;
	const num = ATTACK_NUMBERS[t];
	if (num !== undefined) return place(o, glyphAttack(num));
	if (t >= 70 && t <= 72) return place(o, glyphBind(t - 69));
	if (t === 73 || t === 74) return place(o, glyphIgnore(t - 72));
	if (t >= 75 && t <= 78) return place(o, glyphShape(t));
	if (t === 113 || t === 114) return place(o, glyphEffect(t, `${ctx.uid}-fx`));
	return place(o, glyphMechanic(t));
}
