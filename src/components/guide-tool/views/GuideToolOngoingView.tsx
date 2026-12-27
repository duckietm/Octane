import {
    GuideSessionGetRequesterRoomMessageComposer,
    GuideSessionInviteRequesterMessageComposer,
    GuideSessionMessageMessageComposer,
    GuideSessionRequesterRoomMessageEvent,
    GuideSessionResolvedMessageComposer
} from '@octane/renderer';
import { type FC, type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { canSendGuideChat, GUIDE_CHAT_MAX_LENGTH, type GuideToolMessageGroup, LocalizeText, SendMessageComposer, TryVisitRoom } from '../../../api';
import { Button, Column, Flex, LayoutAvatarImageView, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useGuideSessionTyping, useMessageEvent, useNotificationActions, useUserDataSnapshot } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { classNames, OctaneInput } from '../../../layout';
import { HandheldGuideOngoingPage } from './HandheldGuideToolPages';

interface GuideToolOngoingViewProps {
    isGuide: boolean;
    userId: number;
    userName: string;
    userFigure: string;
    isTyping: boolean;
    messageGroups: GuideToolMessageGroup[];
    onReport?: () => void;
}

export const GuideToolOngoingView: FC<GuideToolOngoingViewProps> = (props) => {
    const scrollDiv = useRef<HTMLDivElement>(null);

    const { isGuide = false, userName = null, userFigure = null, isTyping = false, messageGroups = [], onReport = null } = props;

    const [messageText, setMessageText] = useState<string>('');
    const lastSentAtRef = useRef<number | null>(null);
    const { simpleAlert = null } = useNotificationActions();
    const isHandheld = useIsHandheld();
    const { userId: ownUserId, userName: ownUserName, figure: ownFigure } = useUserDataSnapshot();
    const { restart: restartTyping } = useGuideSessionTyping(messageText.length);

    useEffect(() => {
        scrollDiv.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
    }, [messageGroups]);

    const visit = useCallback(() => {
        SendMessageComposer(new GuideSessionGetRequesterRoomMessageComposer());
    }, []);

    const invite = useCallback(() => {
        SendMessageComposer(new GuideSessionInviteRequesterMessageComposer());
    }, []);

    const resolve = useCallback(() => {
        SendMessageComposer(new GuideSessionResolvedMessageComposer());
    }, []);

    useMessageEvent<GuideSessionRequesterRoomMessageEvent>(GuideSessionRequesterRoomMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.requesterRoomId <= 0) {
            simpleAlert?.(LocalizeText('guide.help.request.guide.ongoing.user.not.in.room.error'));
            return;
        }

        TryVisitRoom(parser.requesterRoomId);
    });

    const sendMessage = useCallback(() => {
        if (!messageText?.length) return;

        // The server drops a line sent within half a second of the last one; it stays in the field to send again.
        const now = Date.now();

        if (!canSendGuideChat(lastSentAtRef.current, now)) return;

        lastSentAtRef.current = now;
        SendMessageComposer(new GuideSessionMessageMessageComposer(messageText));
        setMessageText('');
        restartTyping();
    }, [messageText, restartTyping]);

    const onKeyDown = useCallback(
        (event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key !== 'Enter') return;

            sendMessage();
        },
        [sendMessage]
    );

    const isOwnChat = useCallback(
        (chatUserId: number) => {
            return chatUserId === ownUserId;
        },
        [ownUserId]
    );

    if (isHandheld) {
        return (
            <HandheldGuideOngoingPage
                canReport={!!onReport}
                endRef={scrollDiv}
                isGuide={isGuide}
                isTyping={isTyping}
                lines={messageGroups.map((group, index) => {
                    const own = isOwnChat(group.userId);

                    return {
                        key: `${index}-${group.userId}`,
                        own,
                        name: own ? ownUserName : userName,
                        figure: own ? ownFigure : userFigure,
                        messages: group.messages.map((chat, line) => ({ key: String(line), text: chat.message, roomId: chat.roomId }))
                    };
                })}
                messageText={messageText}
                partnerName={userName}
                placeholder={LocalizeText('guide.help.request.guide.ongoing.input.empty', ['name'], [userName])}
                resolveLabel={LocalizeText(`guide.help.request.${isGuide ? 'guide' : 'user'}.ongoing.close.link`)}
                onInvite={invite}
                onKeyDown={onKeyDown}
                onMessageText={setMessageText}
                onReport={() => onReport?.()}
                onResolve={resolve}
                onSend={sendMessage}
                onVisit={visit}
                onVisitRoom={(roomId) => TryVisitRoom(roomId)}
            />
        );
    }

    return (
        <NativeTextTree>
            <Column fullHeight>
                <Flex alignItems="center" className="octane-card-panel p-2" gap={1} justifyContent="between">
                    {isGuide && (
                        <div className="relative inline-flex align-middle">
                            <Button onClick={visit}>{LocalizeText('guide.help.request.guide.ongoing.visit.button')}</Button>
                            <Button onClick={invite}>{LocalizeText('guide.help.request.guide.ongoing.invite.button')}</Button>
                        </div>
                    )}
                    {!isGuide && (
                        <Column gap={0}>
                            <Text bold className="octane-guide-tool__heading-2">
                                {userName}
                            </Text>
                            <Text>{LocalizeText('guide.help.request.user.ongoing.guide.desc')}</Text>
                        </Column>
                    )}
                    <Button disabled={!onReport} variant="danger" onClick={() => onReport?.()}>
                        {LocalizeText('guide.help.common.report.link')}
                    </Button>
                </Flex>
                <Column className="octane-card-panel p-2 chat-messages" gap={1} overflow="hidden">
                    <Column overflow="auto">
                        {messageGroups.map((group, index) => {
                            return (
                                // biome-ignore lint/suspicious/noArrayIndexKey: the blocks of one conversation carry no id and the list only grows at the end.
                                <Flex key={index} fullWidth gap={2} justifyContent={isOwnChat(group.userId) ? 'end' : 'start'}>
                                    <div className="shrink-0 message-avatar">
                                        {!isOwnChat(group.userId) && <LayoutAvatarImageView direction={2} figure={userFigure} />}
                                    </div>
                                    <div
                                        className={
                                            'octane-card-row text-black border-radius mb-2 py-1 px-2 messages-group-' +
                                            (isOwnChat(group.userId) ? 'right' : 'left')
                                        }
                                    >
                                        <Text bold>
                                            {isOwnChat(group.userId) && ownUserName}
                                            {!isOwnChat(group.userId) && userName}
                                        </Text>
                                        {group.messages.map((chat, index) => (
                                            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a chat line that carries a room is the pointer's shortcut to it, drawn as underlined text in the conversation
                                            <div
                                                // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one chat block are only added at the end, and the same text can repeat.
                                                key={index}
                                                className={classNames(
                                                    chat.roomId ? 'text-break text-underline' : 'text-break',
                                                    chat.roomId && 'cursor-pointer'
                                                )}
                                                onClick={() => (chat.roomId ? TryVisitRoom(chat.roomId) : null)}
                                            >
                                                {chat.message}
                                            </div>
                                        ))}
                                    </div>
                                    {isOwnChat(group.userId) && (
                                        <div className="shrink-0 message-avatar">
                                            <LayoutAvatarImageView direction={4} figure={ownFigure} />
                                        </div>
                                    )}
                                </Flex>
                            );
                        })}
                        <div ref={scrollDiv} />
                    </Column>
                </Column>
                <div className="flex flex-col gap-1">
                    <div className="flex gap-1">
                        <OctaneInput
                            placeholder={LocalizeText('guide.help.request.guide.ongoing.input.empty', ['name'], [userName])}
                            maxLength={GUIDE_CHAT_MAX_LENGTH}
                            type="text"
                            value={messageText}
                            onChange={(event) => setMessageText(event.target.value)}
                            onKeyDown={onKeyDown}
                        />
                        <Button variant="success" onClick={sendMessage}>
                            {LocalizeText('widgets.chatinput.say')}
                        </Button>
                    </div>
                    {isTyping && <Text className="octane-guide-tool__typing">{LocalizeText('guide.help.common.typing')}</Text>}
                </div>
                <Button fullWidth variant="success" onClick={resolve}>
                    {LocalizeText(`guide.help.request.${isGuide ? 'guide' : 'user'}.ongoing.close.link`)}
                </Button>
            </Column>
        </NativeTextTree>
    );
};
