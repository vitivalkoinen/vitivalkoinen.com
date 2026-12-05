// フィールド（種別 4 = 市松の円、8 = 市松の正方形、124 = 灰色の円、125 = 灰色の正方形）。
//
// 背景（render.ts の drawBackground）の市松・アリーナとは別物（升目の大きさも明るさも違う）なので、定数は共有しない。

import type { StratBoardObject } from '../decode.ts';
import { n, scale, type DrawContext } from './helpers.ts';

/** このファイルの drawField() で描く種別（描画カテゴリ 'field'。render.ts の種別 → カテゴリの表に入る） */
export const FIELD_TYPES: readonly number[] = [4, 8, 124, 125];

/*
 * テストベクタ 7（サイズ 100・角度 0 の 4 と 8 を並べたボード）のスクショで実測した（2026-12-05）。寸法はサイズ 100% のボード px。
 *   - 大きさ: 銀の線の中心が円で半径 125.7（円フィット、残差 RMS 0.11 画像 px）、正方形で半辺 125.2（上 126.0・左 125.9・
 *     下 124.4・右 124.4 の平均）。外側の影まで含めた外形は ≈ 127.5（= 128 のテクスチャとみられる）。
 *     線は格納座標から上・左へ 0.3〜0.8 ずれていたが、描画では格納座標を中心にしている。
 *   - 輪郭: 太さ ≈ 1.3 の銀の線 + 右下へ ≈ 1.4 ずれた暗い影（上辺では内側、下辺・右辺では外側に見える）+ 内側の柔らかい影。
 *     正方形は上下の辺が明るく（実測 217〜222）、左右の辺は暗め（154）。角は留め継ぎ。
 *   - 円の刻み: 45° ごと（0° = 右から）に、線から内向きの暗い三角（深さ ≈ 4.5、根元の幅 ≈ 2.4）。正方形には刻みがない。
 *   - 中身: 一辺 16 の市松（升目の境目が格納座標を通り、格納座標の右下の升が明るい）。無彩色で、中心付近の明るい升 ≈ 181・
 *     暗い升 ≈ 169、縁へ向かって暗くなり、半径 120 付近で 104 / 82、正方形の角（≈ 168）で 89 / 70。大理石状の模様は描かない。
 *   - 不透明（下の背景のグリッド線が透けない）。描画順は他の種別と同じ（デコード順の先頭が最前面）。
 * 灰色のフィールド（124 = 円、125 = 正方形）はテストベクタ 8（4 / 8 を 124 / 125 に置き換えた同じ配置）のスクショで実測した（2026-12-05）。
 *   - 大きさ・輪郭: 市松と共通。銀の線の中心が円で半径 125.69（ベクタ 7 を同じ手順で測り直すと 125.68）、正方形で半辺 125.26
 *     （同 125.24）。線の中心が上・左へずれる量、刻み（45° ごと）、影、正方形の角の留め継ぎもベクタ 7 と同じ。
 *   - 中身: 石目・雲状のまだらな無彩色の灰色で、中心が明るく縁へ暗くなる。スクショは白飛びしていて、半径 ≈ 90 より内側は
 *     白くクリップしている。背景の同じ位置をベクタ 7 と比べた明るさの対応（ベクタ 8 ≈ 1.69 × ベクタ 7 + 5）で縁付近の
 *     画素を戻すと、半径 96 / 108 / 120 で 139 / 119 / 102 となり、市松の明るい升（#b8b8b8）に同じ照明を掛けた値
 *     （136 / 120 / 106）とほぼ一致した。そこで地の色を #b8b8b8 とし、照明は市松と共通にした。中心の明るさは測れないため、
 *     縁で一致した明るい升と同じ（中心 ≈ 181）と推定した（推定）。
 *   - まだら: 縁付近で、ゆっくりした変化を除いた明るさの標準偏差 ≈ 6.7（照明を掛ける前に直すと ≈ 11）、相関が半分になる
 *     距離 ≈ 1.7。feTurbulence（fractalNoise・基本周波数 0.2・4 オクターブ）で近似し、振幅を合わせた。中心付近にも同じ
 *     まだらがあるものとした（白飛びで確認できないため推定）。白っぽい筋（石目）は描かない。
 * サイズと回転はテストベクタ 13（4 種すべてサイズ 50、円 ±45°・正方形 ±60°）のスクショで実測した（2026-12-06）。
 *   - サイズ比例: 銀の線の中心は円で半径 62.90（× 2 = 125.8）、正方形で半辺 62.68（× 2 = 125.35）で、サイズ 100 の値の半分。
 *     市松の升目も 8（= 16 の半分）、照明の落ち方も半径を 2 倍するとベクタ 7 と同じ形。寸法はすべてサイズ% に比例させる。
 *   - 回転: 角度は SVG と同じ時計回りが正（+45 / +60 の市松の位相で確認）。全体が格納座標を軸に回り、市松の模様・
 *     銀の線の明暗（円の斜めの光沢、正方形の辺ごとの明暗）も一緒に回る（画面に対して固定ではない）。円の刻みは
 *     ±45° では 8 回対称のため回るかどうか見分けられない（一緒に回す）。
 *   - 円の銀の線の明暗: 縦のグラデーションではなく、ローカル座標の 60° 方向（右下・左上）が明るく、その直角方向が
 *     暗い斜めの光沢（ベクタ 7 で 60.6°、ベクタ 13 の +45° / −45° の円を戻すとどちらも 58.0°）。
 */
