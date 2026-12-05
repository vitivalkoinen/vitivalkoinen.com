// FF14 ストラテジーボード共有コード（[stgy:a...]）のデコーダ。ADR-003 に基づく自前実装。
//
// デコードの段階（エンコードの逆順）:
//   1. ラッパー除去     "[stgy:a" + 本文 + "]"（"a" は形式バージョン）
//   2. 換字の解除       本文の各文字を固定の 64 文字対応表で置き換える
//   3. シフトの解除     置換後の先頭文字の値をシード s とし、残りの i 文字目（0 始まり）の値 v を
//                       (v - i - s) mod 64 に戻す（値は URL-safe Base64 の 6 ビット値）
//   4. Base64 復号      6 ビット値を詰めてバイト列にする（パディングなし）
//   5. コンテナ検証     [0..3] CRC32（LE、[4..] 全体が対象）/ [4..5] 展開後長（u16 LE）/ [6..] zlib
//   6. zlib 展開        DecompressionStream('deflate')（ブラウザ・Node 共通の標準 API）
//   7. バイナリ解析     parseBoardPayload() のコメント参照
//
// 形式の事実情報は wtw0212/ff14-strategyboard-decode（MIT）の記述で裏取りし、
// バイナリ部分の配置は実在の共有コードを展開した結果から確認した（docs/specs/01-strategy-board.md）。

export type DecodeStage = 'wrapper' | 'deobfuscate' | 'base64' | 'checksum' | 'inflate' | 'length' | 'parse';

export class StratBoardDecodeError extends Error {
	readonly stage: DecodeStage;

	constructor(stage: DecodeStage, message: string) {
		super(`[${stage}] ${message}`);
		this.name = 'StratBoardDecodeError';
		this.stage = stage;
	}
}

export interface StratBoardColor {
	r: number;
	g: number;
	b: number;
	/** 透明度 0〜100（0 = 不透明） */
	transparency: number;
}

export interface StratBoardObject {
	typeId: number;
	/** ボード座標（キャンバス 512×384、左上原点）。格納値（×10）を 10 で割った値 */
	x: number;
	y: number;
	/** 角度（度、符号付き） */
	angle: number;
	/** サイズ（%、100 が標準） */
	size: number;
	color: StratBoardColor;
	paramA: number;
	paramB: number;
	paramC: number;
	/** フラグ（tag 4 の生値）。ビットフィールドで、各ビットの意味は OBJECT_FLAGS */
	flags: number;
	/** テキストオブジェクトの文字列（あるもののみ） */
	text?: string;
}

/**
 * flags（tag 4）のビット。出典: オーナー調査（2026-12-05。0 = 非表示、1 = 表示、8 = 非表示 + ロック、9 = 表示 + ロック）と
 * テストベクタ 1〜13 の分布（docs/specs/01-strategy-board.md「flags のビットと分布」）。反転の 2 ビットはテストベクタ 12 の扇で確認。
 */
export const OBJECT_FLAGS = {
	/** 表示（0 = 非表示。ゲーム内で見えないので描画しない） */
	VISIBLE: 1,
	/** 左右反転 */
	FLIP_X: 2,
	/** 上下反転 */
	FLIP_Y: 4,
	/** ロック（エディタで動かせないだけで、描画には影響しない） */
	LOCKED: 8,
} as const;

/** 表示ビット（ビット 0）が立っているか */
export function isObjectVisible(o: Pick<StratBoardObject, 'flags'>): boolean {
	return (o.flags & OBJECT_FLAGS.VISIBLE) !== 0;
}

export interface StratBoard {
	/** バイナリヘッダの形式バージョン */
	version: number;
	title: string;
	backgroundId: number;
	objects: StratBoardObject[];
}

// ---------------------------------------------------------------------------
// 1〜4: ラッパー除去・難読化解除・Base64 復号

const WRAPPER = /^\[stgy:a([^\]]*)\]$/;

