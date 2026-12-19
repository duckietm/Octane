import { type GroupMemberParser, type GroupMembersParser, GroupRank } from '@octane/renderer';
import { type FC, useState } from 'react';
import { GroupInvitationText, LocalizeText, localizeWithFallback } from '../../../../api';
import { LayoutAvatarImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { ToggleButton } from '../../../../common/ToggleButton';
import { GroupIcon, type GroupIconName, HandheldGroupBadge, HandheldGroupPager, HandheldGroupSheet } from './HandheldGroupParts';

export interface HandheldGroupMemberHandlers {
    onProfile: (member: GroupMemberParser) => void;
    onToggleAdmin: (member: GroupMemberParser) => void;
    onAccept: (member: GroupMemberParser) => void;
    onBlock: (member: GroupMemberParser) => void;
    onUnblock: (member: GroupMemberParser) => void;
    /** Kicks a member or turns a request down (the server's confirm follows for a kick). */
    onRemove: (member: GroupMemberParser) => void;
    /** Withdraws an invited user's invitation (rank 5). */
    onCancelInvitation?: (member: GroupMemberParser) => void;
}

interface HandheldGroupMembersViewProps extends HandheldGroupMemberHandlers {
    membersData: GroupMembersParser;
    levelId: number;
    onLevel: (levelId: number) => void;
    searchText: string;
    onSearch: (value: string) => void;
    pageIndex: number;
    pageCount: number;
    pageDraft: string | null;
    onDraft: (value: string) => void;
    onSubmitDraft: () => void;
    onPage: (pageIndex: number) => void;
    blockingEnabled: boolean;
    ownUserId: number;
    /** The rights text of a member's rank icon (give / remove rights, owner), as on the desktop. */
    rankDescription: (member: GroupMemberParser) => string;
    onAcceptAll: () => void;
    onInviteFriends?: () => void;
    isInvitationPending?: (member: GroupMemberParser) => boolean;
    onClose: () => void;
}

interface MemberAction {
    id: string;
    icon: GroupIconName;
    label: string;
    tone?: 'danger';
    run: () => void;
}

/** What the reader may do with one member: the desktop row's icons, by the same rules. */
export const getHandheldMemberActions = (
    member: GroupMemberParser,
    isAdmin: boolean,
    blockingEnabled: boolean,
    ownUserId: number,
    rankDescription: (member: GroupMemberParser) => string,
    handlers: HandheldGroupMemberHandlers
): MemberAction[] => {
    if (!isAdmin) return [];

    const actions: MemberAction[] = [];
    const isSelf = member.id === ownUserId;

    if (member.rank === GroupRank.MEMBER || member.rank === GroupRank.ADMIN)
        actions.push({
            id: 'rights',
            icon: member.rank === GroupRank.ADMIN ? 'unstar' : 'star',
            label: LocalizeText(rankDescription(member)),
            run: () => handlers.onToggleAdmin(member)
        });
    if (member.rank === GroupRank.REQUESTED)
        actions.push({ id: 'accept', icon: 'check', label: LocalizeText('group.members.accept'), run: () => handlers.onAccept(member) });
    if (member.rank === GroupRank.BLOCKED)
        actions.push({ id: 'unblock', icon: 'undo', label: localizeWithFallback('group.members.unblock', 'Unblock'), run: () => handlers.onUnblock(member) });
    if (blockingEnabled && (member.rank === GroupRank.MEMBER || member.rank === GroupRank.ADMIN) && !isSelf)
        actions.push({
            id: 'block',
            icon: 'block',
            label: localizeWithFallback('group.members.block', 'Block from group'),
            tone: 'danger',
            run: () => handlers.onBlock(member)
        });
    if (member.rank === GroupRank.INVITED && handlers.onCancelInvitation)
        actions.push({
            id: 'cancel_invitation',
            icon: 'cross',
            label: GroupInvitationText.cancel(),
            tone: 'danger',
            run: () => handlers.onCancelInvitation?.(member)
        });
    if (member.rank !== GroupRank.OWNER && member.rank !== GroupRank.BLOCKED && member.rank !== GroupRank.INVITED && !isSelf)
        actions.push({
            id: 'remove',
            icon: 'cross',
            label: LocalizeText(member.rank === GroupRank.REQUESTED ? 'group.members.reject' : 'group.members.kick'),
            tone: 'danger',
            run: () => handlers.onRemove(member)
        });

    return actions;
};

/** The rank shown on a member's card (a plain member shows none): its name for the CSS, its text key and fallback. */
const rankLabel = (rank: number): [string, string, string] | null => {
    switch (rank) {
        case GroupRank.OWNER:
            return ['owner', 'octane.handheld.groups.rank.owner', 'Owner'];
        case GroupRank.ADMIN:
            return ['admin', 'octane.handheld.groups.rank.admin', 'Admin'];
        case GroupRank.REQUESTED:
            return ['requested', 'octane.handheld.groups.rank.requested', 'Wants to join'];
        case GroupRank.BLOCKED:
            return ['blocked', 'octane.handheld.groups.rank.blocked', 'Blocked'];
        case GroupRank.INVITED:
            return ['invited', 'groups.role.invited', 'Invited'];
        default:
            return null;
    }
};

/**
 * A group's members on a phone: the group under the header, the search field and the lists as chips, the members as
 * cards (head, name, rank, since when) and the pages at the bottom. What an admin may do with a member opens from its
 * "..." button; a request is answered on its card. GroupMembersView keeps the requests, the confirms and the packets.
 */
export const HandheldGroupMembersView: FC<HandheldGroupMembersViewProps> = (props) => {
    const {
        membersData,
        levelId,
        onLevel,
        searchText,
        onSearch,
        pageIndex,
        pageCount,
        pageDraft,
        onDraft,
        onSubmitDraft,
        onPage,
        blockingEnabled,
        ownUserId,
        rankDescription,
        onAcceptAll,
        onInviteFriends,
        isInvitationPending,
        onClose
    } = props;
    const [menuMember, setMenuMember] = useState<GroupMemberParser>(null);
    const levels: [number, string][] = [
        [0, LocalizeText('group.members.search.all')],
        [1, LocalizeText('group.members.search.admins')]
    ];

    if (membersData.admin) levels.push([2, LocalizeText('group.members.search.pending')]);
    if (membersData.admin && blockingEnabled) levels.push([3, localizeWithFallback('group.members.search.blocked', 'Show blocked users')]);
    if (membersData.admin) levels.push([4, GroupInvitationText.membersInvited()]);

    const actionsOf = (member: GroupMemberParser) => getHandheldMemberActions(member, membersData.admin, blockingEnabled, ownUserId, rankDescription, props);
    const menuActions = menuMember ? actionsOf(menuMember) : [];

    return (
        <>
            <HandheldGroupSheet
                className="octane-handheld-groups-members"
                title={LocalizeText('group.members.title', ['groupName'], [membersData.groupTitle])}
                uniqueKey="group-members"
                onClose={onClose}
            >
                <div className="octane-handheld-groups__members-head">
                    <HandheldGroupBadge badgeCode={membersData.badge} />
                    <div className="octane-handheld-groups__members-title">
                        <strong>{membersData.groupTitle}</strong>
                        <span>
                            {localizeWithFallback(
                                'group.members.members',
                                `Members (${membersData.totalMembersCount})`,
                                ['count'],
                                [membersData.totalMembersCount.toString()]
                            )}
                        </span>
                    </div>
                </div>
                <div className="octane-handheld-groups__search">
                    <input
                        aria-label={LocalizeText('group.members.searchinfo')}
                        className="octane-handheld-groups__input"
                        placeholder={LocalizeText('group.members.searchinfo')}
                        type="search"
                        value={searchText}
                        onChange={(event) => onSearch(event.target.value)}
                    />
                </div>
                <div
                    aria-label={localizeWithFallback('octane.handheld.groups.member_lists', 'Member lists')}
                    className="octane-handheld-groups__filters"
                    role="group"
                >
                    {levels.map(([level, label]) => (
                        <ToggleButton key={level} className="octane-handheld-groups__filter" pressed={levelId === level} onPressedChange={() => onLevel(level)}>
                            {label}
                        </ToggleButton>
                    ))}
                </div>
                <div className="octane-handheld-groups__members" data-testid="group-members-list">
                    {!membersData.result.length && (
                        <p className="octane-handheld-groups__empty">{localizeWithFallback('octane.handheld.groups.no_members', 'Nobody here.')}</p>
                    )}
                    {membersData.result.map((member) => {
                        const rank = rankLabel(member.rank);
                        const actions = actionsOf(member);
                        const isRequest = membersData.admin && member.rank === GroupRank.REQUESTED;
                        const isInvited = membersData.admin && member.rank === GroupRank.INVITED;

                        return (
                            <article
                                key={member.id}
                                className="octane-handheld-groups__member"
                                data-rank={rank?.[0] ?? 'member'}
                                data-testid={`group-member-${member.id}`}
                            >
                                <BaseButton
                                    aria-label={`${member.name}: ${localizeWithFallback('octane.handheld.room_settings.open_profile', 'Open profile')}`}
                                    className="octane-handheld-groups__member-profile"
                                    onClick={() => props.onProfile(member)}
                                >
                                    <span className="octane-handheld-groups__member-head">
                                        <LayoutAvatarImageView
                                            compactHead
                                            compactHeadPadding={0}
                                            compactHeadSize={40}
                                            direction={2}
                                            figure={member.figure}
                                            headOnly={true}
                                        />
                                    </span>
                                    <span className="octane-handheld-groups__member-text">
                                        <span className="octane-handheld-groups__member-name">{member.name}</span>
                                        <span className="octane-handheld-groups__member-meta">
                                            {rank && (
                                                <span className="octane-handheld-groups__rank" data-rank={rank[0]}>
                                                    {(member.rank === GroupRank.OWNER || member.rank === GroupRank.ADMIN) && (
                                                        <i aria-hidden="true" className={`octane-icon icon-group-small-${rank[0]}`} />
                                                    )}
                                                    {localizeWithFallback(rank[1], rank[2])}
                                                </span>
                                            )}
                                            {member.rank !== GroupRank.REQUESTED && (
                                                <span className="octane-handheld-groups__member-since">
                                                    {member.rank === GroupRank.INVITED
                                                        ? GroupInvitationText.since(member.joinedAt)
                                                        : LocalizeText('group.members.since', ['date'], [member.joinedAt])}
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                </BaseButton>
                                {isInvited ? (
                                    <span className="octane-handheld-groups__member-answers">
                                        <BaseButton
                                            aria-label={`${GroupInvitationText.cancel()}: ${member.name}`}
                                            className="octane-handheld-groups__round"
                                            data-tone="danger"
                                            disabled={isInvitationPending?.(member) ?? false}
                                            onClick={() => props.onCancelInvitation?.(member)}
                                        >
                                            <GroupIcon name="cross" />
                                        </BaseButton>
                                    </span>
                                ) : isRequest ? (
                                    <span className="octane-handheld-groups__member-answers">
                                        {actions
                                            .filter((action) => action.id === 'accept' || action.id === 'remove')
                                            .map((action) => (
                                                <BaseButton
                                                    key={action.id}
                                                    aria-label={`${action.label}: ${member.name}`}
                                                    className="octane-handheld-groups__round"
                                                    data-tone={action.tone ?? 'ok'}
                                                    onClick={action.run}
                                                >
                                                    <GroupIcon name={action.icon} />
                                                </BaseButton>
                                            ))}
                                    </span>
                                ) : (
                                    actions.length > 0 && (
                                        <BaseButton
                                            aria-label={`${localizeWithFallback('octane.handheld.groups.member_actions', 'Member actions')}: ${member.name}`}
                                            className="octane-handheld-groups__round"
                                            onClick={() => setMenuMember(member)}
                                        >
                                            <GroupIcon name="more" />
                                        </BaseButton>
                                    )
                                )}
                            </article>
                        );
                    })}
                    {membersData.admin && onInviteFriends && (
                        <BaseButton className="octane-handheld-groups__row-button" data-testid="group-invite-friends" onClick={onInviteFriends}>
                            <GroupIcon name="plus" />
                            <span>{GroupInvitationText.inviteFriendsTitle()}</span>
                        </BaseButton>
                    )}
                    {membersData.admin && levelId === 2 && membersData.result.length > 0 && (
                        <BaseButton className="octane-handheld-groups__row-button" data-testid="group-accept-all" onClick={onAcceptAll}>
                            <GroupIcon name="check" />
                            <span>{localizeWithFallback('group.members.acceptall', 'Accept all')}</span>
                        </BaseButton>
                    )}
                </div>
                <HandheldGroupPager
                    pageCount={pageCount}
                    pageDraft={pageDraft}
                    pageIndex={pageIndex}
                    onDraft={onDraft}
                    onPage={onPage}
                    onSubmitDraft={onSubmitDraft}
                />
            </HandheldGroupSheet>
            {menuMember && (
                <HandheldCenterCard
                    className="octane-handheld-groups-card is-member"
                    testId="group-member-menu"
                    title={menuMember.name}
                    onClose={() => setMenuMember(null)}
                >
                    <div className="octane-handheld-groups__menu">
                        <BaseButton
                            className="octane-handheld-groups__menu-row"
                            onClick={() => {
                                setMenuMember(null);
                                props.onProfile(menuMember);
                            }}
                        >
                            <GroupIcon name="profile" />
                            <span>{localizeWithFallback('octane.handheld.room_settings.open_profile', 'Open profile')}</span>
                        </BaseButton>
                        {menuActions.map((action) => (
                            <BaseButton
                                key={action.id}
                                className="octane-handheld-groups__menu-row"
                                data-tone={action.tone}
                                onClick={() => {
                                    setMenuMember(null);
                                    action.run();
                                }}
                            >
                                <GroupIcon name={action.icon} />
                                <span>{action.label}</span>
                            </BaseButton>
                        ))}
                    </div>
                </HandheldCenterCard>
            )}
        </>
    );
};
