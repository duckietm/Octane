import type { GroupInformationParser } from '@octane/renderer';
import type { FC } from 'react';
import { GroupInvitationText, GroupMembershipType, GroupType, LocalizeText } from '../../../../api';
import decorateIcon from '../../../../assets/images/groups/native/group_decorate_icon.png';
import adminIcon from '../../../../assets/images/groups/native/group_icon_big_admin.png';
import memberIcon from '../../../../assets/images/groups/native/group_icon_big_member.png';
import ownerIcon from '../../../../assets/images/groups/native/group_icon_big_owner.png';
import typeIconExclusive from '../../../../assets/images/groups/native/grouptype_icon_1.png';
import typeIconPrivate from '../../../../assets/images/groups/native/grouptype_icon_2.png';
import typeIconRegular from '../../../../assets/images/groups/native/grouptype_icon_5.png';
import { BaseButton } from '../../../../common/BaseButton';
import { GroupIcon, HandheldGroupBadge, HandheldGroupRow } from './HandheldGroupParts';

const TYPE_ICONS: string[] = [typeIconRegular, typeIconExclusive, typeIconPrivate];
const TYPE_NAMES: string[] = ['regular', 'exclusive', 'private'];

export type HandheldGroupInfoAction = 'members' | 'members_pending' | 'manage' | 'homeroom' | 'furniture' | 'popular_groups' | 'forum' | 'invite_friends';

interface HandheldGroupInformationViewProps {
    groupInformation: GroupInformationParser;
    /** The owner or staff who may delete the group (the desktop's rule). */
    canDelete: boolean;
    onAction: (action: HandheldGroupInfoAction) => void;
    onDelete: () => void;
    onJoin: () => void;
    onLeave: () => void;
}

/**
 * A group's details on a phone: the badge, name and kind as the head of a card, who made it and when, what it is
 * about, the members (and open requests for its admins), the ways out (home room, furni, other groups, forum) and the
 * owner's tools, with the one membership action at the bottom. The rules of what shows are GroupInformationNativeView's.
 */
