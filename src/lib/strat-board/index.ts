export {
	crc32,
	decodeContainer,
	decodeShareCode,
	isObjectVisible,
	OBJECT_FLAGS,
	parseBoardPayload,
	StratBoardDecodeError,
	type DecodeStage,
	type ShareCodeContainer,
	type StratBoard,
	type StratBoardColor,
	type StratBoardObject,
} from './decode.ts';
export { backgroundName, BACKGROUND_NAMES, OBJECT_TYPE_NAMES, objectTypeName } from './object-types.ts';
export {
	BOARD_HEIGHT,
	BOARD_WIDTH,
	boardCaption,
	renderBoardSvg,
	transparencyToOpacity,
	type BoardCaption,
	type RenderOptions,
} from './render.ts';