/** URL-safe Base64 の 64 文字（値の順） */
const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** 換字の対応（デコード方向）: CIPHER_CHARS[i] → PLAIN_CHARS[i] */
const CIPHER_CHARS = '+-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const PLAIN_CHARS = 'NPxg0K8SJ2sZDFtT6EaVcpLMmej9XB4RY7_nObi-vHCArWodIqhUlk3fy5Gw1uzQ';

/** 暗号文字 → 6 ビット値（換字とアルファベット値の変換をまとめた表） */
const CIPHER_VALUE: ReadonlyMap<string, number> = (() => {
	const map = new Map<string, number>();
	for (let i = 0; i < CIPHER_CHARS.length; i++) {
		map.set(CIPHER_CHARS[i], B64_ALPHABET.indexOf(PLAIN_CHARS[i]));
	}
	return map;
})();

function deobfuscate(body: string): number[] {
	if (body.length < 2) {
		throw new StratBoardDecodeError('deobfuscate', '本文が短すぎます');
	}
	const values: number[] = [];
	for (let pos = 0; pos < body.length; pos++) {
		const v = CIPHER_VALUE.get(body[pos]);
		if (v === undefined) {
			throw new StratBoardDecodeError('deobfuscate', `想定外の文字 "${body[pos]}"（本文 ${pos} 文字目）`);
		}
		values.push(v);
	}
	const seed = values[0];
	return values.slice(1).map((v, i) => (v - i - seed) & 0x3f);
}

function sextetsToBytes(values: number[]): Uint8Array<ArrayBuffer> {
	if (values.length % 4 === 1) {
		throw new StratBoardDecodeError('base64', `Base64 の長さが不正です（${values.length} 文字）`);
	}
	const out = new Uint8Array(Math.floor((values.length * 6) / 8));
	let acc = 0;
	let bits = 0;
	let n = 0;
	for (const v of values) {
		acc = ((acc << 6) | v) & 0xffffff;
		bits += 6;
		if (bits >= 8) {
			bits -= 8;
			out[n++] = (acc >> bits) & 0xff;
		}
	}
	return out;
}

// ---------------------------------------------------------------------------
// 5: CRC32 と展開後長の検証

const CRC_TABLE: Uint32Array = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

