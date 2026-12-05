// ジョブ・クラス・ロール（種別 18〜57・101・102・118〜123）。公式ファンキットのアイコン画像があれば画像で、
// なければ従来のトークン（ロール色の円 + 略称）で描く。

import type { StratBoardObject } from '../decode.ts';
import { JOB_ICON_IMAGE_PX, jobIconContentBox } from '../object-types.ts';
import { TOKEN } from './constants.ts';
import { esc, label, n, scale, type TokenStyle } from './helpers.ts';

/**
 * ジョブ・ロールアイコンの一辺 = トークンの直径 × この倍率。2026-12-05 にオーナー決定で 1.2 → 1.43（実測に合わせる）。
 * 根拠: テストベクタ 3 のサイズ 50 のロールアイコンで実物の枠の幅 ≈ 12.8。1.2 のときの描画の枠の幅は
 * ロールの実コンテンツ幅 62 px（76 px 中）より 2 × 11 × 0.5 × 1.2 × 62/76 ≈ 10.77 で、1.2 × 12.8 / 10.77 ≈ 1.426。
 * 1.43 で枠の幅 ≈ 12.83（1.42 なら 12.74）と最も近い。トークンの円・敵・マーカーには影響しない。
 * → 同日、オーナー決定で 1.43 → 1.56 に再調整（厳密に合わせる）。12.8 は枠の内側の暗い線までの幅だったため、
 * ファンキット PNG の絵柄そのものをベクタ 3 のロール 8 件に当てはめ直した（倍率・位置・ぼかしを同時に推定）。
 * 枠の部分だけで合わせた値は 1.545〜1.625（背景の一様な 4 件は 1.545〜1.585、平均 1.56）。1.56 で実物の枠の幅 ≈ 14.0（サイズ 50）。
 * 詳細は docs/specs/01-strategy-board.md「アイコンの表示倍率の再調整」。
 */
const JOB_ICON_SCALE = 1.56; // ベクタ 3 のロール 8 件への当てはめ（2026-12-05、オーナー決定）

/** ロールの色（アイコンの対応がないときのトークンの塗り） */
const ROLE_COLORS = { tank: '#3d6fd1', healer: '#3a9a50', dps: '#c8443a', other: '#6b7686' } as const; // 出典不明（Phase 2-b の初期値）
type RoleKind = keyof typeof ROLE_COLORS;

/** 種別 ID → 略称・ロール */
const JOBS: ReadonlyArray<readonly [number, string, RoleKind]> = [
	[18, 'GLA', 'tank'], [19, 'PGL', 'dps'], [20, 'MRD', 'tank'], [21, 'LNC', 'dps'], [22, 'ARC', 'dps'],
	[23, 'CNJ', 'healer'], [24, 'THM', 'dps'], [25, 'ACN', 'dps'], [26, 'ROG', 'dps'],
	[27, 'PLD', 'tank'], [28, 'MNK', 'dps'], [29, 'WAR', 'tank'], [30, 'DRG', 'dps'], [31, 'BRD', 'dps'],
	[32, 'WHM', 'healer'], [33, 'BLM', 'dps'], [34, 'SMN', 'dps'], [35, 'SCH', 'healer'], [36, 'NIN', 'dps'],
	[37, 'MCH', 'dps'], [38, 'DRK', 'tank'], [39, 'AST', 'healer'], [40, 'SAM', 'dps'], [41, 'RDM', 'dps'],
	[42, 'BLU', 'dps'], [43, 'GNB', 'tank'], [44, 'DNC', 'dps'], [45, 'RPR', 'dps'], [46, 'SGE', 'healer'],
	[101, 'VPR', 'dps'], [102, 'PCT', 'dps'],
	[47, 'T', 'tank'], [48, 'T1', 'tank'], [49, 'T2', 'tank'],
	[50, 'H', 'healer'], [51, 'H1', 'healer'], [52, 'H2', 'healer'], [122, 'PH', 'healer'], [123, 'BH', 'healer'],
	[53, 'D', 'dps'], [54, 'D1', 'dps'], [55, 'D2', 'dps'], [56, 'D3', 'dps'], [57, 'D4', 'dps'],
	[118, 'M', 'dps'], [119, 'R', 'dps'], [120, 'PR', 'dps'], [121, 'MR', 'dps'],
];

/**
 * 汎用ロールアイコンで描く種別のうち、区別のための小さなバッジを付けるもの（番号・細分類）。
 * ファンキットには Tank 1 や Melee DPS などの専用画像がないため、アイコン（透明な余白を除いた実コンテンツ）の右下隅に文字を重ねて区別する（drawJobIcon）。
 */