const FIELD_CIRCLE_RADIUS_PER_100 = 125.7; // ベクタ 7 実測（ベクタ 8 で 125.69 と確認、2026-12-05）
const FIELD_SQUARE_HALF_PER_100 = 125.2; // ベクタ 7 実測（ベクタ 8 で 125.26 と確認、2026-12-05）
const FIELD_CHECKER_CELL_PER_100 = 16; // ベクタ 7 実測（2026-12-05）
const FIELD_CHECKER_LIGHT = '#b8b8b8'; // ベクタ 7 実測に合わせた値（2026-12-05、仕様書「フィールドの校正」）
const FIELD_CHECKER_DARK = '#a0a0a0'; // ベクタ 7 実測に合わせた値（2026-12-05、仕様書「フィールドの校正」）
/** 灰色のフィールドの地の色（= まだらの平均の明るさ。実際の塗りはフィルタの出力に置き換わる） */
const FIELD_GREY = '#b8b8b8'; // ベクタ 8 実測（縁付近で市松の明るい升と一致。中心は推定、2026-12-05）
/** まだらの基本周波数（サイズ 100% のボード px あたり） */
const FIELD_STONE_FREQ_PER_100 = 0.2; // ベクタ 8 実測（自己相関に合わせた。feTurbulence の Python 再現で調整、2026-12-05）
/**
 * まだらの明るさ = FIELD_STONE_GAIN × ノイズ（0〜1、平均 0.5・標準偏差 ≈ 0.11）+ FIELD_STONE_OFFSET。
 * 平均が #b8b8b8（0.722）、標準偏差が ≈ 11 / 255 になるように選んだ。
 */
const FIELD_STONE_GAIN = 0.385; // ベクタ 8 実測（標準偏差 ≈ 11 から算出、2026-12-05）
const FIELD_STONE_OFFSET = 0.53; // ベクタ 8 実測（平均 #b8b8b8 から算出、2026-12-05）
/** 縁へ向かって暗くする黒の重ね塗り: 半径（サイズ 100% で 176）に対する位置 → 不透明度。実測の明るさの落ち方から逆算 */
const FIELD_SHADE_RADIUS_PER_100 = 176; // ベクタ 7 の明るさの落ち方から逆算（2026-12-05）
const FIELD_SHADE_STOPS: readonly (readonly [offset: number, opacity: number])[] = [ // ベクタ 7 実測（明るさの落ち方から逆算、2026-12-05）
	[0, 0],
	[0.18, 0],
	[0.227, 0.017],
	[0.318, 0.066],
	[0.409, 0.126],
	[0.5, 0.198],
	[0.591, 0.319],
	[0.682, 0.422],
	[0.773, 0.477],
	[0.864, 0.52],
	[0.955, 0.543],
	[1, 0.55],
];

/** 円の銀の線の光沢の向き（ローカル座標、0° = 右・時計回り）。この方向とその反対が明るく、直角方向が暗い */
const FIELD_CIRCLE_SHEEN_DEG = 60; // ベクタ 7 の 60.6° とベクタ 13 の 58.0°（2 件）から（2026-12-06）
/** 円の銀の線の明るさ: 光沢の軸に沿った位置（0 と 1 = 光沢の方向、0.5 = 直角方向）→ 色 */
const FIELD_CIRCLE_SHEEN_STOPS: readonly (readonly [offset: number, color: string])[] = [ // ベクタ 7 実測（2026-12-06、|cos| ごとの中央値）
	[0, '#e7e7e7'],
	[0.15, '#bababa'],
	[0.25, '#929292'],
	[0.5, '#6b6b6b'],
	[0.75, '#929292'],
	[0.85, '#bababa'],
	[1, '#e7e7e7'],
];

