import { type FC, useState } from 'react';
import { GetUserProfile, GroupInvitationText, type MessengerFriend } from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import {
    Button,
    Column,
    Flex,
    LayoutAvatarImageView,
    LayoutBadgeImageView,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardView,
    Text
} from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useFriends, useGroupInvitationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { FriendInviteState, type FriendInviteStateValue, friendInviteKey, useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { HandheldGroupInviteFriendsView } from './HandheldGroupInviteFriendsView';

/** Rows per page of AIR's invite-friends window. */
export const INVITE_FRIENDS_PAGE_SIZE = 50;

/** The whole friend list sorted by name, filtered by a case-insensitive part of the name. */
export const filterInviteFriends = (friends: MessengerFriend[], query: string): MessengerFriend[] => {
    const needle = query.trim().toLowerCase();

    return friends
        .filter((friend) => friend && friend.id > 0 && friend.name && (!needle || friend.name.toLowerCase().includes(needle)))
        .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
};

/** The button text of a friend's invite state: invite, sending..., invited. */
export const getInviteButtonText = (state: FriendInviteStateValue): string => {
    if (state === FriendInviteState.SENDING) return GroupInvitationText.sending();

    if (state === FriendInviteState.SENT) return GroupInvitationText.sent();

    return GroupInvitationText.invite();
};

/**
 * AIR's GroupInviteFriendsView: the player's friends (50 a page, searchable) with an Invite button each (2711) that
 * turns to "sending" and then "invited" on the server's answer (2326). Opened from a group's details or members window
 * through `groups/invite-friends/<id>`, for the group's owner and admins.
 */
export const GroupInviteFriendsView: FC = () => {
    const groupId = useGroupInvitationsStore((state) => state.inviteFriendsGroupId);
    const groupName = useGroupInvitationsStore((state) => state.inviteFriendsGroupName);
    const groupBadge = useGroupInvitationsStore((state) => state.inviteFriendsGroupBadge);
    const inviteStates = useGroupInvitationsStore((state) => state.friendInviteStates);
    const { friends = [] } = useFriends('friends');
    const { inviteFriendToGroup } = useGroupInvitationActions();
    const [query, setQuery] = useState('');
    const [pageIndex, setPageIndex] = useState(0);
    const isHandheld = useIsHandheld();

    if (groupId <= 0) return null;

    const close = () => {
        setQuery('');
        setPageIndex(0);
        useGroupInvitationsStore.getState().closeInviteFriends();
    };
    const search = (value: string) => {
        setQuery(value);
        setPageIndex(0);
    };
    const matches = filterInviteFriends(friends, query);
    const pageCount = Math.max(1, Math.ceil(matches.length / INVITE_FRIENDS_PAGE_SIZE));
    const page = Math.min(pageIndex, pageCount - 1);
    const rows = matches.slice(page * INVITE_FRIENDS_PAGE_SIZE, (page + 1) * INVITE_FRIENDS_PAGE_SIZE);
    const stateOf = (friend: MessengerFriend): FriendInviteStateValue => inviteStates[friendInviteKey(groupId, friend.id)] ?? FriendInviteState.NONE;
    const invite = (friend: MessengerFriend) => inviteFriendToGroup(groupId, friend.id);
    const title = groupName ? `${GroupInvitationText.inviteFriendsTitle()}: ${groupName}` : GroupInvitationText.inviteFriendsTitle();

    if (isHandheld)
        return (
            <HandheldGroupInviteFriendsView
                groupBadge={groupBadge}
                pageCount={pageCount}
                pageIndex={page}
                query={query}
                rows={rows}
                stateOf={stateOf}
                title={title}
                onClose={close}
                onInvite={invite}
                onPage={setPageIndex}
                onProfile={(friend) => GetUserProfile(friend.id)}
                onSearch={search}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                className="octane-groups-window octane-group-invite-friends"
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                isResizable={false}
                theme="primary-slim"
                uniqueKey="group-invite-friends"
            >
                <OctaneCardHeaderView headerText={title} onCloseClick={close} />
                <OctaneCardContentView className="octane-groups-content octane-group-invite-friends__content" overflow="hidden">
                    <Flex alignItems="center" gap={2}>
                        {groupBadge && (
                            <div className="group-badge octane-group-invitations__badge">
                                <LayoutBadgeImageView badgeCode={groupBadge} isGroup={true} />
                            </div>
                        )}
                        <input
                            aria-label={GroupInvitationText.inviteFriendsSearch()}
                            className="octane-groups-input octane-group-invite-friends__search min-h-[calc(1.5em+.5rem+2px)] pl-[30px] pr-2 py-1 text-[.7875rem] rounded-[.2rem] w-full"
                            placeholder={GroupInvitationText.inviteFriendsSearch()}
                            type="text"
                            value={query}
                            onChange={(event) => search(event.target.value)}
                        />
                    </Flex>
                    <Column gap={1} overflow="auto" className="octane-group-invitations__list" data-testid="group-invite-friends-list">
                        {!rows.length && (
                            <Text small italics variant="muted">
                                {GroupInvitationText.inviteFriendsEmpty()}
                            </Text>
                        )}
                        {rows.map((friend) => {
                            const state = stateOf(friend);

                            return (
                                <Flex key={friend.id} alignItems="center" gap={2} className="octane-group-invitations__row">
                                    <BaseButton
                                        aria-label={friend.name}
                                        className="octane-group-member-row__avatar cursor-pointer"
                                        onClick={() => GetUserProfile(friend.id)}
                                    >
                                        <LayoutAvatarImageView
                                            compactHead
                                            compactHeadPadding={0}
                                            compactHeadSize={40}
                                            direction={2}
                                            figure={friend.figure}
                                            headOnly={true}
                                        />
                                    </BaseButton>
                                    <Text grow bold small pointer component={BaseButton} type="button" onClick={() => GetUserProfile(friend.id)}>
                                        {friend.name}
                                    </Text>
                                    <Button className="octane-groups-button" disabled={state !== FriendInviteState.NONE} onClick={() => invite(friend)}>
                                        {getInviteButtonText(state)}
                                    </Button>
                                </Flex>
                            );
                        })}
                    </Column>
                    <Flex alignItems="center" gap={1} justifyContent="between" className="octane-groups-footer">
                        <Button className="octane-groups-button" disabled={page <= 0} onClick={() => setPageIndex(page - 1)}>
                            {'<'}
                        </Button>
                        <Text small>{GroupInvitationText.inviteFriendsPage(page + 1, pageCount)}</Text>
                        <Button className="octane-groups-button" disabled={page >= pageCount - 1} onClick={() => setPageIndex(page + 1)}>
                            {'>'}
                        </Button>
                    </Flex>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