const ROLE_ICON_BADGES: Readonly<Record<number, string>> = {
	48: '1', 49: '2', 51: '1', 52: '2', 54: '1', 55: '2', 56: '3', 57: '4',
	118: 'M', 119: 'R', 120: 'PR', 121: 'MR', 122: 'PH', 123: 'BH',
};

/** バッジの文字サイズ = アイコンの一辺 × この値（公式の番号付きロールアイコンに寄せて約 1/3） */
const BADGE_FONT_RATIO = 1 / 3; // オーナー指定（Phase 2-c）
/** バッジの黒縁の太さ（文字サイズ比。paint-order="stroke" なので外側に見えるのはこの半分） */
const BADGE_STROKE_RATIO = 0.3; // 出典不明（Phase 2-c で公式の見た目に寄せて決めた値）

/** ジョブ・クラス・ロールの種別 ID → トークンの見た目（ロール色の円 + 略称） */
export function jobTokenStyles(): Array<[number, TokenStyle]> {
	return JOBS.map(([id, label, role]): [number, TokenStyle] => [id, { label, fill: ROLE_COLORS[role], shape: 'circle' }]);
}

/**
 * ジョブ・クラス・ロール（アイコンの対応があるもの）: (x, y) を中心に一辺 = トークン直径 × JOB_ICON_SCALE（1.56）の画像を置き、
 * 他の種別と同じ慣習（0° = 上向き、時計回りが正）で (x, y) を軸に画像を回転させる。
 * 番号付き・細分類のロールはバッジを重ねる。バッジは読みやすさを優先して回転させず正立で置き、
 * バッジの右下（右端揃え・ベースライン）を、回転前のアイコンの「実コンテンツの右下隅」に一致させる。
 * 実コンテンツ = PNG の透明な余白を除いた範囲（object-types.ts の JOB_ICON_CONTENT_BOXES に計測値）。はみ出しはなし。
 */
export function drawJobIcon(o: StratBoardObject, href: string): string {
	const side = 2 * TOKEN.RADIUS_PER_100 * scale(o) * JOB_ICON_SCALE;
	const left = o.x - side / 2;
	const top = o.y - side / 2;
	const img = `<image href="${esc(href)}" x="${n(left)}" y="${n(top)}" width="${n(side)}" height="${n(side)}" preserveAspectRatio="xMidYMid meet" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})"/>`;
	const badge = ROLE_ICON_BADGES[o.typeId];
	if (badge === undefined) return img;
	const fs = side * BADGE_FONT_RATIO;
	// 計測値がなければ画像全体の右下隅を使う（現状はすべての対応アイコンに計測値がある）
	const box = jobIconContentBox(o.typeId);
	const px = side / JOB_ICON_IMAGE_PX;
	// 右端揃え（text-anchor="end"）・ベースライン揃え（数字の下端 ≒ ベースライン）で実コンテンツの右下隅に合わせる
	const bx = left + (box?.right ?? JOB_ICON_IMAGE_PX) * px;
	const by = top + (box?.bottom ?? JOB_ICON_IMAGE_PX) * px;
	return (
		img +
		`<text x="${n(bx)}" y="${n(by)}" font-size="${n(fs)}" font-weight="bold" fill="#fff" text-anchor="end" dominant-baseline="alphabetic" stroke="#000" stroke-width="${n(fs * BADGE_STROKE_RATIO)}" stroke-linejoin="round" paint-order="stroke">${esc(badge)}</text>`
	);
}

/**
 * アイコンの対応がないロール・ジョブ（およびトークンの見た目を持つ種別）:
 * 種別固有の色の円/角丸四角 + 略称ラベル
 */
export function drawToken(o: StratBoardObject, style: TokenStyle): string {
	const r = TOKEN.RADIUS_PER_100 * scale(o);
	const shape =
		style.shape === 'circle'
			? `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="${style.fill}" stroke="#fff" stroke-width="1.5"/>`
			: `<rect x="${n(o.x - r)}" y="${n(o.y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" rx="${n(r * 0.3)}" fill="${style.fill}" stroke="#fff" stroke-width="1.5"/>`;
	const fs = style.label.length >= 3 ? r * 0.8 : style.label.length === 2 ? r * 0.95 : r * 1.2;
	return shape + label(o.x, o.y, style.label, fs);
}
