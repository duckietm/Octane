import {
    ExtendedProfileChangedMessageEvent,
    GetSessionDataManager,
    RelationshipStatusInfoEvent,
    type RelationshipStatusInfoMessageParser,
    RoomEngineObjectEvent,
    RoomObjectCategory,
    RoomObjectType,
    UserCurrentBadgesComposer,
    UserCurrentBadgesEvent,
    UserProfileEvent,
    type UserProfileParser,
    UserRelationshipsComposer
} from '@octane/renderer';
import { type CSSProperties, type FC, useEffect, useRef, useState } from 'react';
import {
    applyUserAccent,
    CreateLinkEvent,
    findProfileBanner,
    GetRoomSession,
    GetUserProfile,
    getProfileAccentColor,
    hasProfileFeature,
    isLightProfileAccent,
    isProfileHiddenFromViewer,
    LocalizeText,
    loadProfileCustomizationData,
    localizeWithFallback,
    PROFILE_FEATURE_BANNER,
    type ProfileBannerEntry,
    parseProfileBackgroundStyle,
    profileBackgroundStyleCss,
    profileImageUrl,
    restoreUserAccent,
    SendMessageComposer
} from '../../api';
import pencilIcon from '../../assets/images/infostand/pencil-icon.png';
import { frankStop } from '../../assets/images/user-profile';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window/DraggableWindow';
import { HtmlContent } from '../../common/HtmlContent';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import { useBackgroundTone, useIsUserBlocked, useMessageEvent, useNotificationActions, useOctaneEvent, useUserDataSnapshot } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { OctaneCard } from '../../layout';
import { useProfileCustomizeStore } from '../../state/profileCustomizeStore';
import { GroupsContainerView } from './GroupsContainerView';
import { ProfileBannerMoveButton } from './ProfileBannerMoveButton';
import { ProfileBannerView } from './ProfileBannerView';
import { ProfileCustomizeView } from './ProfileCustomizeView';
import { UserContainerView } from './UserContainerView';

