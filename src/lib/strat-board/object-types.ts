// ストラテジーボードのオブジェクト種別 ID → 英語名の対応表（デバッグ表示用）。
// 事実情報の出典: wtw0212/ff14-strategyboard-decode の docs/OBJECT_TYPES.md（MIT ライセンス）。
// 名前は参照用で、デコード処理そのものはこの表に依存しない。
// 後半の JOB_ICON_NAMES は描画（render.ts）が使うジョブアイコンの対応表。

export const OBJECT_TYPE_NAMES: Readonly<Record<number, string>> = {
	// 攻撃範囲・ギミック
	// 1 と 11 は出典の名前から変えている: ゲームのエディタで「直線範囲」として置くものは種別 11（オーナー確認 2026-12-05、
	// テストベクタ 5・9 で実物と照合）で、出典ではこれを General Marker、種別 1 を Line AOE としている。種別 1 は実例がなく正体未確定。
	1: 'Unidentified (type 1)',
	9: 'Circle AOE',
	10: 'Fan AOE',
	11: 'Line AOE',
	13: 'Gaze',
	14: 'Stack',
	15: 'Line Stack',
	16: 'Proximity',
	17: 'Donut AOE',
	106: 'Stack (Multi-hit)',
	107: 'Proximity (Player)',
	108: 'Tankbuster (Single)',
	109: 'Radial Knockback',
	110: 'Linear Knockback',
	111: 'Tower',
	112: 'Targeting Indicator',
	126: 'Moving Circle AOE',
	127: '1-Person AOE',
	128: '2-Person AOE',
	129: '3-Person AOE',
	130: '4-Person AOE',
	// フィールド
	4: 'Checkered Circle',
	8: 'Checkered Square',
	124: 'Grey Circle',
	125: 'Grey Square',
	// 線・矢印・記号
	12: 'Line',
	94: 'Up Arrow',
	103: 'Rotate',
	139: 'Rotate CW',
	140: 'Rotate CCW',
	135: 'Highlighted Circle',
	136: 'Highlighted X',
	137: 'Highlighted Square',
	138: 'Highlighted Triangle',
	87: 'Circle',
	88: 'X',
	89: 'Triangle',
	90: 'Square',
	100: 'Text',
	// クラス
	18: 'Gladiator',
	19: 'Pugilist',
	20: 'Marauder',
	21: 'Lancer',
	22: 'Archer',
	23: 'Conjurer',
	24: 'Thaumaturge',
	25: 'Arcanist',
	26: 'Rogue',
	// ジョブ
	27: 'Paladin',
	28: 'Monk',
	29: 'Warrior',
	30: 'Dragoon',
	31: 'Bard',
	32: 'White Mage',
	33: 'Black Mage',
	34: 'Summoner',
	35: 'Scholar',
	36: 'Ninja',
	37: 'Machinist',
	38: 'Dark Knight',
	39: 'Astrologian',
	40: 'Samurai',
	41: 'Red Mage',
	42: 'Blue Mage',
	43: 'Gunbreaker',
	44: 'Dancer',
	45: 'Reaper',
	46: 'Sage',
	101: 'Viper',
	102: 'Pictomancer',
	// ロール
	47: 'Tank',
	48: 'Tank 1',
	49: 'Tank 2',
	50: 'Healer',
	51: 'Healer 1',
	52: 'Healer 2',
	53: 'DPS',
	54: 'DPS 1',
	55: 'DPS 2',
	56: 'DPS 3',
	57: 'DPS 4',
	118: 'Melee DPS',
	119: 'Ranged DPS',
	120: 'Physical Ranged DPS',
	121: 'Magical Ranged DPS',
	122: 'Pure Healer',
	123: 'Barrier Healer',
	// 敵・効果
	60: 'Small Enemy',
	62: 'Medium Enemy',
	64: 'Large Enemy',
	113: 'Enhancement Effect',
	114: 'Enfeeblement Effect',
	// ターゲットマーカー
	65: 'Attack 1',
	66: 'Attack 2',
	67: 'Attack 3',
	68: 'Attack 4',
	69: 'Attack 5',
	115: 'Attack 6',
	116: 'Attack 7',
	117: 'Attack 8',
	70: 'Bind 1',
	71: 'Bind 2',
	72: 'Bind 3',
	73: 'Ignore 1',
	74: 'Ignore 2',
	75: 'Square',
	76: 'Circle',
	77: 'Plus',
	78: 'Triangle',
	131: 'Red Lock-on',
	132: 'Blue Lock-on',
	133: 'Purple Lock-on',
	134: 'Green Lock-on',
	// フィールドマーカー
	79: 'Waymark A',
	80: 'Waymark B',
	81: 'Waymark C',
	82: 'Waymark D',
	83: 'Waymark 1',
	84: 'Waymark 2',
	85: 'Waymark 3',
	86: 'Waymark 4',
};

export const BACKGROUND_NAMES: Readonly<Record<number, string>> = {
	1: 'None',
	2: 'Checkered',
	3: 'Checkered Circle',
	4: 'Checkered Square',
	5: 'Grey',
	6: 'Grey Circle',
	7: 'Grey Square',
};

