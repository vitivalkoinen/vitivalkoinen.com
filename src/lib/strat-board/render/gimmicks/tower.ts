// 塔（種別 111）。

/**
 * 塔（111）: 縁ほど濃い赤橙の半透明の円（細い暗い縁取り）+ 中心の白く光る点（黄色の発光）。
 * 実測（テストベクタ 5）: 円の外縁の半径 15.5（#29 の「38 × 35」は、上と右で重なっていた円形範囲の明るい縁まで数えていた）、
 * 縁 ≈ (143, 47, 23)、中心の白の半径 ≈ 2.4、黄色の発光 ≈ 6。
 */
export function glyphTower(gradId: string): string {
	return (
		`<defs><radialGradient id="${gradId}" cx="0" cy="0" r="15.5" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="#c03008" stop-opacity="0.05"/>` +
		`<stop offset="0.6" stop-color="#c03008" stop-opacity="0.2"/>` +
		`<stop offset="0.9" stop-color="#c8401a" stop-opacity="0.6"/>` +
		`<stop offset="1" stop-color="#d04a1e" stop-opacity="0.8"/>` +
		`</radialGradient></defs>` +
		`<circle r="15.5" fill="url(#${gradId})"/>` +
		`<circle r="15.3" fill="none" stroke="#200800" stroke-opacity="0.7" stroke-width="0.4" stroke-dasharray="0.6 0.6"/>` +
		`<circle r="6" fill="#ffc840" fill-opacity="0.3"/><circle r="4" fill="#ffd870" fill-opacity="0.6"/>` +
		`<circle r="2.4" fill="#fffbe8"/>`
	);
}