export function drawField(o: StratBoardObject, ctx: DrawContext): string {
	const s = scale(o);
	const circle = o.typeId === 4 || o.typeId === 124;
	const checkered = o.typeId === 4 || o.typeId === 8;
	const R = (circle ? FIELD_CIRCLE_RADIUS_PER_100 : FIELD_SQUARE_HALF_PER_100) * s;
	const cell = FIELD_CHECKER_CELL_PER_100 * s;
	const pat = `${ctx.uid}-chk`;
	const shade = `${ctx.uid}-shade`;
	const silver = `${ctx.uid}-silver`;
	const stone = `${ctx.uid}-stone`;
	const sheenX = Math.cos((FIELD_CIRCLE_SHEEN_DEG * Math.PI) / 180);
	const sheenY = Math.sin((FIELD_CIRCLE_SHEEN_DEG * Math.PI) / 180);
	// 中心 (0, 0) のローカル座標で描き、最後に格納座標へ移して回す
	const shape = (r: number, attrs: string, d = 0) =>
		circle
			? `<circle cx="${n(d)}" cy="${n(d)}" r="${n(r)}" ${attrs}/>`
			: `<rect x="${n(-r + d)}" y="${n(-r + d)}" width="${n(2 * r)}" height="${n(2 * r)}" ${attrs}/>`;
	const defs =
		`<defs>` +
		(checkered
			? `<pattern id="${pat}" width="${n(2 * cell)}" height="${n(2 * cell)}" patternUnits="userSpaceOnUse" x="0" y="0">` +
				`<rect width="${n(2 * cell)}" height="${n(2 * cell)}" fill="${FIELD_CHECKER_DARK}"/>` +
				`<rect width="${n(cell)}" height="${n(cell)}" fill="${FIELD_CHECKER_LIGHT}"/>` +
				`<rect x="${n(cell)}" y="${n(cell)}" width="${n(cell)}" height="${n(cell)}" fill="${FIELD_CHECKER_LIGHT}"/>` +
				`</pattern>`
			: // 灰色: ノイズの 1 チャンネルを明るさに写して無彩色のまだらにし、図形の形で切り抜く
				`<filter id="${stone}" filterUnits="userSpaceOnUse" x="${n(-R - 4 * s)}" y="${n(-R - 4 * s)}" width="${n(2 * R + 8 * s)}" height="${n(2 * R + 8 * s)}" color-interpolation-filters="sRGB">` +
				`<feTurbulence type="fractalNoise" baseFrequency="${n(FIELD_STONE_FREQ_PER_100 / s)}" numOctaves="4" seed="7"/>` +
				`<feColorMatrix type="matrix" values="${`${FIELD_STONE_GAIN} 0 0 0 ${FIELD_STONE_OFFSET} `.repeat(3)}0 0 0 0 1"/>` +
				`<feComposite in2="SourceGraphic" operator="in"/>` +
				`</filter>`) +
		`<radialGradient id="${shade}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${n(FIELD_SHADE_RADIUS_PER_100 * s)}">` +
		FIELD_SHADE_STOPS.map(([at, op]) => `<stop offset="${at}" stop-color="#000" stop-opacity="${op}"/>`).join('') +
		`</radialGradient>` +
		(circle
			? // 円: 光沢の向きに沿ったグラデーション（ローカル座標なので図形と一緒に回る）
				`<linearGradient id="${silver}" gradientUnits="userSpaceOnUse" x1="${n(-R * sheenX)}" y1="${n(-R * sheenY)}" x2="${n(R * sheenX)}" y2="${n(R * sheenY)}">` +
				FIELD_CIRCLE_SHEEN_STOPS.map(([at, c]) => `<stop offset="${at}" stop-color="${c}"/>`).join('') +
				`</linearGradient>`
			: // 正方形の上下の辺: 上の辺が明るく、下の辺はやや暗い
				`<linearGradient id="${silver}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(-R)}" x2="0" y2="${n(R)}">` +
				`<stop offset="0" stop-color="#f0f0f0"/><stop offset="0.5" stop-color="#c4c4c4"/><stop offset="1" stop-color="#e4e4e4"/>` +
				`</linearGradient>`) +
		`</defs>`;
	const fill = checkered ? `fill="url(#${pat})"` : `fill="${FIELD_GREY}" filter="url(#${stone})"`;
	let outline: string;
	if (circle) {
		const ticks = [0, 45, 90, 135, 180, 225, 270, 315]
			.map((a) => `<polygon points="${n(R)},${n(-1.2 * s)} ${n(R)},${n(1.2 * s)} ${n(R - 4.6 * s)},0" transform="rotate(${a})"/>`)
			.join('');
		outline = shape(R, `fill="none" stroke="url(#${silver})" stroke-width="${n(1.3 * s)}"`) + `<g fill="#0d0d0d">${ticks}</g>`;
	} else {
		// 上下の辺は明るく、左右の辺は暗めの銀（角は上下の辺を上に重ねる）
		const w = n(1.3 * s);
		outline =
			`<path d="M${n(-R)} ${n(-R)}V${n(R)}M${n(R)} ${n(-R)}V${n(R)}" fill="none" stroke="#949494" stroke-width="${w}"/>` +
			`<path d="M${n(-R)} ${n(-R)}H${n(R)}M${n(-R)} ${n(R)}H${n(R)}" fill="none" stroke="url(#${silver})" stroke-width="${w}" stroke-linecap="square"/>`;
	}
	return (
		defs +
		`<g transform="translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.angle)})">` +
		shape(R, fill) +
		shape(R, `fill="url(#${shade})"`) +
		// 内側の柔らかい影 → 右下へずれた暗い影 → 銀の線
		shape(R - 3 * s, `fill="none" stroke="#000" stroke-opacity="0.3" stroke-width="${n(3 * s)}"`) +
		shape(R, `fill="none" stroke="#000" stroke-opacity="0.6" stroke-width="${n(1.8 * s)}"`, 1.4 * s) +
		outline +
		`</g>`
	);
}
