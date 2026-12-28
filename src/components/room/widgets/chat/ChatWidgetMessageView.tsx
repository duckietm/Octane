import { GetRoomEngine, RoomChatSettings, RoomObjectCategory } from '@octane/renderer';
import { type CSSProperties, type FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ChatBubbleMessage, GetConfigurationValue, GetServerMentionAliases, localizeWithFallback } from '../../../../api';
import { ChatMessageTypeEnum } from '../../../../api/room/widgets/ChatMessageTypeEnum';
import { isAnonymousChatStyle, isSystemChatStyle } from '../../../../api/room/widgets/ChatStyleTraits';
import { isNotificationChatStyle } from '../../../../api/room/widgets/NotificationChatStyles';
import { getSpeechIndicatorColor } from '../../../../api/wired/WiredSpeechVisibility';
import { UserIdentityView } from '../../../../common';
import { HtmlContent } from '../../../../common/HtmlContent';
import { useOnClickChat } from '../../../../hooks';
import { useUserDataSnapshot } from '../../../../hooks/session/useSessionSnapshots';
import { CHAT_TEXT_SIZE_EVENT, CHAT_TEXT_SIZE_PIXELS, type ChatTextSize, getStoredChatTextSize } from '../chat-input/chatTextSize';
import { ChatNativeContent } from './ChatNativeContent';
import { markMultiline, measureBubbleVisualOffsets, STAFF_CHAT_STYLE } from './chatBubbleMetrics';
import { highlightMentions } from './highlightMentions';

const twoDigits = (value: number): string => value.toString().padStart(2, '0');

