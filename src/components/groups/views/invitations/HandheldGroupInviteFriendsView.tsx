import type { FC } from 'react';
import { GroupInvitationText, type MessengerFriend } from '../../../../api';
import { LayoutAvatarImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { FriendInviteState, type FriendInviteStateValue } from '../../../../state/groupInvitationsStore';
import { GroupIcon, HandheldGroupBadge, HandheldGroupSheet } from '../handheld/HandheldGroupParts';
import { getInviteButtonText } from './GroupInviteFriendsView';

interface HandheldGroupInviteFriendsViewProps {
    title: string;
    groupBadge: string;
    query: string;
    rows: MessengerFriend[];
    pageIndex: number;
    pageCount: number;
    stateOf: (friend: MessengerFriend) => FriendInviteStateValue;
    onSearch: (value: string) => void;
    onPage: (pageIndex: number) => void;
    onInvite: (friend: MessengerFriend) => void;
    onProfile: (friend: MessengerFriend) => void;
    onClose: () => void;
}

/** Inviting friends to a group on a phone: a sheet with the search field and a card per friend with its invite pill. */
export const HandheldGroupInviteFriendsView: FC<HandheldGroupInviteFriendsViewProps> = (props) => {
    const { title, groupBadge, query, rows, pageIndex, pageCount, stateOf, onSearch, onPage, onInvite, onProfile, onClose } = props;

    return (
        <HandheldGroupSheet className="octane-handheld-groups-invite-friends" title={title} uniqueKey="group-invite-friends" onClose={onClose}>
            <div className="octane-handheld-groups__search">
                {groupBadge && <HandheldGroupBadge badgeCode={groupBadge} />}
                <input
                    aria-label={GroupInvitationText.inviteFriendsSearch()}
                    className="octane-handheld-groups__input"
                    placeholder={GroupInvitationText.inviteFriendsSearch()}
                    type="search"
                    value={query}
                    onChange={(event) => onSearch(event.target.value)}
                />
            </div>
            <div className="octane-handheld-groups__members" data-testid="group-invite-friends-list">
                {!rows.length && <p className="octane-handheld-groups__empty">{GroupInvitationText.inviteFriendsEmpty()}</p>}
                {rows.map((friend) => {
                    const state = stateOf(friend);

                    return (
                        <article key={friend.id} className="octane-handheld-groups__member" data-rank="member">
                            <BaseButton className="octane-handheld-groups__member-profile" onClick={() => onProfile(friend)}>
                                <span className="octane-handheld-groups__member-head">
                                    <LayoutAvatarImageView
                                        compactHead
                                        compactHeadPadding={0}
                                        compactHeadSize={40}
                                        direction={2}
                                        figure={friend.figure}
                                        headOnly={true}
                                    />
                                </span>
                                <span className="octane-handheld-groups__member-text">
                                    <span className="octane-handheld-groups__member-name">{friend.name}</span>
                                </span>
                            </BaseButton>
                            <BaseButton
                                className={`octane-handheld-groups__button ${state === FriendInviteState.NONE ? 'is-primary' : 'is-secondary'}`}
                                disabled={state !== FriendInviteState.NONE}
                                onClick={() => onInvite(friend)}
                            >
                                {getInviteButtonText(state)}
                            </BaseButton>
                        </article>
                    );
                })}
            </div>
            {pageCount > 1 && (
                <nav aria-label={GroupInvitationText.inviteFriendsTitle()} className="octane-handheld-groups__pager">
                    <BaseButton
                        aria-label={GroupInvitationText.inviteFriendsPage(pageIndex, pageCount)}
                        className="octane-handheld-groups__pager-button"
                        disabled={pageIndex <= 0}
                        onClick={() => onPage(pageIndex - 1)}
                    >
                        <GroupIcon name="back" />
                    </BaseButton>
                    <span className="octane-handheld-groups__pager-page">{GroupInvitationText.inviteFriendsPage(pageIndex + 1, pageCount)}</span>
                    <BaseButton
                        aria-label={GroupInvitationText.inviteFriendsPage(pageIndex + 2, pageCount)}
                        className="octane-handheld-groups__pager-button"
                        disabled={pageIndex >= pageCount - 1}
                        onClick={() => onPage(pageIndex + 1)}
                    >
                        <GroupIcon name="forward" />
                    </BaseButton>
                </nav>
            )}
        </HandheldGroupSheet>
    );
};
