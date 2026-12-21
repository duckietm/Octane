import { CreateLinkEvent, GetSessionDataManager, GroupDeleteComposer, type GroupInformationParser } from '@octane/renderer';
import { type FC, type ReactNode, useLayoutEffect, useRef } from 'react';
import {
    CatalogPageName,
    GetGroupManager,
    GetGroupMembers,
    GroupInformationText,
    GroupInvitationText,
    GroupMembershipType,
    GroupsOverviewText,
    GroupType,
    LocalizeText,
    SendMessageComposer,
    TryJoinGroup,
    TryVisitRoom
} from '../../../api';
import decorateIcon from '../../../assets/images/groups/native/group_decorate_icon.png';
import typeIconExclusive from '../../../assets/images/groups/native/grouptype_icon_1.png';
import typeIconPrivate from '../../../assets/images/groups/native/grouptype_icon_2.png';
import typeIconRegular from '../../../assets/images/groups/native/grouptype_icon_5.png';
import forumIcon from '../../../assets/images/groups/overview/forum_small_icon.png';
import membersIcon from '../../../assets/images/groups/overview/groups_small_icon.png';
import { Button, LayoutBadgeImageView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Hint } from '../../../common/Tooltip';
import { useGroupLeave, useNotificationActions } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { useGroupInvitationsStore } from '../../../state/groupInvitationsStore';
import { HandheldGroupInformationView } from './handheld/HandheldGroupInformationView';

const TYPE_ICONS: string[] = [typeIconRegular, typeIconExclusive, typeIconPrivate];
const TYPE_HELP: string[] = ['regular', 'exclusive', 'private'];

// Stands in for the owner's name in group.created, so the name can be drawn bold between the two halves.
const OWNER_MARK = '\u0000owner\u0000';

interface GroupInformationNativeViewProps {
    groupInformation: GroupInformationParser;
}

/**
 * The group information window (desktop): a banner with the badge, name, group type and who made it, the description,
 * the home room and membership buttons, Members and Forum (or group furniture) tiles, and a footer with the player's
 * standing and the owner's / admins' links. The rules of what shows are GroupDetailsCtrl's, shared with the phone twin.
 */
