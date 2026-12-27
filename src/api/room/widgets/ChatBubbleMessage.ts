import type { ChatTextSize } from '../../../components/room/widgets/chat-input/chatTextSize';
import type { ChatBubbleBounds, ChatRoomStage } from './ChatBubbleTracking';

const pendingPlacements = new Set<ChatBubbleMessage>();

const flushPlacements = (): void => {
    const bubbles = [...pendingPlacements];

    pendingPlacements.clear();

    // The setters write the element's style; a bubble that left in the meantime has no element any more.
    for (const bubble of bubbles) {
        // biome-ignore lint/correctness/noSelfAssign: assigning through the setter is what re-applies the style.
        bubble.left = bubble.left;
        // biome-ignore lint/correctness/noSelfAssign: assigning through the setter is what re-applies the style.
        bubble.top = bubble.top;
    }
};

export class ChatBubbleMessage {
    public static BUBBLE_COUNTER: number = 0;

    public id: number = -1;
    public width: number = 0;
    public height: number = 0;
    public visualOffsetTop: number = 0;
    public visualOffsetBottom: number = 0;
    public elementRef: HTMLDivElement = null;
    /** The pointer under the bubble, or null for a bubble without a speaker. */
    public pointerRef: HTMLElement = null;
    /** Where the room picture stood when `left` and `location` were last right (useChatBubbleTracking). */
    public stage: ChatRoomStage = null;
    public skipMovement: boolean = false;
    public prefixText: string = '';
    public prefixColor: string = '';
    public prefixIcon: string = '';
    public prefixEffect: string = '';
    public prefixFont: string = '';
    public nickIcon: string = '';
    public displayOrder: string = 'icon-prefix-name';
    /** -1 follows the room setting; a wired message may ask for 0 wide, 1 normal or 2 thin. */
    public bubbleWidthOverride: number = -1;
    /** A wired bot may speak without its name: the bubble keeps its face and pointer but drops the name. */
    public hideUsername: boolean = false;
    /** Wired speech visibility: the indicator colour (0-8) of a message only some users see; -1 draws none. */
    public speechIndicatorColor: number = -1;
    /** A soundboard play told in room chat: the system bubble with the soundboard badge. */
    public soundboard: boolean = false;
    // The chat text size when the message arrived. A bubble keeps it for life, so
    // changing the setting never resizes bubbles already on screen.
    public textSize: ChatTextSize = null;
    public originalText: string = '';
    public originalFormattedText: string = '';
    public translatedText: string = '';
    public translatedFormattedText: string = '';
    public showTranslation: boolean = false;
    public translationDetectedLanguage: string = '';
    public translationTargetLanguage: string = '';
    /** When the client received the message: the chat packets carry no time of their own. */
    public receivedAt: number = Date.now();

    private _top: number = 0;
    private _left: number = 0;
    private _bounds: ChatBubbleBounds = null;

    constructor(
        public senderId: number = -1,
        public senderCategory: number = -1,
        public roomId: number = -1,
        public text: string = '',
        public formattedText: string = '',
        public username: string = '',
        public location: { x: number; y: number } = null,
        public type: number = 0,
        public styleId: number = 0,
        public imageUrl: string = null,
        public color: string = null
    ) {
        this.id = ++ChatBubbleMessage.BUBBLE_COUNTER;
        this.originalText = text;
        this.originalFormattedText = formattedText;
    }

    public get top(): number {
        return this._top;
    }

    public set top(value: number) {
        this._top = value;

        if (this.elementRef) this.elementRef.style.top = `${this._top}px`;
    }

    public get left(): number {
        return this._left;
    }

    public set left(value: number) {
        this._left = value;

        if (this.elementRef) this.elementRef.style.left = `${this.drawnLeft}px`;
    }

    /** Where the bubble is drawn: `left`, kept inside the bounds of line-by-line chat. The left bound wins. */
    public get drawnLeft(): number {
        if (!this._bounds) return this._left;

        return Math.max(this._bounds.left, Math.min(this._bounds.right - this.width, this._left));
    }

    /** Keeps the drawn bubble between two screen positions; null lets it stand anywhere. */
    public setBounds(bounds: ChatBubbleBounds): void {
        this._bounds = bounds;

        if (!this.elementRef || pendingPlacements.has(this)) return;

        const left = `${this.drawnLeft}px`;

        if (this.elementRef.style.left !== left) this.elementRef.style.left = left;
    }

    /**
     * Moves the bubble, writing the position to its element together with every other bubble placed in the same
     * turn. A crowd speaking at once mounts dozens of bubbles in one go, each measuring itself: written at once,
     * every position made the next bubble's measurement lay the page out again.
     */
    public placeLater(left: number, top: number): void {
        this._left = left;
        this._top = top;

        if (!pendingPlacements.size) queueMicrotask(flushPlacements);

        pendingPlacements.add(this);
    }
}