/**
 * ジョブ・クラス・ロール系の種別 ID → アイコンのファイル名（拡張子なし）。
 * 画像は公式ファンキット「FFXIVIcons JobIcons」を無改変で public/icons/jobs/<名前>.png に置いたもの（© SQUARE ENIX）。
 * 種別 ID は上の OBJECT_TYPE_NAMES（出典: OBJECT_TYPES.md）に基づく。
 * ロールの番号付き・細分類（Tank 1、Melee DPS など）はファンキットに専用画像がないため、汎用のロールアイコンを使う。
 */
export const JOB_ICON_NAMES: Readonly<Record<number, string>> = {
	// クラス
	18: 'gla',
	19: 'pgl',
	20: 'mrd',
	21: 'lnc',
	22: 'arc',
	23: 'cnj',
	24: 'thm',
	25: 'acn',
	26: 'rog',
	// ジョブ
	27: 'pld',
	28: 'mnk',
	29: 'war',
	30: 'drg',
	31: 'brd',
	32: 'whm',
	33: 'blm',
	34: 'smn',
	35: 'sch',
	36: 'nin',
	37: 'mch',
	38: 'drk',
	39: 'ast',
	40: 'sam',
	41: 'rdm',
	42: 'blu',
	43: 'gnb',
	44: 'dnc',
	45: 'rpr',
	46: 'sge',
	101: 'vpr',
	102: 'pct',
	// ロール
	47: 'tank',
	48: 'tank',
	49: 'tank',
	50: 'healer',
	51: 'healer',
	52: 'healer',
	122: 'healer',
	123: 'healer',
	53: 'dps',
	54: 'dps',
	55: 'dps',
	56: 'dps',
	57: 'dps',
	118: 'dps',
	119: 'dps',
	120: 'dps',
	121: 'dps',
};

/** ジョブアイコン PNG の一辺（px）。ファンキットの 45 点はすべて 76 × 76 */
export const JOB_ICON_IMAGE_PX = 76;

/** アイコン PNG 内で実際に色がある領域（px。left/top はその列・行を含み、right/bottom はその手前まで = 外側の辺） */
export interface JobIconContentBox {
	readonly left: number;
	readonly top: number;
	readonly right: number;
	readonly bottom: number;
}

/**
 * アイコン名 → 実コンテンツのバウンディングボックス（PNG の透明な余白を除いた範囲）。
 * 計測方法: 各 PNG（8 bit RGBA）を展開し、アルファ > 0 のピクセルを囲む最小の矩形を求めた（2026-12-04 計測。PNG 自体は無加工）。
 * 結果は 45 点とも左上 (7, 7)。右下はロールの 3 点（tank / healer / dps）が (69, 70)、ほかの 42 点が (70, 70)。
 * render.ts はロールの番号バッジの右下をこの右下隅に合わせる。
 */
const CONTENT_BOX_JOB: JobIconContentBox = { left: 7, top: 7, right: 70, bottom: 70 };
const CONTENT_BOX_ROLE: JobIconContentBox = { left: 7, top: 7, right: 69, bottom: 70 };
export const JOB_ICON_CONTENT_BOXES: Readonly<Record<string, JobIconContentBox>> = {
	// ロール
	tank: CONTENT_BOX_ROLE,
	healer: CONTENT_BOX_ROLE,
	dps: CONTENT_BOX_ROLE,
	// クラス・ジョブ・クラフター・ギャザラー（public/icons/jobs/ の残り 42 点）
	...Object.fromEntries(
		[
			'acn', 'alc', 'arc', 'arm', 'ast', 'blm', 'blu', 'brd', 'bsm', 'btn', 'cnj', 'crp', 'cul', 'dnc',
			'drg', 'drk', 'fsh', 'gla', 'gnb', 'gsm', 'lnc', 'ltw', 'mch', 'min', 'mnk', 'mrd', 'nin', 'pct',
			'pgl', 'pld', 'rdm', 'rog', 'rpr', 'sam', 'sch', 'sge', 'smn', 'thm', 'vpr', 'war', 'whm', 'wvr',
		].map((name) => [name, CONTENT_BOX_JOB]),
	),
};

/** 種別 ID → アイコン PNG 内の実コンテンツ範囲。計測値がない種別は undefined */
export function jobIconContentBox(typeId: number): JobIconContentBox | undefined {
	const name = JOB_ICON_NAMES[typeId];
	return name === undefined ? undefined : JOB_ICON_CONTENT_BOXES[name];
}

/** ジョブアイコンの配信パス（/icons/jobs/<名前>.png）。対応がない種別は undefined */
export function jobIconHref(typeId: number): string | undefined {
	const name = JOB_ICON_NAMES[typeId];
	return name === undefined ? undefined : `/icons/jobs/${name}.png`;
}

export function objectTypeName(typeId: number): string {
	return OBJECT_TYPE_NAMES[typeId] ?? `unknown(${typeId})`;
}

export function backgroundName(id: number): string {
	return BACKGROUND_NAMES[id] ?? `unknown(${id})`;
}
