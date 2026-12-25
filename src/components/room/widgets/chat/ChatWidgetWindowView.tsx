import { GetSessionDataManager, RoomObjectType } from '@octane/renderer';
import { useVirtualizer } from '@tanstack/react-virtual';
import { type FC, type UIEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatEntryType, LocalizeText, localizeWithFallback } from '../../../../api';
import { isNotificationChatStyle } from '../../../../api/room/widgets/NotificationChatStyles';
import { DraggableWindowPosition, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { HtmlContent } from '../../../../common/HtmlContent';
import { useChatHistory, useChatWindow, useOnClickChat } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useRoom } from '../../../../hooks/rooms';
import { HandheldChatWidgetWindowView } from './HandheldChatWidgetWindowView';

const BOTTOM_SCROLL_THRESHOLD = 20;
const ESTIMATED_ROW_HEIGHT = 30;

export const ChatWidgetWindowView: FC = () => {
    const contentRef = useRef<HTMLDivElement>(null);
    const lastScrollTop = useRef(0);
    const [isAutoScrollEnabled, setIsAutoScrollEnabled] = useState(true);
    const [hidePets, setHidePets] = useState(false);
    const [hideAvatars, setHideAvatars] = useState(false);
    const [hideBalloons, setHideBalloons] = useState(false);
    const [search, setSearch] = useState('');
    const { chatHistory = [], clearChatHistory = null } = useChatHistory('chatHistory', 'clearChatHistory');
    const [, setChatWindowEnabled] = useChatWindow();
    const { roomSession = null } = useRoom('roomSession');
    const { onClickChat } = useOnClickChat();
    const ownUserId = GetSessionDataManager()?.userId || -1;
    const isHandheld = useIsHandheld();

    const roomChatHistory = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return chatHistory.filter((chat) => {
            if (chat.type !== ChatEntryType.TYPE_CHAT) return false;
            if (chat.roomId !== roomSession?.roomId) return false;
            if (hidePets && chat.entityType === RoomObjectType.PET) return false;

            if (!normalizedSearch.length) return true;

            return `${chat.name} ${chat.message || ''} ${chat.originalMessage || ''} ${chat.translatedMessage || ''}`.toLowerCase().includes(normalizedSearch);
        });
    }, [chatHistory, roomSession?.roomId, hidePets, search]);

    const isAtBottom = useCallback((element: HTMLDivElement) => {
        const distanceToBottom = element.scrollHeight - element.clientHeight - element.scrollTop;

        return distanceToBottom <= BOTTOM_SCROLL_THRESHOLD;
    }, []);

    // Up to a thousand rows of bubbles and avatars: only the visible ones are in the DOM.
    const virtualizer = useVirtualizer({
        count: roomChatHistory.length,
        overscan: 8,
        getScrollElement: () => contentRef.current,
        estimateSize: () => ESTIMATED_ROW_HEIGHT,
        getItemKey: (index) => `${roomChatHistory[index].timestamp}-${roomChatHistory[index].id}`
    });

    const scrollToLatest = useCallback(() => {
        if (!roomChatHistory.length) return;

        virtualizer.scrollToIndex(roomChatHistory.length - 1, { align: 'end' });
    }, [virtualizer, roomChatHistory.length]);

    const onScroll = useCallback(
        (event: UIEvent<HTMLDivElement>) => {
            const element = event.currentTarget;
            const atBottom = isAtBottom(element);
            const isScrollingUp = element.scrollTop < lastScrollTop.current;

            lastScrollTop.current = element.scrollTop;

            if (atBottom) {
                if (!isAutoScrollEnabled) setIsAutoScrollEnabled(true);

                return;
            }

            if (isAutoScrollEnabled && isScrollingUp) setIsAutoScrollEnabled(false);
        },
        [isAtBottom, isAutoScrollEnabled]
    );

    useEffect(() => {
        if (!contentRef.current || !isAutoScrollEnabled) return;

        scrollToLatest();
    }, [roomChatHistory.length, isAutoScrollEnabled, scrollToLatest]);

    const rows = (
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((virtualRow) => {
                const chat = roomChatHistory[virtualRow.index];
                const isOwnMessage = chat.webId === ownUserId;
                // Padding, not margin: the measured height must include the gap between rows.
                const rowClassName = `absolute left-0 w-full pb-1 flex items-start gap-1 wrap-break-word ${isOwnMessage ? 'justify-end' : ''}`;
                const isNotice = isNotificationChatStyle(chat.style);
                const messageClassName = `message${chat.chatType === 1 && !isNotice ? ' italic text-[#595959]' : ''}${chat.chatType === 2 ? ' font-bold' : ''}`;

                return (
                    // `top`, not a transform: a transform would give each row its own stacking context and
                    // change how an avatar overlapping the row above is painted.
                    <div
                        key={virtualRow.key}
                        ref={virtualizer.measureElement}
                        className={rowClassName}
                        data-index={virtualRow.index}
                        style={{ top: virtualRow.start }}
                    >
                        {hideBalloons && !hideAvatars && (
                            <div
                                className={`w-16.25 h-13.75 shrink-0 -mt-4.5 rounded-sm bg-no-repeat bg-center scale-70 ${isOwnMessage ? 'order-2' : ''}`}
                                style={chat.imageUrl ? { backgroundImage: `url(${chat.imageUrl})` } : undefined}
                            />
                        )}
                        {hideBalloons && (
                            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the links in the message are the controls; the element only hands their clicks to the confirm
                            <div onClick={onClickChat}>
                                {!isNotice && <b>{`${chat.name}: `}</b>}
                                {!chat.showTranslation && <HtmlContent html={chat.message} policy="text" render={<span className={messageClassName} />} />}
                                {chat.showTranslation && (
                                    <div className="mt-0.5 flex flex-col gap-0.5">
                                        <div className="flex items-start gap-1 leading-[1.15]">
                                            <span className="inline-block min-w-13 font-bold opacity-75">
                                                {localizeWithFallback('octane.room.original', 'original:')}
                                            </span>
                                            <HtmlContent
                                                html={chat.originalMessage || chat.message || ''}
                                                policy="text"
                                                render={<span className={messageClassName} />}
                                            />
                                        </div>
                                        <div className="flex items-start gap-1 leading-[1.15]">
                                            <span className="inline-block min-w-13 font-bold opacity-75">
                                                {localizeWithFallback('octane.room.translate', 'translate:')}
                                            </span>
                                            <HtmlContent
                                                html={chat.translatedMessage || chat.message || ''}
                                                policy="text"
                                                render={<span className={messageClassName} />}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        {!hideBalloons && (
                            <div className="bubble-container relative inline-flex items-start">
                                {chat.style === 0 && (
                                    <div
                                        className="absolute -top-px left-px w-7.5 h-[calc(100%-0.5px)] rounded-[7px] z-1"
                                        style={{ backgroundColor: chat.color }}
                                    />
                                )}
                                <div
                                    className={`chat-bubble bubble-${chat.style} type-${chat.chatType} relative z-1 wrap-break-word text-[14px]`}
                                    style={{ maxWidth: '100%' }}
                                >
                                    <div className="user-container flex items-center justify-center h-full max-h-6 overflow-hidden">
                                        {!hideAvatars && chat.imageUrl && chat.imageUrl.length > 0 && (
                                            <div
                                                className={`user-image absolute -top-3.75 w-11.25 h-16.25 bg-no-repeat bg-center ${isOwnMessage ? 'right-[-9.25px]' : 'left-[-9.25px]'}`}
                                                style={{ backgroundImage: `url(${chat.imageUrl})` }}
                                            />
                                        )}
                                    </div>
                                    <div
                                        className={`chat-content py-1.25 px-1.5 leading-none min-h-6.25 ${!hideAvatars ? (isOwnMessage ? 'mr-6.75' : 'ml-6.75') : ''}`}
                                    >
                                        {!isNotice && <b className="username">{`${chat.name}: `}</b>}
                                        {!chat.showTranslation && (
                                            <HtmlContent
                                                html={`${chat.message}`}
                                                policy="text"
                                                render={
                                                    // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the links in the message are the controls; the element only hands their clicks to the confirm
                                                    <span className={messageClassName} onClick={onClickChat} />
                                                }
                                            />
                                        )}
                                        {chat.showTranslation && (
                                            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the links in the message are the controls; the element only hands their clicks to the confirm
                                            <div className="mt-0.5 flex flex-col gap-0.5" onClick={onClickChat}>
                                                <div className="flex items-start gap-1 leading-[1.1]">
                                                    <span className="inline-block min-w-13 font-bold" style={{ opacity: 0.75 }}>
                                                        {localizeWithFallback('octane.room.original', 'original:')}
                                                    </span>
                                                    <HtmlContent
                                                        html={`${chat.originalMessage || chat.message || ''}`}
                                                        policy="text"
                                                        render={<span className={messageClassName} />}
                                                    />
                                                </div>
                                                <div className="flex items-start gap-1 leading-[1.1]">
                                                    <span className="inline-block min-w-13 font-bold" style={{ opacity: 0.75 }}>
                                                        {localizeWithFallback('octane.room.translate', 'translate:')}
                                                    </span>
                                                    <HtmlContent
                                                        html={`${chat.translatedMessage || chat.message || ''}`}
                                                        policy="text"
                                                        render={<span className={messageClassName} />}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
    const closeWindow = () => {
        setChatWindowEnabled(false);

        if (clearChatHistory) clearChatHistory();
    };
    const goToLatest = () => {
        setIsAutoScrollEnabled(true);
        scrollToLatest();
    };

    // A phone gets a panel at the top of the room with the same filters, rows and scrolling (HandheldChatWidgetWindowView).
    if (isHandheld)
        return (
            <HandheldChatWidgetWindowView
                hideAvatars={hideAvatars}
                hideBalloons={hideBalloons}
                hidePets={hidePets}
                listRef={contentRef}
                search={search}
                showLatest={!isAutoScrollEnabled}
                title={localizeWithFallback('octane.room.chat_window', 'Chat window')}
                onClear={() => {
                    if (clearChatHistory) clearChatHistory();
                }}
                onClose={closeWindow}
                onHideAvatarsChange={setHideAvatars}
                onHidePetsChange={setHidePets}
                onLatest={goToLatest}
                onScroll={onScroll}
                onSearchChange={setSearch}
                onToggleBalloons={() => setHideBalloons((value) => !value)}
            >
                {rows}
            </HandheldChatWidgetWindowView>
        );

    return (
        <OctaneCardView
            className="w-115 h-60"
            disableDrag={false}
            style={{ pointerEvents: 'auto' }}
            theme="primary-slim"
            uniqueKey="chat-widget-window"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <OctaneCardHeaderView
                headerText={localizeWithFallback('octane.room.chat_window', 'Chat window')}
                onCloseClick={() => {
                    setChatWindowEnabled(false);

                    if (clearChatHistory) clearChatHistory();
                }}
            />
            <OctaneCardContentView className="bg-[#f2f2f2] relative" overflow="hidden">
                <div className="flex items-center gap-2 px-2 py-1 border-b border-black/20 bg-white/40 text-black text-[11px]">
                    <label className="flex items-center gap-1 cursor-pointer select-none">
                        <Checkbox checked={hidePets} onCheckedChange={(nextChecked) => setHidePets(nextChecked)} />
                        <span>{LocalizeText('widget.room.chat.hide_pets')}</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer select-none">
                        <Checkbox checked={hideAvatars} onCheckedChange={(nextChecked) => setHideAvatars(nextChecked)} />
                        <span>{LocalizeText('widget.room.chat.hide_avatars')}</span>
                    </label>
                    <BaseButton
                        className="ml-auto px-1 py-0.5 rounded border border-black/30 bg-white/70 text-[11px] text-black hover:bg-white"
                        onClick={() => setHideBalloons((value) => !value)}
                        type="button"
                    >
                        {hideBalloons ? LocalizeText('widget.room.chat.show_balloon') : LocalizeText('widget.room.chat.hide_balloon')}
                    </BaseButton>
                    <BaseButton
                        className="px-1 py-0.5 rounded border border-black/30 bg-white/70 text-[11px] text-black hover:bg-white"
                        onClick={() => {
                            if (clearChatHistory) clearChatHistory();
                        }}
                        type="button"
                    >
                        {LocalizeText('widget.room.chat.clear_history')}
                    </BaseButton>
                    <div>
                        <input
                            className="h-5 px-1 rounded border border-black/30 bg-white/70 text-[11px] text-black"
                            placeholder={localizeWithFallback('octane.room.search', 'Search')}
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>
                </div>
                <div ref={contentRef} className="h-[calc(100%-31px)] overflow-y-auto px-2 py-1 text-black text-[13px] leading-4" onScroll={onScroll}>
                    {rows}
                </div>
                {!isAutoScrollEnabled && (
                    <BaseButton
                        className="absolute bottom-2 right-2 px-2 py-1 text-white text-[11px] rounded bg-black/45 hover:bg-black/60"
                        onClick={() => {
                            setIsAutoScrollEnabled(true);
                            scrollToLatest();
                        }}
                        type="button"
                    >
                        Go to latest message
                    </BaseButton>
                )}
            </OctaneCardContentView>
        </OctaneCardView>
    );
};