/** The time a bubble shows on hover: hours, minutes and seconds on 24 hours, in the viewer's own time zone. */
export const formatChatTime = (timestamp: number): string => {
    const date = new Date(timestamp);

    return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}:${twoDigits(date.getSeconds())}`;
};

interface ChatWidgetMessageViewProps {
    chat: ChatBubbleMessage;
    makeRoom: (chat: ChatBubbleMessage) => void;
    bubbleWidth?: number;
    showPointer?: boolean;
    /** 'history' draws the same bubble in the chat history list: in the flow, not placed over the room. */
    layout?: 'room' | 'history';
    /** What a click does in the history; over the room it selects the speaker. */
    onSelect?: () => void;
}

const ChatWidgetMessageViewBase: FC<ChatWidgetMessageViewProps> = ({
    chat = null,
    makeRoom = null,
    bubbleWidth = RoomChatSettings.CHAT_BUBBLE_WIDTH_NORMAL,
    showPointer = true,
    layout = 'room',
    onSelect = null
}) => {
    const inHistory = layout === 'history';
    const isNotice = isNotificationChatStyle(chat.styleId);
    const hideUsername = chat.hideUsername || isNotice;
    const isAnonymous = isAnonymousChatStyle(chat.styleId);
    /* AIR: whatever is not said or shouted is in italics and faded, name included. */
    const isAside = !isAnonymous && chat.type !== ChatMessageTypeEnum.CHAT_DEFAULT && chat.type !== ChatMessageTypeEnum.CHAT_SHOUT;
    const isClipped = !isSystemChatStyle(chat.styleId) && !chat.showTranslation;
    const [isVisible, setIsVisible] = useState(false);
    const [chatTextSize, setChatTextSize] = useState<ChatTextSize>(() => chat?.textSize ?? getStoredChatTextSize());
    const elementRef = useRef<HTMLDivElement>(null);
    const makeRoomRef = useRef(makeRoom);
    const { onClickChat } = useOnClickChat();
    const { userName: ownUsername = '' } = useUserDataSnapshot();

    const mentionsHighlightOn = GetConfigurationValue<boolean>('mentions_ui.enabled', true);

    const highlight = useCallback(
        (html: string): string => (mentionsHighlightOn ? highlightMentions(html, ownUsername, GetServerMentionAliases() ?? undefined) : html),
        [mentionsHighlightOn, ownUsername]
    );

    const formattedText = useMemo(() => highlight(`${chat.formattedText}`), [chat.formattedText, highlight]);
    const originalFormattedText = useMemo(
        () => highlight(`${chat.originalFormattedText || chat.formattedText}`),
        [chat.originalFormattedText, chat.formattedText, highlight]
    );
    const translatedFormattedText = useMemo(
        () => highlight(`${chat.translatedFormattedText || chat.formattedText}`),
        [chat.translatedFormattedText, chat.formattedText, highlight]
    );

    const getBubbleWidth = useMemo(() => {
        // AIR ChatBubbleFactory.getHistoryLineEntry asks for NORMAL (350) and ChatBubble keeps 15px of it back.
        if (inHistory) return 'max-w-83.75';

        switch (bubbleWidth) {
            case RoomChatSettings.CHAT_BUBBLE_WIDTH_NORMAL:
                return 'max-w-87.5';
            case RoomChatSettings.CHAT_BUBBLE_WIDTH_THIN:
                return 'max-w-60';
            case RoomChatSettings.CHAT_BUBBLE_WIDTH_WIDE:
                return 'max-w-500';
            default:
                return 'max-w-87.5';
        }
    }, [bubbleWidth, inHistory]);

    useEffect(() => {
        const element = elementRef.current;
        if (!element) return;

        if (chat.styleId === STAFF_CHAT_STYLE) markMultiline(element);

        if (inHistory) {
            setIsVisible(true);
            return;
        }

        const previousWidth = chat.width;
        const previousHeight = chat.height;
        const { offsetWidth: width, offsetHeight: height } = element;
        const visualOffsets = measureBubbleVisualOffsets(element);

        chat.width = width;
        chat.height = height;
        chat.visualOffsetTop = visualOffsets.top;
        chat.visualOffsetBottom = visualOffsets.bottom;
        chat.elementRef = element;
        chat.pointerRef = element.querySelector<HTMLElement>('.pointer');

        // Positions are written after every bubble of this commit has measured itself (placeLater), so a crowd
        // speaking at once costs one layout, not one per bubble.
        if (!chat.left && !chat.top) {
            chat.placeLater(chat.location.x - width / 2, element.parentElement.offsetHeight);
        } else if (previousWidth && previousWidth !== width) {
            chat.placeLater(chat.left + (previousWidth - width) / 2, chat.top);
        }

        // Measured: the bubble asks for room and shows in the same pass. It used to take a pass of its own to
        // become "ready" first, a third render of every bubble, which a crowd speaking at once paid for in one go.
        if (!isVisible) {
            if (makeRoom) makeRoom(chat);
            setIsVisible(true);
            return;
        }

        if ((previousWidth !== width || previousHeight !== height) && makeRoom) makeRoom(chat);
    }, [
        chat,
        chat.formattedText,
        chat.originalFormattedText,
        chat.showTranslation,
        chat.translatedFormattedText,
        chatTextSize,
        isVisible,
        makeRoom,
        showPointer,
        inHistory
    ]);

    useEffect(() => {
        // A message that captured its own size keeps it for life, so changing the
        // setting never resizes bubbles that are already on screen and the size
        // survives an unmount/remount.
        if (chat?.textSize) return;

        const onChatTextSizeChange = (event: Event) => {
            setChatTextSize((event as CustomEvent<ChatTextSize>).detail || getStoredChatTextSize());
        };

        window.addEventListener(CHAT_TEXT_SIZE_EVENT, onChatTextSizeChange);

        return () => window.removeEventListener(CHAT_TEXT_SIZE_EVENT, onChatTextSizeChange);
    }, [chat?.textSize]);

    useEffect(() => {
        makeRoomRef.current = makeRoom;
    }, [makeRoom]);

    useEffect(() => {
        const element = elementRef.current;

        if (!element || inHistory || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(() => {
            if (chat.styleId === STAFF_CHAT_STYLE) markMultiline(element);

            const { offsetWidth: width, offsetHeight: height } = element;

            if (width === chat.width && height === chat.height) return;

            if (chat.width && chat.width !== width) chat.left += (chat.width - width) / 2;

            const visualOffsets = measureBubbleVisualOffsets(element);

            chat.width = width;
            chat.height = height;
            chat.visualOffsetTop = visualOffsets.top;
            chat.visualOffsetBottom = visualOffsets.bottom;

            if (makeRoomRef.current) makeRoomRef.current(chat);
        });

        observer.observe(element);

        return () => observer.disconnect();
    }, [chat, inHistory]);

    useEffect(() => {
        return () => {
            chat.elementRef = null;
            chat.pointerRef = null;
        };
    }, [chat]);

    const isTinted = chat.styleId === 0 && !!chat.color;
    const speechIndicatorColor = getSpeechIndicatorColor(chat.speechIndicatorColor);
    const messageClassName = `message wrap-break-word${chat.type === 2 ? ' font-bold' : ''}`;

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a click on a bubble selects its speaker in the room, the pointer's shortcut for a click on the avatar
        <div
            ref={elementRef}
            className={`bubble-container chat-text-size ${inHistory ? 'octane-chat-history-bubble relative' : 'newbubblehe absolute'} ${isVisible ? 'visible' : 'invisible'} w-max select-none pointer-events-auto`}
            style={{ '--chat-text-size': `${CHAT_TEXT_SIZE_PIXELS[chatTextSize]}px` } as CSSProperties}
            onClick={() => {
                if (isNotice) return;

                if (inHistory) onSelect?.();
                else GetRoomEngine().selectRoomObject(chat.roomId, chat.senderId, RoomObjectCategory.UNIT);
            }}
        >
            {isTinted && <div className="octane-chat-tint" style={{ backgroundColor: chat.color }} />}
            <div
                className={`chat-bubble bubble-${chat.styleId}${isTinted ? ' is-tinted' : ''}${chat.soundboard ? ' is-soundboard' : ''}${isAside ? ' is-aside' : ''}${isClipped ? ' is-clipped' : ''} type-${chat.type} ${getBubbleWidth} relative z-1 wrap-break-word min-h-6.5`}
            >
                {speechIndicatorColor && (
                    // Wired speech visibility (AIR SpeechVisibilityIndicator): only some users see this message.
                    <i
                        aria-hidden
                        className="octane-speech-indicator"
                        data-testid="chat-speech-indicator"
                        style={{ '--speech-indicator-color': speechIndicatorColor } as CSSProperties}
                    />
                )}
                <div className="user-container flex items-center justify-center h-full max-h-6 overflow-hidden">
                    {chat.imageUrl && chat.imageUrl.length > 0 && (
                        <div
                            className="user-image absolute -top-3.75 left-[-9.25px] w-11.25 h-16.25 bg-no-repeat bg-center"
                            style={{ backgroundImage: `url(${chat.imageUrl})` }}
                        />
                    )}
                </div>
                <div className="chat-content py-1.25 px-1.5 ml-6.75 leading-none min-h-6.25">
                    {!chat.showTranslation && (
                        <ChatNativeContent
                            measureKey={`${chat.username}|${hideUsername}|${chat.type}|${chat.styleId}|${chatTextSize}|${bubbleWidth}|${formattedText}`}
                        >
                            {!hideUsername && (
                                <UserIdentityView
                                    className="mr-1 align-middle"
                                    displayOrder={chat.displayOrder}
                                    iconClassName="inline-block w-auto h-auto align-[-1px]"
                                    nameClassName="username font-bold"
                                    nickIcon={chat.nickIcon}
                                    prefixClassName=""
                                    prefixColor={chat.prefixColor}
                                    prefixEffect={chat.prefixEffect}
                                    prefixFont={chat.prefixFont}
                                    prefixIcon={chat.prefixIcon}
                                    prefixText={chat.prefixText}
                                    showColon={true}
                                    username={chat.username}
                                />
                            )}
                            <HtmlContent
                                html={formattedText}
                                policy="formatted"
                                render={
                                    // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the links in the message are the controls; the element only hands their clicks to the confirm
                                    <span className={`${messageClassName} align-middle`} onClick={onClickChat} />
                                }
                            />
                        </ChatNativeContent>
                    )}
                    {chat.showTranslation && !hideUsername && (
                        <UserIdentityView
                            className="mr-1 align-middle"
                            displayOrder={chat.displayOrder}
                            iconClassName="inline-block w-auto h-auto align-[-1px]"
                            nameClassName="username font-bold"
                            nickIcon={chat.nickIcon}
                            prefixClassName=""
                            prefixColor={chat.prefixColor}
                            prefixEffect={chat.prefixEffect}
                            prefixFont={chat.prefixFont}
                            prefixIcon={chat.prefixIcon}
                            prefixText={chat.prefixText}
                            showColon={true}
                            username={chat.username}
                        />
                    )}
                    {chat.showTranslation && (
                        // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the links in the message are the controls; the element only hands their clicks to the confirm
                        <div className="mt-0.5 flex flex-col gap-0.5" onClick={onClickChat}>
                            <div className="flex items-start gap-1 leading-[1.1]">
                                <span className="inline-block min-w-13 font-bold" style={{ opacity: 0.75 }}>
                                    {localizeWithFallback('octane.room.original', 'original:')}
                                </span>
                                <HtmlContent html={originalFormattedText} policy="formatted" render={<span className={messageClassName} />} />
                            </div>
                            <div className="flex items-start gap-1 leading-[1.1]">
                                <span className="inline-block min-w-13 font-bold" style={{ opacity: 0.75 }}>
                                    {localizeWithFallback('octane.room.translate', 'translate:')}
                                </span>
                                <HtmlContent html={translatedFormattedText} policy="formatted" render={<span className={messageClassName} />} />
                            </div>
                        </div>
                    )}
                </div>
                {showPointer && !isAnonymous && (
                    <div className="pointer absolute translate-x-[-50%] w-2.25 h-1.5 -bottom-1.25" style={{ left: 'var(--chat-pointer-x, 50%)' }} />
                )}
            </div>
            {!inHistory && <span className="chat-bubble-time">{formatChatTime(chat.receivedAt)}</span>}
        </div>
    );
};

/** Memoized: a new chat line re-renders only its own bubble. A change to a bubble arrives as a new chat object. */
export const ChatWidgetMessageView = memo(ChatWidgetMessageViewBase);