export function crc32(data: Uint8Array): number {
	let crc = 0xffffffff;
	for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

export interface ShareCodeContainer {
	/** zlib ストリーム（ヘッダ 78 9C から） */
	zlibData: Uint8Array<ArrayBuffer>;
	/** コンテナに記録された展開後のバイト長 */
	inflatedLength: number;
	crc: number;
}

/** 共有コードを難読化解除し、CRC32 を検証して zlib データを取り出す（展開はしない） */
export function decodeContainer(code: string): ShareCodeContainer {
	const m = WRAPPER.exec(code.trim());
	if (!m) {
		throw new StratBoardDecodeError('wrapper', '[stgy:a ... ] の形式ではありません');
	}
	const bytes = sextetsToBytes(deobfuscate(m[1]));
	if (bytes.length < 8) {
		throw new StratBoardDecodeError('base64', `データが短すぎます（${bytes.length} バイト）`);
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const crc = view.getUint32(0, true);
	const actual = crc32(bytes.subarray(4));
	if (crc !== actual) {
		throw new StratBoardDecodeError(
			'checksum',
			`CRC32 が一致しません（記録値 ${hex32(crc)} / 計算値 ${hex32(actual)}）`,
		);
	}
	return { zlibData: bytes.slice(6), inflatedLength: view.getUint16(4, true), crc };
}

function hex32(n: number): string {
	return `0x${n.toString(16).padStart(8, '0')}`;
}

// ---------------------------------------------------------------------------
// 6: zlib 展開

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
	if (typeof DecompressionStream === 'undefined') {
		throw new StratBoardDecodeError('inflate', 'この環境は DecompressionStream に対応していません');
	}
	try {
		const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
		return new Uint8Array(await new Response(stream).arrayBuffer());
	} catch (e) {
		throw new StratBoardDecodeError('inflate', `zlib の展開に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
	}
}

// ---------------------------------------------------------------------------
// 7: バイナリ解析
//
// 整数はすべてリトルエンディアン。実在コード 2 件の展開結果から確認した配置:
//
//   ヘッダ（24 バイト）
//     0x00 u32  形式バージョン（2）
//     0x04 u32  全体長 - 16
//     0x08      0 埋め（8 バイト）
//     0x10 u16  0
//     0x12 u32  全体長 - 28
//     0x16 u16  0
//   オブジェクト列（タグ u16 で始まる要素の並び）
//     tag 1  u16 長さ + UTF-8 タイトル（NUL で 4 バイト境界まで埋める）
//     tag 2  u16 種別 ID。1 個につきオブジェクト 1 件
//     tag 3  u16 長さ + UTF-8 文字列（同上）。直前のオブジェクト（テキスト）の文字列
//   属性セクション（tag u16 / 要素型 u16 / 要素数 u16 / データ）
//     要素型: 0 = 1 バイト, 1 = 2 バイト, 2 = 4 バイト（RGBA）, 3 = 4 バイト（i16 × 2）
//     tag 4  型 1  フラグ（u16）
//     tag 5  型 3  座標 x, y（i16、実値 × 10）
//     tag 6  型 1  角度（i16、度）
//     tag 7  型 0  サイズ（u8、%）
//     tag 8  型 2  色 R, G, B, 透明度（0〜100）
//     tag 10 型 1  パラメータ A（i16）
//     tag 11 型 1  パラメータ B（i16）
//     tag 12 型 1  パラメータ C（i16）
//     tag 3  型 1  要素数 1: 背景 ID（末尾 8 バイト）

const ELEMENT_SIZE: Readonly<Record<number, number>> = { 0: 1, 1: 2, 2: 4, 3: 4 };
const SECTION_ELEMENT_TYPE: Readonly<Record<number, number>> = { 3: 1, 4: 1, 5: 3, 6: 1, 7: 0, 8: 2, 10: 1, 11: 1, 12: 1 };
const HEADER_SIZE = 24;

function parseError(message: string, offset: number): StratBoardDecodeError {
	return new StratBoardDecodeError('parse', `${message}（オフセット 0x${offset.toString(16)}）`);
}

const utf8 = new TextDecoder('utf-8', { fatal: true });

export function parseBoardPayload(data: Uint8Array): StratBoard {
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
	const len = data.byteLength;
	if (len < HEADER_SIZE) throw parseError(`ヘッダより短いデータです（${len} バイト）`, 0);

	const version = view.getUint32(0, true);
	if (view.getUint32(0x04, true) !== len - 16) {
		throw parseError(`ヘッダの長さ（${view.getUint32(0x04, true)}）が全体長 - 16（${len - 16}）と一致しません`, 0x04);
	}
	if (view.getUint32(0x12, true) !== len - 28) {
		throw parseError(`ヘッダの長さ（${view.getUint32(0x12, true)}）が全体長 - 28（${len - 28}）と一致しません`, 0x12);
	}

	let pos = HEADER_SIZE;
	const need = (n: number) => {
		if (pos + n > len) throw parseError(`データが途中で終わっています（あと ${n} バイト必要）`, pos);
	};
	const readString = (): string => {
		need(4);
		const size = view.getUint16(pos + 2, true);
		need(4 + size);
		let end = pos + 4 + size;
		while (end > pos + 4 && data[end - 1] === 0) end--;
		let s: string;
		try {
			s = utf8.decode(data.subarray(pos + 4, end));
		} catch {
			throw parseError('文字列が UTF-8 として不正です', pos);
		}
		pos += 4 + size;
		return s;
	};

	// オブジェクト列
	let title = '';
	const objects: StratBoardObject[] = [];
	for (;;) {
		need(2);
		const tag = view.getUint16(pos, true);
		if (tag === 1) {
			title = readString();
		} else if (tag === 2) {
			need(4);
			objects.push({
				typeId: view.getUint16(pos + 2, true),
				x: 0,
				y: 0,
				angle: 0,
				size: 100,
				color: { r: 255, g: 255, b: 255, transparency: 0 },
				paramA: 0,
				paramB: 0,
				paramC: 0,
				flags: 0,
			});
			pos += 4;
		} else if (tag === 3) {
			const at = pos;
			const text = readString();
			const last = objects.at(-1);
			if (!last) throw parseError('オブジェクトより前に文字列があります', at);
			last.text = text;
		} else {
			break;
		}
	}

	// 属性セクション
	let backgroundId: number | undefined;
	while (pos < len) {
		need(6);
		const start = pos;
		const tag = view.getUint16(pos, true);
		const type = view.getUint16(pos + 2, true);
		const count = view.getUint16(pos + 4, true);
		const elemSize = ELEMENT_SIZE[type];
		if (elemSize === undefined) throw parseError(`未知の要素型 ${type}（tag ${tag}）`, start);
		const expectedType = SECTION_ELEMENT_TYPE[tag];
		if (expectedType === undefined) throw parseError(`未知のセクション tag ${tag}`, start);
		if (type !== expectedType) throw parseError(`tag ${tag} の要素型が ${type} です（想定 ${expectedType}）`, start);
		const expectedCount = tag === 3 ? 1 : objects.length;
		if (count !== expectedCount) {
			throw parseError(`tag ${tag} の要素数 ${count} がオブジェクト数 ${expectedCount} と一致しません`, start);
		}
		pos += 6;
		need(count * elemSize);
		const at = (i: number) => pos + i * elemSize;
		for (let i = 0; i < count; i++) {
			const o = objects[i];
			switch (tag) {
				case 3:
					backgroundId = view.getUint16(at(i), true);
					break;
				case 4:
					o.flags = view.getUint16(at(i), true);
					break;
				case 5:
					o.x = view.getInt16(at(i), true) / 10;
					o.y = view.getInt16(at(i) + 2, true) / 10;
					break;
				case 6:
					o.angle = view.getInt16(at(i), true);
					break;
				case 7:
					o.size = view.getUint8(at(i));
					break;
				case 8:
					o.color = {
						r: view.getUint8(at(i)),
						g: view.getUint8(at(i) + 1),
						b: view.getUint8(at(i) + 2),
						transparency: view.getUint8(at(i) + 3),
					};
					break;
				case 10:
					o.paramA = view.getInt16(at(i), true);
					break;
				case 11:
					o.paramB = view.getInt16(at(i), true);
					break;
				case 12:
					o.paramC = view.getInt16(at(i), true);
					break;
			}
		}
		pos += count * elemSize;
		// 1 バイト要素のセクションは 2 バイト境界まで埋められている想定（実例では未確認）
		if (pos % 2 === 1) pos++;
	}
	if (pos !== len) throw parseError('セクションの終端がデータ長と一致しません', pos);
	if (backgroundId === undefined) throw parseError('背景 ID（tag 3 セクション）がありません', pos);

	return { version, title, backgroundId, objects };
}

// ---------------------------------------------------------------------------

/** 共有コード文字列をデコードしてボードの内容を返す。失敗時は StratBoardDecodeError を投げる */
export async function decodeShareCode(code: string): Promise<StratBoard> {
	const container = decodeContainer(code);
	const payload = await inflate(container.zlibData);
	if (payload.byteLength !== container.inflatedLength) {
		throw new StratBoardDecodeError(
			'length',
			`展開後の長さ ${payload.byteLength} が記録値 ${container.inflatedLength} と一致しません`,
		);
	}
	return parseBoardPayload(payload);
}
