import { AddLinkEventTracker, GetSessionDataManager, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import { ChatEntryType, type IChatEntry, LocalizeText, localizeWithFallback } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import { useChatHistory, useIgnoredUsersSnapshot, useNotificationActions, useUserDataSnapshot } from '../../hooks';
import { useHandheldKeyboardInset, useHandheldLayout } from '../../hooks/handheld/useHandheldLayout';
import { selectCinematicControlled, useWiredCinematicStore } from '../../hooks/wired/wiredCinematicStore';
import { ChatHistoryBubbleView } from './ChatHistoryBubbleView';
import { HandheldChatHistoryView } from './HandheldChatHistoryView';

/**
 * AIR ChatHistoryScrollView.setIgnoreTarget: the ignore cross is offered on a line of another player who is not
 * ignored yet. Lines restored without a player id (webId below 1) and the user's own lines get none.
 */
export const canIgnoreFromHistory = (entry: Pick<IChatEntry, 'type' | 'webId'>, ownUserId: number, ignoredUserIds: ReadonlyArray<number>): boolean =>
    entry.type === ChatEntryType.TYPE_CHAT && entry.webId > 0 && entry.webId !== ownUserId && !ignoredUserIds.includes(entry.webId);

export const ChatHistoryView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const { chatHistory = [] } = useChatHistory('chatHistory');
    const ignoredUserIds = useIgnoredUsersSnapshot();
    const { userId: ownUserId } = useUserDataSnapshot();
    const { showConfirm = null } = useNotificationActions();
    const elementRef = useRef<HTMLDivElement>(null);
    const prevChatLength = useRef<number>(0);
    const handheldLayout = useHandheldLayout();
    const isHandheld = handheldLayout.active;
    const keyboardInset = useHandheldKeyboardInset();
    // AIR disables the chat history while a cinematic controls the camera.
    const cinematicControlled = useWiredCinematicStore(selectCinematicControlled);

    useEffect(() => {
        if (cinematicControlled) setIsVisible(false);
    }, [cinematicControlled]);

    const filteredChatHistory = useMemo(() => [...chatHistory], [chatHistory]);

    useEffect(() => {
        if (!elementRef.current || !isVisible) return;

        const element = elementRef.current;

        if (filteredChatHistory.length !== prevChatLength.current) {
            element.scrollTo({ top: element.scrollHeight });
            prevChatLength.current = filteredChatHistory.length;
        }
    }, [filteredChatHistory, isVisible]);

    // Phone layout: the history ends above the chat line, which rises with the on-screen keyboard; the latest
    // lines stay in view when the keyboard opens or closes.
    useEffect(() => {
        if (!isHandheld || !isVisible || !elementRef.current) return;

        const element = elementRef.current;

        element.scrollTo({ top: element.scrollHeight });

        // The phone list lays out lines off screen lazily (content-visibility), so the height can still grow once the last
        // lines are drawn: one more step to the end on the next frame.
        const frame = requestAnimationFrame(() => element.scrollTo({ top: element.scrollHeight }));

        return () => cancelAnimationFrame(frame);
    }, [isHandheld, isVisible, keyboardInset]);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'chat-history/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    // AIR hitIgnore: confirm first (chat.ignore_user.confirm.*), then ignore the player.
    const ignoreFromHistory = (entry: IChatEntry) => {
        showConfirm(
            LocalizeText('chat.ignore_user.confirm.info', ['username'], [entry.name ?? '']),
            () => GetSessionDataManager().ignoreUser(entry.webId),
            null,
            null,
            null,
            LocalizeText('chat.ignore_user.confirm.title')
        );
    };

    if (!isVisible || cinematicControlled) return null;

    const ignoreLabel = localizeWithFallback('chat.ignore_user.confirm.title', 'Ignore user');

    if (isHandheld) {
        return (
            <HandheldChatHistoryView
                canIgnore={(entry) => canIgnoreFromHistory(entry, ownUserId, ignoredUserIds)}
                entries={filteredChatHistory}
                landscape={handheldLayout.orientation === 'landscape'}
                scrollRef={elementRef}
                onClose={() => setIsVisible(false)}
                onIgnore={ignoreFromHistory}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-chat-history">
                <div className="octane-chat-history-tray-bar" />
                <div className="octane-chat-history-content">
                    <div ref={elementRef} className="octane-chat-history-scroll">
                        {filteredChatHistory.map((row, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: a history kept from an earlier session can repeat an id, so the position completes the key
                            <div key={`${row.id}-${index}`} className="octane-chat-history-row">
                                <div className="octane-chat-history-time">{row.timestamp}</div>
                                {row.type === ChatEntryType.TYPE_CHAT && (
                                    <div className="octane-chat-history-message">
                                        <ChatHistoryBubbleView entry={row} />
                                        {canIgnoreFromHistory(row, ownUserId, ignoredUserIds) && (
                                            <Hint content={ignoreLabel}>
                                                <BaseButton
                                                    aria-label={ignoreLabel}
                                                    className="octane-chat-history-ignore"
                                                    onClick={() => ignoreFromHistory(row)}
                                                />
                                            </Hint>
                                        )}
                                    </div>
                                )}
                                {row.type === ChatEntryType.TYPE_ROOM_INFO && (
                                    <div className="octane-chat-history-room-info">
                                        <i className="octane-icon icon-small-room" />
                                        <span>{row.message || row.name}</span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
                <BaseButton className="octane-chat-history-handle" type="button" onClick={() => setIsVisible(false)} />
            </div>
        </NativeTextTree>
    );
};
