import { MessengerMessageType } from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import {
    FriendlyTime,
    GetGroupChatData,
    LocalizeText,
    localizeWithFallback,
    MessengerGroupType,
    type MessengerThread,
    MessengerThreadChat,
    type MessengerThreadChatGroup,
    useHabbiconCatalog
} from '../../../../../api';
import MessengerCautionIcon from '../../../../../assets/images/friends/messenger_caution.png';
import MessengerNotificationIcon from '../../../../../assets/images/friends/messenger_notification_icon.png';
import { LayoutAvatarImageView, LayoutHabbiconImageView } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useFriends, useUserDataSnapshot } from '../../../../../hooks';
import { resolveAvatarFigure } from '../../friends-list/resolveAvatarFigure';
import { MessengerMessageStatusView } from '../MessengerMessageStatusView';
import { getMessageStatusPresentation } from './messageStatus.helpers';

const MessengerMessageTime: FC<{ date: Date }> = ({ date }) => {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60000);

        return () => window.clearInterval(timer);
    }, []);

    const elapsedSeconds = Math.max(0, Math.round((now - date.getTime()) / 1000));

    return <div className="messenger-message-time">{FriendlyTime.format(elapsedSeconds, '.ago', 1)}</div>;
};

export const FriendsMessengerThreadGroup: FC<{ thread: MessengerThread; group: MessengerThreadChatGroup }> = ({ thread, group }) => {
    const { getFriend = null } = useFriends('getFriend');
    const habbicons = useHabbiconCatalog();
    const { userId: ownUserId, userName: ownUserName, figure: ownFigure } = useUserDataSnapshot();
    const groupChatData = useMemo(() => group.type === MessengerGroupType.GROUP_CHAT && GetGroupChatData(group.chats[0].extraData), [group]);
    const own =
        (group.type === MessengerGroupType.PRIVATE_CHAT && group.userId === ownUserId) ||
        (!!groupChatData && group.chats.length > 0 && groupChatData.userId === ownUserId);

    if (!group.userId)
        return (
            <NativeTextTree>
                <>
                    {group.chats.map((chat, index) =>
                        chat.type === MessengerThreadChat.ROOM_INVITE ? (
                            <div key={index} className="messenger-notification">
                                <img src={MessengerNotificationIcon} alt="" />
                                <span>
                                    {LocalizeText('messenger.invitation')} {chat.message}
                                </span>
                            </div>
                        ) : chat.type === MessengerThreadChat.SECURITY_NOTIFICATION ? (
                            // AIR msg_notification: warnings (moderation, refused messages, stored messages) with the caution icon.
                            <div key={index} className="messenger-notification is-warning">
                                <img src={MessengerCautionIcon} alt="" />
                                <span>{chat.message}</span>
                            </div>
                        ) : chat.type === MessengerThreadChat.STATUS_NOTIFICATION ? (
                            <div key={index} className="messenger-status-notification">
                                {chat.message}
                            </div>
                        ) : null
                    )}
                </>
            </NativeTextTree>
        );

    const friend = getFriend?.(thread.participant.id);
    const name = own ? ownUserName : groupChatData?.username || thread.participant.name;
    const figure = own
        ? ownFigure
        : groupChatData?.figure || resolveAvatarFigure(friend?.figure || thread.participant.figure, friend?.gender ?? thread.participant.gender);
    const renderMessage = (chat: MessengerThreadChat) => {
        if (chat.type !== MessengerMessageType.Habbicon) return chat.message;

        const id = Number(chat.message);
        const entry = habbicons.entries.find((item) => item.id === id);
        const mirror = !!entry?.dir && entry.dir !== (own ? 1 : -1);
        return <LayoutHabbiconImageView id={id} size={80} mirror={mirror} className="messenger-habbicon-message" />;
    };

    return (
        <NativeTextTree>
            <div className={`messenger-message-row${own ? ' own' : ''}`}>
                {own && (
                    <div className="message-avatar">
                        <LayoutAvatarImageView direction={2} figure={figure} />
                    </div>
                )}
                <div className="messenger-message-body">
                    <div className="messenger-message-name">{name}:</div>
                    <div className="messenger-message-bubble">
                        {group.chats.map((chat, index) =>
                            chat.failed ? (
                                // Refused by the server: never reached the friend.
                                <div key={index} className="messenger-message-failed" title={chat.failureText}>
                                    <span className="messenger-message-failed-mark" aria-hidden="true">
                                        !
                                    </span>
                                    {renderMessage(chat)}
                                </div>
                            ) : !chat.showTranslation ? (
                                <div key={index}>{renderMessage(chat)}</div>
                            ) : (
                                <div key={index} className="messenger-translation-block">
                                    <div>
                                        <b>{localizeWithFallback('octane.friends.original', 'original:')}</b> {chat.originalMessage || chat.message}
                                    </div>
                                    <div>
                                        <b>{localizeWithFallback('octane.friends.translate', 'translate:')}</b> {chat.translatedMessage || chat.message}
                                    </div>
                                </div>
                            )
                        )}
                    </div>
                    {/* AIR MainView: a combined block shows the time of its newest message. */}
                    <MessengerMessageTime date={group.chats[group.chats.length - 1].date} />
                </div>
                {!own && (
                    <div className="message-avatar">
                        <LayoutAvatarImageView direction={4} figure={figure} />
                    </div>
                )}
            </div>
        </NativeTextTree>
    );
};
