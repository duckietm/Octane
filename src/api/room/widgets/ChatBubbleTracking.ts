/** Where the room picture stands on the screen: its horizontal offset and its scale, negative while it is mirrored. */
export interface ChatRoomStage {
    offsetX: number;
    scale: number;
}

/** AIR PooledChatBubble keeps the pointer this far from the bubble's left and right end. */
const POINTER_LEFT_MARGIN = 28;
const POINTER_RIGHT_MARGIN = 15;

/** The room picture of a rendering canvas, or null while there is none. */
export const readChatRoomStage = (canvas: { screenOffsetX: number; scale: number; isFlipped?: boolean } | null | undefined): ChatRoomStage | null => {
    if (!canvas?.scale) return null;

    return { offsetX: canvas.screenOffsetX, scale: canvas.isFlipped ? -canvas.scale : canvas.scale };
};

export const isSameChatRoomStage = (first: ChatRoomStage | null, second: ChatRoomStage | null): boolean =>
    first === second || (!!first && !!second && first.offsetX === second.offsetX && first.scale === second.scale);

/** The screen x of a point of the room after the picture moved, zoomed or was mirrored. */
export const moveWithChatRoomStage = (x: number, from: ChatRoomStage, to: ChatRoomStage): number => to.offsetX + (x - from.offsetX) * (to.scale / from.scale);

/** Where the pointer stands inside a bubble so it points at its speaker, never past the bubble's ends. */
export const chatPointerLeft = (speakerX: number, bubbleLeft: number, bubbleWidth: number): number =>
    Math.round(Math.max(POINTER_LEFT_MARGIN, Math.min(bubbleWidth - POINTER_RIGHT_MARGIN, speakerX - bubbleLeft)));

export interface ChatBubbleBounds {
    left: number;
    right: number;
}

/** AIR keeps line-by-line bubbles between its left panel and the tools at the right; a phone has neither. */
export const lineByLineBounds = (stageWidth: number, isHandheld: boolean): ChatBubbleBounds =>
    isHandheld ? { left: 8, right: stageWidth - 8 } : { left: 85, right: stageWidth - 190 };
