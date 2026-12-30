import { CreateLinkEvent, type RelationshipStatusInfoMessageParser, RequestFriendComposer, type UserProfileParser } from '@octane/renderer';
import { type FC, type ReactNode, useEffect, useMemo, useState } from 'react';
import {
    ensureBadgeLeaderboardLoaded,
    FriendlyTime,
    formatProfileValue,
    GetConfigurationValue,
    getBadgesRank,
    isProfileHiddenFromViewer,
    LocalizeText,
    localizeWithFallback,
    profileAvatarPose,
    SendMessageComposer
} from '../../api';
import { badgeEmblemDefault } from '../../assets/images/leaderboard_badge';
import { block as profileBlockIcon, level as profileLevelIcon, rooms as profileRoomsIcon } from '../../assets/images/user-profile';
import { LayoutBadgeImageView, Text, UserIdentityView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { HtmlContent } from '../../common/HtmlContent';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import { Hint } from '../../common/Tooltip';
import { useFriends, useUserDataSnapshot } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { ProfileAvatarFrameView } from './ProfileAvatarFrameView';
import { ProfileChangeNameLink } from './ProfileChangeNameLink';
import { RelationshipsContainerView } from './RelationshipsContainerView';

/** UserProfileParser.onlineStatus: 0 offline, 1 online, 2 online but hidden from others. */
const ONLINE_STATUS_HIDDEN = 2;

interface UserContainerViewProps {
    userProfile: UserProfileParser;
    userBadges?: string[];
    userRelationships?: RelationshipStatusInfoMessageParser;
    onOpenRooms?: () => void;
    /** Closes the profile window (the official find-friends link closes it). */
    onClose?: () => void;
    /** Official block_button / blocked_container: the user is on the session block list. */
    isBlocked?: boolean;
    onToggleBlock?: () => void;
    /** Opens the customiser of the own profile window (banner, background, border, accent). */
    onCustomize?: () => void;
    /** Phone layout: the banner, drawn as the top of the profile card. */
    banner?: ReactNode;
}

export const UserContainerView: FC<UserContainerViewProps> = (props) => {
    const {
        userProfile = null,
        userBadges = [],
        userRelationships = null,
        onOpenRooms = null,
        onClose = null,
        isBlocked = false,
        onToggleBlock = null,
        onCustomize = null,
        banner = null
    } = props;
    const borderId = userProfile.borderId ?? 0;
    const avatarPose = profileAvatarPose(userProfile);

    const { sentRequests = [], requestFriend = null, getFriend = null } = useFriends('sentRequests', 'requestFriend', 'getFriend');
    const isMyFriend = userProfile.isMyFriend || !!getFriend?.(userProfile.id);
    const requestSent = !isMyFriend && (userProfile.requestSent || sentRequests.includes(userProfile.id));
    const { userId: viewerUserId } = useUserDataSnapshot();
    const isOwnProfile = userProfile.id === viewerUserId;
    /** AIR levelRegion: the account level. On your own profile it also opens your achievements. */
    const levelLabel = localizeWithFallback('generic.level', 'Level');
    const handheldLevel = (
        <>
            <img src={profileLevelIcon} alt="" />
            <span className="octane-handheld-profile__cell-label">{levelLabel}</span>
            <span className="octane-handheld-profile__cell-value">{userProfile.level}</span>
        </>
    );
    const desktopLevel = (
        <>
            <img className="octane-extended-profile__summary-icon" src={profileLevelIcon} alt="" />
            <span className="octane-extended-profile__summary-label">{levelLabel}</span>
            <span className="octane-extended-profile__summary-value">{userProfile.level}</span>
        </>
    );
    // "Hide my profile": the server left the counts, last login and relationships out.
    const profileHidden = isProfileHiddenFromViewer(userProfile, viewerUserId);
    const canSendFriendRequest = !requestSent && !isOwnProfile && !isMyFriend;
    const selectedBadges = useMemo(() => [...userBadges].slice(0, 5), [userBadges]);
    const totalBadges = userProfile.totalBadges ?? userBadges.filter(Boolean).length;

    // Official badgeRank "(#N)" next to the badge count, read from the badge leaderboard.
    const [badgesRank, setBadgesRank] = useState(-1);

    useEffect(() => {
        let cancelled = false;

        setBadgesRank(-1);

        ensureBadgeLeaderboardLoaded()
            .then((leaderboard) => {
                if (!cancelled) setBadgesRank(getBadgesRank(leaderboard, userProfile.id));
            })
            .catch(() => {
                if (!cancelled) setBadgesRank(-1);
            });

        return () => {
            cancelled = true;
        };
    }, [userProfile.id]);

    const addFriend = () => {
        if (!requestFriend?.(userProfile.id, userProfile.username)) SendMessageComposer(new RequestFriendComposer(userProfile.username));
    };

    const showScore = GetConfigurationValue<boolean>('activity.point.display.enabled', true) !== false;
    const showRelationships = GetConfigurationValue<boolean>('relationship.status.enabled', true) !== false;
    const isStatusHidden = userProfile.onlineStatus === ONLINE_STATUS_HIDDEN;
    const statusIcon = <i className={`octane-icon ${isStatusHidden ? 'icon-pf-hidden' : userProfile.isOnline ? 'icon-pf-online' : 'icon-pf-offline'}`} />;

    // Phone layout: the same profile as cards in the phone's own look (HandheldProfile.css).
    const isHandheld = useIsHandheld();

    if (isHandheld) {
        const blockLabel = isBlocked
            ? localizeWithFallback('extendedprofile.unblock_player.title', 'Unblock user')
            : localizeWithFallback('extendedprofile.block_player.title', 'Block user');
        const metaLabel = (key: string) => <HtmlContent html={LocalizeText(key).replace(/%\w+%/g, '').trim()} policy="text" />;

        return (
            <NativeTextTree>
                <div className={`octane-handheld-profile__columns${isBlocked ? ' is-blocked' : ''}`}>
                    <div className="octane-handheld-profile__main">
                        <section className={`octane-handheld-profile__card is-hero${banner ? ' has-banner' : ''}`}>
                            {banner}
                            <div className="octane-handheld-profile__identity">
                                <div className="octane-handheld-profile__picture" data-testid="profile-picture">
                                    <ProfileAvatarFrameView
                                        figure={userProfile.figure}
                                        backgroundId={userProfile.backgroundId}
                                        standId={userProfile.standId}
                                        overlayId={userProfile.overlayId}
                                        borderId={borderId}
                                        direction={avatarPose.direction}
                                        offsetX={avatarPose.offsetX}
                                        offsetY={avatarPose.offsetY}
                                    />
                                </div>
                                <div className="octane-handheld-profile__copy">
                                    <UserIdentityView
                                        className="octane-handheld-profile__username"
                                        displayOrder={userProfile.displayOrder}
                                        nickIcon={userProfile.nickIcon}
                                        prefixColor={userProfile.prefixColor}
                                        prefixEffect={userProfile.prefixEffect}
                                        prefixFont={userProfile.prefixFont}
                                        prefixIcon={userProfile.prefixIcon}
                                        prefixText={userProfile.prefixText}
                                        username={userProfile.username}
                                    />
                                    <p className="octane-handheld-profile__motto">{userProfile.motto || '\u00A0'}</p>
                                    <p className="octane-handheld-profile__meta">
                                        {metaLabel('extendedprofile.created')} {userProfile.registration}
                                    </p>
                                    <p className="octane-handheld-profile__meta">
                                        {metaLabel('extendedprofile.last.login')}{' '}
                                        {formatProfileValue(userProfile.secondsSinceLastVisit, profileHidden, (seconds) =>
                                            FriendlyTime.format(seconds, '.ago')
                                        )}
                                    </p>
                                    {showScore && (
                                        <p className="octane-handheld-profile__meta">
                                            <b>{LocalizeText('extendedprofile.achievementscore')}</b> {userProfile.achievementPoints}
                                        </p>
                                    )}
                                    <div className="octane-handheld-profile__status">
                                        {statusIcon}
                                        {!canSendFriendRequest && (
                                            <>
                                                <i className="octane-icon icon-pf-tick" />
                                                <span className="octane-handheld-profile__status-text">
                                                    {isOwnProfile && LocalizeText('extendedprofile.me')}
                                                    {isMyFriend && LocalizeText('extendedprofile.friend')}
                                                    {requestSent && LocalizeText('extendedprofile.friendrequestsent')}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="octane-handheld-profile__badges">
                                {[0, 1, 2, 3, 4].map((index) => (
                                    <BaseButton key={index} className="octane-handheld-profile__badge-slot">
                                        {selectedBadges[index] && (
                                            <LayoutBadgeImageView badgeCode={selectedBadges[index]} highlightRarity showInfo showRarityInfo />
                                        )}
                                    </BaseButton>
                                ))}
                            </div>
                            {isOwnProfile && (
                                <div className="octane-handheld-profile__actions">
                                    <BaseButton className="octane-handheld-profile__action" onClick={() => CreateLinkEvent('avatar-editor/show')}>
                                        {LocalizeText('extended.profile.change.looks')}
                                    </BaseButton>
                                    <BaseButton className="octane-handheld-profile__action" onClick={() => CreateLinkEvent('inventory/show/badges')}>
                                        {LocalizeText('extended.profile.change.badges')}
                                    </BaseButton>
                                    <ProfileChangeNameLink className="octane-handheld-profile__action" />
                                    {onCustomize && (
                                        <BaseButton className="octane-handheld-profile__action is-wide" onClick={onCustomize}>
                                            {localizeWithFallback('extendedprofile.customize.title', 'Customise profile')}
                                        </BaseButton>
                                    )}
                                </div>
                            )}
                            {!isOwnProfile && (canSendFriendRequest || onToggleBlock) && (
                                <div className="octane-handheld-profile__actions">
                                    {canSendFriendRequest && (
                                        <BaseButton className="octane-handheld-profile__action is-primary" onClick={addFriend}>
                                            {LocalizeText('extendedprofile.addasafriend')}
                                        </BaseButton>
                                    )}
                                    {onToggleBlock && (
                                        <ToggleButton
                                            className={`octane-handheld-profile__action is-block${isBlocked ? ' is-active' : ''}`}
                                            pressed={isBlocked}
                                            onClick={onToggleBlock}
                                        >
                                            <img src={profileBlockIcon} alt="" draggable={false} />
                                            <span>{blockLabel}</span>
                                        </ToggleButton>
                                    )}
                                </div>
                            )}
                        </section>
                        <div className="octane-handheld-profile__cells">
                            <BaseButton className="octane-handheld-profile__cell" onClick={onOpenRooms}>
                                <img src={profileRoomsIcon} alt="" />
                                <span className="octane-handheld-profile__cell-label">{LocalizeText('extendedprofile.rooms')}</span>
                            </BaseButton>
                            <BaseButton className="octane-handheld-profile__cell" onClick={() => CreateLinkEvent('badge-leaderboard/show')}>
                                <img className="is-badge" src={badgeEmblemDefault} alt="" />
                                <span className="octane-handheld-profile__cell-label">{LocalizeText('inventory.badges')}</span>
                                <span className="octane-handheld-profile__cell-value">
                                    {totalBadges}
                                    {badgesRank > 0 ? ` (#${badgesRank})` : ''}
                                </span>
                            </BaseButton>
                            {isOwnProfile ? (
                                <BaseButton className="octane-handheld-profile__cell" onClick={() => CreateLinkEvent('achievements/toggle')}>
                                    {handheldLevel}
                                </BaseButton>
                            ) : (
                                <div className="octane-handheld-profile__cell is-static">{handheldLevel}</div>
                            )}
                        </div>
                    </div>
                    <section className="octane-handheld-profile__card is-friends">
                        <HtmlContent
                            html={LocalizeText('extendedprofile.friends.count', ['count'], [formatProfileValue(userProfile.friendsCount, profileHidden)])}
                            policy="text"
                            render={<p className="octane-handheld-profile__friends-count" />}
                        />
                        {showRelationships && <p className="octane-handheld-profile__section-title">{LocalizeText('extendedprofile.relstatus')}</p>}
                        {profileHidden && (
                            <p className="octane-handheld-profile__note">
                                {localizeWithFallback('profile.full_profile_hidden', 'The full profile of this user is hidden')}
                            </p>
                        )}
                        {showRelationships && !profileHidden && userRelationships && (
                            <RelationshipsContainerView relationships={userRelationships} onClose={onClose} />
                        )}
                        {showRelationships && !profileHidden && !userRelationships && (
                            <p className="octane-handheld-profile__note">{LocalizeText('generic.loading')}</p>
                        )}
                    </section>
                </div>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <div className={`octane-extended-profile${isBlocked ? ' is-blocked' : ''}`}>
                {!isOwnProfile && onToggleBlock && (
                    <Hint
                        content={
                            isBlocked
                                ? localizeWithFallback('extendedprofile.unblock_player.title', 'Unblock user')
                                : localizeWithFallback('extendedprofile.block_player.title', 'Block user')
                        }
                    >
                        <ToggleButton
                            aria-label={
                                isBlocked
                                    ? localizeWithFallback('extendedprofile.unblock_player.title', 'Unblock user')
                                    : localizeWithFallback('extendedprofile.block_player.title', 'Block user')
                            }
                            type="button"
                            className={`octane-extended-profile__block-button${isBlocked ? ' is-active' : ''}`}
                            pressed={isBlocked}
                            onClick={onToggleBlock}
                        >
                            {/* The official extended_profile_block_icon, 16x16. */}
                            <img src={profileBlockIcon} alt="" draggable={false} />
                        </ToggleButton>
                    </Hint>
                )}
                <div className="octane-extended-profile__top">
                    <div className="octane-extended-profile__left">
                        <div className="octane-extended-profile__identity">
                            <ProfileAvatarFrameView
                                figure={userProfile.figure}
                                backgroundId={userProfile.backgroundId}
                                standId={userProfile.standId}
                                overlayId={userProfile.overlayId}
                                borderId={borderId}
                                direction={avatarPose.direction}
                                offsetX={avatarPose.offsetX}
                                offsetY={avatarPose.offsetY}
                            />
                            <div className="octane-extended-profile__identity-copy">
                                <UserIdentityView
                                    className="octane-extended-profile__username"
                                    displayOrder={userProfile.displayOrder}
                                    nickIcon={userProfile.nickIcon}
                                    prefixColor={userProfile.prefixColor}
                                    prefixEffect={userProfile.prefixEffect}
                                    prefixFont={userProfile.prefixFont}
                                    prefixIcon={userProfile.prefixIcon}
                                    prefixText={userProfile.prefixText}
                                    username={userProfile.username}
                                />
                                <p className="octane-extended-profile__motto">{userProfile.motto || '\u00A0'}</p>
                                <p className="octane-extended-profile__meta">
                                    <HtmlContent html={LocalizeText('extendedprofile.created').replace(/%\w+%/g, '').trim()} policy="text" />{' '}
                                    {userProfile.registration}
                                </p>
                                <p className="octane-extended-profile__meta">
                                    <HtmlContent html={LocalizeText('extendedprofile.last.login').replace(/%\w+%/g, '').trim()} policy="text" />{' '}
                                    {formatProfileValue(userProfile.secondsSinceLastVisit, profileHidden, (seconds) => FriendlyTime.format(seconds, '.ago'))}
                                </p>
                                {showScore && (
                                    <p className="octane-extended-profile__meta octane-extended-profile__meta--strong">
                                        <b>{LocalizeText('extendedprofile.achievementscore')}</b> {userProfile.achievementPoints}
                                    </p>
                                )}
                                <div className="octane-extended-profile__status">
                                    <div className="octane-extended-profile__presence">{statusIcon}</div>
                                    <div className="octane-extended-profile__status-copy">
                                        {canSendFriendRequest && (
                                            <BaseButton className="octane-extended-profile__friend-button" type="button" onClick={addFriend}>
                                                {LocalizeText('extendedprofile.addasafriend')}
                                            </BaseButton>
                                        )}
                                        {!canSendFriendRequest && (
                                            <>
                                                <i className="octane-icon icon-pf-tick" />
                                                <span className="octane-extended-profile__status-text">
                                                    {isOwnProfile && LocalizeText('extendedprofile.me')}
                                                    {isMyFriend && LocalizeText('extendedprofile.friend')}
                                                    {requestSent && LocalizeText('extendedprofile.friendrequestsent')}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {isOwnProfile && (
                            <div className="octane-extended-profile__actions">
                                <BaseButton className="octane-extended-profile__link" type="button" onClick={() => CreateLinkEvent('avatar-editor/show')}>
                                    {LocalizeText('extended.profile.change.looks')}
                                </BaseButton>
                                <BaseButton className="octane-extended-profile__link" type="button" onClick={() => CreateLinkEvent('inventory/show/badges')}>
                                    {LocalizeText('extended.profile.change.badges')}
                                </BaseButton>
                                <ProfileChangeNameLink className="octane-extended-profile__link" />
                                {onCustomize && (
                                    <BaseButton className="octane-extended-profile__link" type="button" onClick={onCustomize}>
                                        {localizeWithFallback('extendedprofile.customize.title', 'Customise profile')}
                                    </BaseButton>
                                )}
                            </div>
                        )}

                        <div className="octane-extended-profile__badges">
                            {[0, 1, 2, 3, 4].map((index) => (
                                <BaseButton key={index} className="octane-extended-profile__badge-slot" type="button">
                                    {selectedBadges[index] && (
                                        <LayoutBadgeImageView badgeCode={selectedBadges[index]} highlightRarity showInfo showRarityInfo />
                                    )}
                                </BaseButton>
                            ))}
                        </div>
                    </div>

                    <div className="octane-extended-profile__separator" />

                    <div className="octane-extended-profile__right">
                        <HtmlContent
                            html={LocalizeText('extendedprofile.friends.count', ['count'], [formatProfileValue(userProfile.friendsCount, profileHidden)])}
                            policy="text"
                            render={<p className="text-sm leading-none" />}
                        />
                        {showRelationships && <p className="octane-extended-profile__relationships-label">{LocalizeText('extendedprofile.relstatus')}</p>}
                        {profileHidden && (
                            <Text small variant="muted">
                                {localizeWithFallback('profile.full_profile_hidden', 'The full profile of this user is hidden')}
                            </Text>
                        )}
                        {showRelationships && !profileHidden && userRelationships && (
                            <RelationshipsContainerView relationships={userRelationships} onClose={onClose} />
                        )}
                        {showRelationships && !profileHidden && !userRelationships && (
                            <Text small variant="muted">
                                {LocalizeText('generic.loading')}
                            </Text>
                        )}
                    </div>
                </div>

                <div className="octane-extended-profile__summary-bar">
                    <BaseButton className="octane-extended-profile__summary-button" type="button" onClick={onOpenRooms}>
                        <img className="octane-extended-profile__summary-icon" src={profileRoomsIcon} alt="" />
                        <span className="octane-extended-profile__summary-label">{LocalizeText('extendedprofile.rooms')}</span>
                    </BaseButton>
                    <BaseButton
                        className="octane-extended-profile__summary-button octane-extended-profile__summary-button--center"
                        type="button"
                        onClick={() => CreateLinkEvent('badge-leaderboard/show')}
                    >
                        <img className="octane-extended-profile__summary-icon octane-extended-profile__summary-icon--badge" src={badgeEmblemDefault} alt="" />
                        <span className="octane-extended-profile__summary-label">{LocalizeText('inventory.badges')}</span>
                        <span className="octane-extended-profile__summary-value">{totalBadges}</span>
                        {badgesRank > 0 && <span className="octane-extended-profile__summary-rank">(#{badgesRank})</span>}
                    </BaseButton>
                    {isOwnProfile ? (
                        <BaseButton
                            className="octane-extended-profile__summary-button octane-extended-profile__summary-button--center"
                            type="button"
                            onClick={() => CreateLinkEvent('achievements/toggle')}
                        >
                            {desktopLevel}
                        </BaseButton>
                    ) : (
                        <div className="octane-extended-profile__summary-button is-static">{desktopLevel}</div>
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