export const UserProfileView: FC = () => {
    const [userProfile, setUserProfile] = useState<UserProfileParser>(null);
    const [userBadges, setUserBadges] = useState<string[]>([]);
    const [userRelationships, setUserRelationships] = useState<RelationshipStatusInfoMessageParser>(null);
    // Official ExtendedProfileWindowCtrl: block_button / blocked_container run off the session
    // block list (BlockedUsersManager), not off the ignore list.
    const isBlocked = useIsUserBlocked(userProfile?.id ?? -1);
    const { showConfirm = null } = useNotificationActions();
    const { userId: viewerUserId } = useUserDataSnapshot();
    const [isCustomizing, setIsCustomizing] = useState(false);
    const [moveBannerRequest, setMoveBannerRequest] = useState(0);
    // Opened from the infostand's edit button: the customiser alone, without the profile window behind it.
    const [customizeOnly, setCustomizeOnly] = useState(false);
    const shownProfileId = useRef(0);
    // The profile the window holds, set as each answer is taken: read in the handler, not worked out inside a state
    // updater (React may run that later, and a refresh of the same profile then reset the customiser).
    const loadedProfileId = useRef(0);
    // Phone layout: the profile is a sheet in the phone's own look (HandheldSheetFrame), with the groups on a tab.
    const isHandheld = useIsHandheld();
    const [handheldTab, setHandheldTab] = useState<'profile' | 'groups'>('profile');
    const contentRef = useRef<HTMLDivElement>(null);
    // The window body's own colour, under a background picture that does not cover it all.
    const backgroundKey = userProfile
        ? userProfile.backgroundImage || userProfile.backgroundStyle || (userProfile.cardBackgroundId ? `card-${userProfile.cardBackgroundId}` : '')
        : '';
    const backgroundTone = useBackgroundTone(contentRef, backgroundKey, { r: 236, g: 232, b: 220 });
    const [banners, setBanners] = useState<ProfileBannerEntry[]>([]);
    const bannerId = userProfile?.bannerId ?? 0;

    useEffect(() => {
        if (!bannerId) return;

        let cancelled = false;

        void loadProfileCustomizationData().then((data) => {
            if (!cancelled) setBanners(data.banners);
        });

        return () => {
            cancelled = true;
        };
    }, [bannerId]);

    const onClose = () => {
        loadedProfileId.current = 0;
        setUserProfile(null);
        setUserBadges([]);
        setUserRelationships(null);
        setIsCustomizing(false);
        setCustomizeOnly(false);
    };

    // Official blockUser / unblockUser by user id, each behind its confirm
    // (extendedprofile.block_player / unblock_player).
    const toggleBlock = () => {
        if (!userProfile) return;

        const userId = userProfile.id;
        const key = isBlocked ? 'extendedprofile.unblock_player' : 'extendedprofile.block_player';
        const apply = () => (isBlocked ? GetSessionDataManager().unblockUser(userId) : GetSessionDataManager().blockUser(userId));

        showConfirm(
            // The pack stores the line breaks as literal "\n".
            localizeWithFallback(
                `${key}.desc`,
                isBlocked
                    ? localizeWithFallback('octane.user_profile.unblock_this_user', 'Unblock this user?')
                    : localizeWithFallback('octane.user_profile.block_this_user', 'Block this user?')
            ).replace(/\\n/g, '\n'),
            apply,
            null,
            null,
            null,
            localizeWithFallback(
                `${key}.title`,
                isBlocked
                    ? localizeWithFallback('octane.user_profile.unblock_user', 'Unblock user')
                    : localizeWithFallback('octane.user_profile.block_user', 'Block user')
            )
        );
    };

    const onLeaveGroup = () => {
        if (!userProfile || userProfile.id !== GetSessionDataManager().userId) return;

        GetUserProfile(userProfile.id);
    };

    const onOpenRooms = () => {
        if (!userProfile) return;

        CreateLinkEvent(`navigator/search/hotel_view/owner:${userProfile.username}`);
    };

    useMessageEvent<UserCurrentBadgesEvent>(UserCurrentBadgesEvent, (event) => {
        const parser = event.getParser();

        if (!userProfile || parser.userId !== userProfile.id) return;

        setUserBadges(parser.badges);
    });

    useMessageEvent<RelationshipStatusInfoEvent>(RelationshipStatusInfoEvent, (event) => {
        const parser = event.getParser();

        if (!userProfile || parser.userId !== userProfile.id) return;

        setUserRelationships(parser);
    });

    // The user's profile accent colours every window of their client, from the moment they log in.
    useEffect(() => {
        restoreUserAccent(GetSessionDataManager().userId);
    }, []);

    useMessageEvent<UserProfileEvent>(UserProfileEvent, (event) => {
        const parser = event.getParser();
        const ownUserId = GetSessionDataManager().userId;

        if (parser.id === ownUserId) applyUserAccent(ownUserId, parser.accentId ?? 0);

        const isSameProfile = loadedProfileId.current === parser.id;
        const isRefresh = parser.id === ownUserId && useProfileCustomizeStore.getState().takeRefresh();

        loadedProfileId.current = parser.id;
        setUserProfile(parser);

        if (!isSameProfile) {
            setUserBadges([]);
            setUserRelationships(null);
            setIsCustomizing(false);
            setHandheldTab('profile');
        }

        // Asked for by the infostand's edit button: the customiser opens by itself, unless the profile is already shown.
        if (parser.id === ownUserId && useProfileCustomizeStore.getState().take()) {
            setCustomizeOnly(shownProfileId.current !== parser.id);
            setIsCustomizing(true);
        } else if (!isRefresh) {
            // A saved customisation asks for the profile again: that refresh keeps a customiser opened from the
            // infostand on its own (it opened the whole profile window behind it).
            setCustomizeOnly(false);
        }

        SendMessageComposer(new UserCurrentBadgesComposer(parser.id));
        SendMessageComposer(new UserRelationshipsComposer(parser.id));
    });

    useMessageEvent<ExtendedProfileChangedMessageEvent>(ExtendedProfileChangedMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.userId !== userProfile?.id) return;

        GetUserProfile(parser.userId);
    });

    useOctaneEvent<RoomEngineObjectEvent>(RoomEngineObjectEvent.SELECTED, (event) => {
        if (!userProfile || customizeOnly) return;

        if (event.category !== RoomObjectCategory.UNIT) return;

        // a unit that already left the room (or no room session any more) has no user data: the profile then stays as it is
        const userData = GetRoomSession()?.userDataManager?.getUserDataByIndex(event.objectId);

        if (!userData || userData.type !== RoomObjectType.USER) return;

        if (userData.webID === userProfile.id) return;

        GetUserProfile(userData.webID);
    });

    // The profile window on screen, so a request from the infostand knows whether to open the customiser by itself.
    useEffect(() => {
        shownProfileId.current = userProfile && !customizeOnly ? userProfile.id : 0;
    }, [userProfile, customizeOnly]);

    if (!userProfile) return null;

    const cardBackgroundId = userProfile.cardBackgroundId ?? 0;
    const customBackground = userProfile.backgroundImage ?? '';
    // An uploaded background wins over the user's own style, which wins over the card background picked from the list.
    const ownStyle = customBackground ? null : parseProfileBackgroundStyle(userProfile.backgroundStyle);
    const cardBackgroundClass = customBackground
        ? 'profile-card-background octane-extended-profile-window__content--custom-background'
        : ownStyle
          ? 'octane-extended-profile-window__content--styled'
          : cardBackgroundId
            ? `profile-card-background card-background-${cardBackgroundId}`
            : '';
    const contentStyle = customBackground
        ? ({ backgroundImage: `url(${profileImageUrl(customBackground)})` } as CSSProperties)
        : ownStyle
          ? (profileBackgroundStyleCss(ownStyle) as CSSProperties)
          : undefined;
    const showBanner = hasProfileFeature(userProfile, PROFILE_FEATURE_BANNER);
    const isOwnProfile = userProfile.id === viewerUserId;
    const accentColor = getProfileAccentColor(userProfile.accentId ?? 0);
    const accentStyle = accentColor ? ({ '--profile-accent': accentColor } as CSSProperties) : undefined;
    const customizeLabel = localizeWithFallback('extendedprofile.customize.title', 'Customise profile');
    const customizeView = isOwnProfile && isCustomizing && (
        <ProfileCustomizeView
            userProfile={userProfile}
            moveBannerRequest={moveBannerRequest}
            onClose={() => (customizeOnly ? onClose() : setIsCustomizing(false))}
        />
    );
    const groupsContent = isProfileHiddenFromViewer(userProfile, viewerUserId) ? (
        <p className="octane-extended-profile__hidden-notice">
            {localizeWithFallback('profile.full_profile_hidden', 'The full profile of this user is hidden')}
        </p>
    ) : (
        <GroupsContainerView fullWidth groups={userProfile.groups} itsMe={userProfile.id === viewerUserId} onLeaveGroup={onLeaveGroup} />
    );
    const blockedOverlay = isBlocked && (
        // Official blocked_container: the drama text, whose "event:profile/unblock" link
        // opens the unblock confirm (it carries no href, so it is never followed as a
        // page), and Frank's stop sign.
        <div className="octane-extended-profile__blocked-overlay">
            <HtmlContent
                html={localizeWithFallback('extendedprofile.blocked', 'You are blocking this user. <a href="event:profile/unblock">Unblock</a>')
                    .split(' href="event:profile/unblock"')
                    .join('')}
                policy="text"
                render={
                    // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the link in the text is the control; the element hands its click to the unblock action, which the profile's block button has too
                    <div
                        className="octane-extended-profile__blocked-text"
                        onClick={(event) => {
                            if (!(event.target as HTMLElement).closest('a')) return;

                            event.preventDefault();
                            toggleBlock();
                        }}
                    />
                }
            />
            <img className="octane-extended-profile__blocked-frank" src={frankStop} alt="" draggable={false} />
        </div>
    );

    if (isHandheld) {
        // The owner always gets the strip (empty until a banner is picked), so the customise button has its place.
        const hasBanner = showBanner && (isOwnProfile || !!userProfile.bannerImage || !!findProfileBanner(banners, userProfile.bannerId ?? 0));

        return (
            <NativeTextTree>
                {!customizeOnly && (
                    <DraggableWindow handheldSheet uniqueKey="octane-user-profile">
                        <HandheldSheetFrame
                            activeTab={handheldTab}
                            className={`octane-handheld-profile${accentColor ? ' has-profile-accent' : ''}${isLightProfileAccent(userProfile.accentId ?? 0) ? ' has-light-accent' : ''}`}
                            icon="icon-me-profile"
                            style={accentStyle}
                            tabs={[
                                { id: 'profile', label: LocalizeText('extendedprofile.caption') },
                                { id: 'groups', label: localizeWithFallback('octane.handheld.profile.groups', 'Groups') }
                            ]}
                            tabsLabel={LocalizeText('extendedprofile.caption')}
                            title={LocalizeText('extendedprofile.caption')}
                            onClose={onClose}
                            onTab={(tab) => setHandheldTab(tab === 'groups' ? 'groups' : 'profile')}
                        >
                            {/* The user's own window background (uploaded picture, own style or a gallery card), behind the cards. */}
                            <div
                                ref={contentRef}
                                aria-hidden="true"
                                className={`octane-handheld-profile__backdrop ${cardBackgroundClass}`}
                                data-testid="profile-backdrop"
                                style={contentStyle}
                            >
                                {ownStyle && ownStyle.pattern > 0 && (
                                    <span className={`octane-extended-profile__style-pattern profile-card-background card-background-${ownStyle.pattern}`} />
                                )}
                            </div>
                            <div className="octane-handheld-profile__scroll">
                                {handheldTab === 'profile' && (
                                    <UserContainerView
                                        banner={
                                            hasBanner && (
                                                <ProfileBannerView userProfile={userProfile} banners={banners} placeholder>
                                                    {isOwnProfile && (
                                                        <BaseButton
                                                            aria-label={customizeLabel}
                                                            className="octane-handheld-profile__customize"
                                                            onClick={() => setIsCustomizing(true)}
                                                        >
                                                            <img src={pencilIcon} alt="" draggable={false} />
                                                        </BaseButton>
                                                    )}
                                                </ProfileBannerView>
                                            )
                                        }
                                        userBadges={userBadges}
                                        userProfile={userProfile}
                                        userRelationships={userRelationships}
                                        isBlocked={isBlocked}
                                        onToggleBlock={toggleBlock}
                                        onOpenRooms={onOpenRooms}
                                        onClose={onClose}
                                        onCustomize={() => setIsCustomizing(true)}
                                    />
                                )}
                                {handheldTab === 'groups' && <section className="octane-handheld-profile__card is-groups">{groupsContent}</section>}
                            </div>
                            {blockedOverlay}
                        </HandheldSheetFrame>
                    </DraggableWindow>
                )}
                {customizeView}
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            {!customizeOnly && (
                <OctaneCard
                    className={`octane-extended-profile-window w-160 h-180 max-w-[96vw] max-h-[92vh]${accentColor ? ' has-profile-accent' : ''}${isLightProfileAccent(userProfile.accentId ?? 0) ? ' has-light-accent' : ''}`}
                    style={accentStyle}
                    uniqueKey="octane-user-profile"
                    handheldSheet
                >
                    <OctaneCard.Header headerText={LocalizeText('extendedprofile.caption')} onCloseClick={onClose} />
                    <OctaneCard.Content
                        ref={contentRef}
                        className={`octane-extended-profile-window__content overflow-hidden p-0! flex flex-col ${cardBackgroundClass}${backgroundTone ? ` has-${backgroundTone}-background` : ''}`}
                        style={contentStyle}
                    >
                        {ownStyle && ownStyle.pattern > 0 && (
                            <span
                                aria-hidden
                                className={`octane-extended-profile__style-pattern profile-card-background card-background-${ownStyle.pattern}`}
                            />
                        )}
                        {blockedOverlay}
                        {showBanner && (
                            <ProfileBannerView userProfile={userProfile} banners={banners}>
                                {isOwnProfile && isCustomizing && <ProfileBannerMoveButton onMove={() => setMoveBannerRequest((value) => value + 1)} />}
                                {isOwnProfile && (
                                    <Hint content={customizeLabel}>
                                        <BaseButton
                                            aria-label={customizeLabel}
                                            className="octane-extended-profile__banner-edit"
                                            type="button"
                                            onClick={() => setIsCustomizing((value) => !value)}
                                        >
                                            <img src={pencilIcon} alt="" draggable={false} />
                                        </BaseButton>
                                    </Hint>
                                )}
                            </ProfileBannerView>
                        )}
                        {/* Native text reads its colour when it is drawn: a new background tone draws it again. */}
                        <div key={backgroundTone ?? 'plain'} className="px-2.5 pt-2">
                            <UserContainerView
                                userBadges={userBadges}
                                userProfile={userProfile}
                                userRelationships={userRelationships}
                                isBlocked={isBlocked}
                                onToggleBlock={toggleBlock}
                                onOpenRooms={onOpenRooms}
                                onClose={onClose}
                                onCustomize={() => setIsCustomizing((value) => !value)}
                            />
                        </div>
                        <div className="octane-extended-profile-window__body octane-extended-profile-window__body--groups flex-1 overflow-hidden px-2.5 pb-2.5 pt-1.5">
                            <div className="octane-extended-profile-window__panel h-full p-2">{groupsContent}</div>
                        </div>
                    </OctaneCard.Content>
                </OctaneCard>
            )}
            {customizeView}
        </NativeTextTree>
    );
};