export const GroupInformationNativeView: FC<GroupInformationNativeViewProps> = (props) => {
    const { groupInformation = null } = props;
    const { showConfirm = null } = useNotificationActions();
    const shownGroupId = groupInformation?.id ?? 0;
    const shownGroupIdRef = useRef<number>(shownGroupId);
    const leaveGroup = useGroupLeave(shownGroupId);
    const isHandheld = useIsHandheld();

    // Read by the delete confirmation; refreshed before it can run.
    useLayoutEffect(() => {
        shownGroupIdRef.current = shownGroupId;
    });

    if (!groupInformation) return null;

    const isRealOwner = groupInformation.isOwner;
    const isMember = groupInformation.membershipType === GroupMembershipType.MEMBER;
    const isPending = groupInformation.membershipType === GroupMembershipType.REQUEST_PENDING;
    const isNotMember = groupInformation.membershipType === GroupMembershipType.NOT_MEMBER;
    // GroupDetailsCtrl: delete_guild_region shows for the owner, or for staff with security level 5.
    const canDelete = groupInformation.isOwner || GetSessionDataManager().hasSecurity(5);
    // GroupDetailsCtrl: the invite friends link shows for the owner and the admins of a group.
    const canInviteFriends = groupInformation.isOwner || groupInformation.isAdmin;

    const deleteGroup = () => {
        let isSent = false;

        showConfirm(
            LocalizeText('group.deleteconfirm.desc'),
            () => {
                // One deletion per confirmation, and only while that group is the one shown.
                if (isSent || groupInformation.id !== shownGroupIdRef.current) return;

                isSent = true;
                SendMessageComposer(new GroupDeleteComposer(groupInformation.id));
            },
            null,
            null,
            null,
            LocalizeText('group.deleteconfirm.title')
        );
    };

    const handleAction = (action: string) => {
        switch (action) {
            case 'members':
                GetGroupMembers(groupInformation.id, 0);
                break;
            case 'members_pending':
                GetGroupMembers(groupInformation.id, 2);
                break;
            case 'manage':
                GetGroupManager(groupInformation.id);
                break;
            case 'homeroom':
                TryVisitRoom(groupInformation.roomId);
                break;
            case 'furniture':
                CreateLinkEvent('catalog/open/' + CatalogPageName.GUILD_CUSTOM_FURNI);
                break;
            case 'popular_groups':
                CreateLinkEvent('navigator/search/groups');
                break;
            case 'forum':
                CreateLinkEvent('groupforum/' + groupInformation.id);
                break;
            case 'invite_friends':
                // GroupDetailsCtrl: invite_friends_link_region, for the group's owner and admins.
                if (groupInformation.isOwner || groupInformation.isAdmin)
                    useGroupInvitationsStore.getState().openInviteFriends(groupInformation.id, groupInformation.title, groupInformation.badge);
                break;
        }
    };

    if (isHandheld)
        return (
            <HandheldGroupInformationView
                canDelete={canDelete}
                groupInformation={groupInformation}
                onAction={handleAction}
                onDelete={deleteGroup}
                onJoin={() => TryJoinGroup(groupInformation.id)}
                onLeave={leaveGroup}
            />
        );

    const typeLabel = LocalizeText(`group.edit.settings.type.${TYPE_HELP[groupInformation.type] ?? 'regular'}.label`);
    const typeHelp = LocalizeText(`group.edit.settings.type.${TYPE_HELP[groupInformation.type] ?? 'regular'}.help`);
    const [createdBefore, createdAfter = ''] = LocalizeText('group.created', ['date', 'owner'], [groupInformation.createdAt, OWNER_MARK]).split(OWNER_MARK);
    const canSeePending = groupInformation.pendingRequestsCount > 0 && (groupInformation.isOwner || groupInformation.isAdmin);

    let statusIcon = 'icon-group-member';
    let statusText = GroupInformationText.notMember();

    if (isRealOwner) {
        statusIcon = 'icon-group-small-owner';
        statusText = LocalizeText('group.youareowner');
    } else if (isMember && groupInformation.isAdmin) {
        statusIcon = 'icon-group-small-admin';
        statusText = LocalizeText('group.youareadmin');
    } else if (isMember) {
        statusText = LocalizeText('group.youaremember');
    } else if (isPending) {
        statusText = LocalizeText('group.membershippending');
    }

    let membershipButton: ReactNode = null;

    if (isRealOwner)
        membershipButton = (
            <Button className="octane-group-info-card__button" onClick={() => handleAction('manage')}>
                {LocalizeText('group.manage')}
            </Button>
        );
    else if (isMember)
        membershipButton = (
            <Button className="octane-group-info-card__button" onClick={leaveGroup}>
                {LocalizeText('group.leave')}
            </Button>
        );
    else if (isPending)
        membershipButton = (
            <Button disabled className="octane-group-info-card__button">
                {LocalizeText('group.membershippending')}
            </Button>
        );
    else if (isNotMember && groupInformation.type === GroupType.REGULAR)
        membershipButton = (
            <Button className="octane-group-info-card__button" onClick={() => TryJoinGroup(groupInformation.id)}>
                <i aria-hidden="true" className="octane-icon icon-group-member" />
                {LocalizeText('group.join')}
            </Button>
        );
    else if (isNotMember && groupInformation.type === GroupType.EXCLUSIVE)
        membershipButton = (
            <Button className="octane-group-info-card__button" onClick={() => TryJoinGroup(groupInformation.id)}>
                {LocalizeText('group.requestmembership')}
            </Button>
        );

    return (
        <NativeTextTree>
            <div className="octane-group-info-card" data-testid="group-info-desktop">
                <header className="octane-group-info-card__banner">
                    <div className="octane-group-info-card__badge">
                        <LayoutBadgeImageView badgeCode={groupInformation.badge} isGroup={true} scale={2} />
                    </div>
                    <div className="octane-group-info-card__identity">
                        <span className="octane-group-info-card__title">{groupInformation.title}</span>
                        <span className="octane-group-info-card__type">
                            <Hint content={typeHelp}>
                                <img alt="" draggable={false} src={TYPE_ICONS[groupInformation.type] ?? typeIconRegular} />
                            </Hint>
                            {typeLabel}
                            {groupInformation.canMembersDecorate && (
                                <Hint content={LocalizeText('group.memberscandecorate')}>
                                    <img alt={LocalizeText('group.memberscandecorate')} draggable={false} src={decorateIcon} />
                                </Hint>
                            )}
                        </span>
                        <span className="octane-group-info-card__created">
                            {createdBefore}
                            <b>{groupInformation.ownerName}</b>
                            {createdAfter}
                        </span>
                    </div>
                </header>
                <div className="octane-group-info-card__body">
                    {groupInformation.description && <p className="octane-group-info-card__description">{groupInformation.description}</p>}
                    <div className="octane-group-info-card__actions">
                        <Button
                            className="octane-group-info-card__button is-primary"
                            disabled={groupInformation.roomId <= 0}
                            onClick={() => handleAction('homeroom')}
                        >
                            {GroupInformationText.homeRoom()}
                        </Button>
                        {membershipButton}
                    </div>
                    <div className="octane-group-info-card__tiles">
                        <BaseButton className="octane-group-info-card__tile" onClick={() => handleAction('members')}>
                            <img alt="" className="octane-group-info-card__tile-icon" draggable={false} src={membersIcon} />
                            <span className="octane-group-info-card__tile-text">
                                <span className="octane-group-info-card__tile-title">{GroupInformationText.members()}</span>
                                <span className="octane-group-info-card__tile-sub">{GroupsOverviewText.members(groupInformation.membersCount)}</span>
                            </span>
                            <span aria-hidden="true" className="octane-group-info-card__chevron">
                                ›
                            </span>
                        </BaseButton>
                        {groupInformation.hasForum ? (
                            <BaseButton className="octane-group-info-card__tile" onClick={() => handleAction('forum')}>
                                <img alt="" className="octane-group-info-card__tile-icon" draggable={false} src={forumIcon} />
                                <span className="octane-group-info-card__tile-text">
                                    <span className="octane-group-info-card__tile-title">{GroupInformationText.forum()}</span>
                                    <span className="octane-group-info-card__tile-sub">{GroupInformationText.forumDescription()}</span>
                                </span>
                                <span aria-hidden="true" className="octane-group-info-card__chevron">
                                    ›
                                </span>
                            </BaseButton>
                        ) : (
                            <BaseButton className="octane-group-info-card__tile" onClick={() => handleAction('furniture')}>
                                <img alt="" className="octane-group-info-card__tile-icon" draggable={false} src={decorateIcon} />
                                <span className="octane-group-info-card__tile-text">
                                    <span className="octane-group-info-card__tile-title">{LocalizeText('group.buyfurni')}</span>
                                </span>
                                <span aria-hidden="true" className="octane-group-info-card__chevron">
                                    ›
                                </span>
                            </BaseButton>
                        )}
                    </div>
                    {canSeePending && (
                        <BaseButton className="octane-group-info-card__link is-pending" onClick={() => handleAction('members_pending')}>
                            {LocalizeText('group.pendingmembercount', ['amount'], [groupInformation.pendingRequestsCount.toString()])}
                        </BaseButton>
                    )}
                    <footer className="octane-group-info-card__footer">
                        <span className="octane-group-info-card__status">
                            <i aria-hidden="true" className={`octane-icon ${statusIcon}`} />
                            {statusText}
                        </span>
                        {canInviteFriends && (
                            <BaseButton className="octane-group-info-card__link" onClick={() => handleAction('invite_friends')}>
                                {GroupInvitationText.inviteFriendsTitle()}
                            </BaseButton>
                        )}
                        {canDelete && (
                            <BaseButton className="octane-group-info-card__link is-danger" onClick={deleteGroup}>
                                {LocalizeText('group.delete')}
                            </BaseButton>
                        )}
                    </footer>
                </div>
            </div>
        </NativeTextTree>
    );
};