export const HandheldGroupInformationView: FC<HandheldGroupInformationViewProps> = (props) => {
    const { groupInformation, canDelete, onAction, onDelete, onJoin, onLeave } = props;
    const isOwner = groupInformation.isOwner;
    const isMember = groupInformation.membershipType === GroupMembershipType.MEMBER;
    const isPending = groupInformation.membershipType === GroupMembershipType.REQUEST_PENDING;
    const isNotMember = groupInformation.membershipType === GroupMembershipType.NOT_MEMBER;
    const hasPendingLine = groupInformation.pendingRequestsCount > 0 && (groupInformation.isOwner || groupInformation.isAdmin);
    const typeName = TYPE_NAMES[groupInformation.type] ?? TYPE_NAMES[0];
    const role = isOwner
        ? { icon: ownerIcon, text: 'group.youareowner' }
        : isMember
          ? groupInformation.isAdmin
              ? { icon: adminIcon, text: 'group.youareadmin' }
              : { icon: memberIcon, text: 'group.youaremember' }
          : null;

    const getAction = () => {
        if (isMember && !isOwner) return { label: LocalizeText('group.leave'), tone: 'is-secondary', onClick: onLeave };
        if (isNotMember && groupInformation.type === GroupType.REGULAR) return { label: LocalizeText('group.join'), tone: 'is-primary', onClick: onJoin };
        if (isNotMember && groupInformation.type === GroupType.EXCLUSIVE)
            return { label: LocalizeText('group.requestmembership'), tone: 'is-primary', onClick: onJoin };

        return null;
    };
    const action = getAction();

    return (
        <div className="octane-handheld-groups__info" data-testid="group-info">
            <div className="octane-handheld-groups__info-scroll">
                <section className="octane-handheld-groups__hero">
                    <HandheldGroupBadge badgeCode={groupInformation.badge} size="l" />
                    <div className="octane-handheld-groups__hero-text">
                        <h2 className="octane-handheld-groups__hero-name">{groupInformation.title}</h2>
                        <p className="octane-handheld-groups__hero-meta">
                            {LocalizeText('group.created', ['date', 'owner'], [groupInformation.createdAt, groupInformation.ownerName])}
                        </p>
                        <div className="octane-handheld-groups__tags">
                            <span className="octane-handheld-groups__tag">
                                <img alt="" draggable={false} src={TYPE_ICONS[groupInformation.type] ?? TYPE_ICONS[0]} />
                                {LocalizeText(`group.edit.settings.type.${typeName}.label`)}
                            </span>
                            {groupInformation.canMembersDecorate && (
                                <span className="octane-handheld-groups__tag">
                                    <img alt="" draggable={false} src={decorateIcon} />
                                    {LocalizeText('group.memberscandecorate')}
                                </span>
                            )}
                        </div>
                    </div>
                </section>
                {groupInformation.description && <p className="octane-handheld-groups__description">{groupInformation.description}</p>}
                <div className="octane-handheld-groups__stats">
                    <BaseButton className="octane-handheld-groups__stat" data-testid="group-info-members" onClick={() => onAction('members')}>
                        <GroupIcon name="groups" />
                        <span>{LocalizeText('group.membercount', ['totalMembers'], [groupInformation.membersCount.toString()])}</span>
                    </BaseButton>
                    {hasPendingLine && (
                        <BaseButton
                            className="octane-handheld-groups__stat is-pending"
                            data-testid="group-info-pending"
                            onClick={() => onAction('members_pending')}
                        >
                            <span aria-hidden="true" className="octane-handheld-groups__stat-dot" />
                            <span>{LocalizeText('group.pendingmembercount', ['amount'], [groupInformation.pendingRequestsCount.toString()])}</span>
                        </BaseButton>
                    )}
                </div>
                <nav className="octane-handheld-groups__rows">
                    <HandheldGroupRow icon="home" label={LocalizeText('group.linktobase')} onClick={() => onAction('homeroom')} />
                    <HandheldGroupRow icon="shop" label={LocalizeText('group.buyfurni')} onClick={() => onAction('furniture')} />
                    <HandheldGroupRow icon="groups" label={LocalizeText('group.showgroups')} onClick={() => onAction('popular_groups')} />
                    {groupInformation.hasForum && (
                        <HandheldGroupRow icon="forum" label={LocalizeText('group.showforum')} testId="group-info-forum" onClick={() => onAction('forum')} />
                    )}
                    {(groupInformation.isOwner || groupInformation.isAdmin) && (
                        <HandheldGroupRow
                            icon="plus"
                            label={GroupInvitationText.inviteFriendsTitle()}
                            testId="group-info-invite-friends"
                            onClick={() => onAction('invite_friends')}
                        />
                    )}
                    {isOwner && (
                        <HandheldGroupRow icon="settings" label={LocalizeText('group.manage')} testId="group-info-manage" onClick={() => onAction('manage')} />
                    )}
                    {canDelete && (
                        <HandheldGroupRow icon="trash" label={LocalizeText('group.delete')} testId="group-info-delete" tone="danger" onClick={onDelete} />
                    )}
                </nav>
            </div>
            {(role || action || isPending) && (
                <footer className="octane-handheld-groups__bar">
                    {role && (
                        <span className="octane-handheld-groups__role">
                            <img alt="" draggable={false} src={role.icon} />
                            <span>{LocalizeText(role.text)}</span>
                        </span>
                    )}
                    {isPending && <span className="octane-handheld-groups__role is-pending">{LocalizeText('group.membershippending')}</span>}
                    {action && (
                        <BaseButton className={`octane-handheld-groups__button ${action.tone}`} data-testid="group-info-action" onClick={action.onClick}>
                            {action.label}
                        </BaseButton>
                    )}
                </footer>
            )}
        </div>
    );
};
