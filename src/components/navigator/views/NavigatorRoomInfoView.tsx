import {
    CreateLinkEvent,
    GetCustomRoomFilterMessageComposer,
    GetGuestRoomMessageComposer,
    RemoveOwnRoomRightsRoomMessageComposer,
    RoomControllerLevel,
    RoomMuteComposer,
    RoomSettingsComposer,
    ToggleStaffPickMessageComposer,
    UpdateHomeRoomMessageComposer
} from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import {
    DispatchUiEvent,
    GetGroupInformation,
    GetUserProfile,
    isHousekeepingEnabled,
    LocalizeText,
    localizeWithFallback,
    ReportType,
    SendMessageComposer
} from '../../../api';
import weblinkIcon from '../../../assets/images/navigator/air/icon-weblink.png';
import removeRightsIcon from '../../../assets/images/navigator/air/remove-rights.png';
import {
    Flex,
    LayoutBadgeImageView,
    LayoutRoomThumbnailView,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardView,
    Text,
    UserProfileIconView
} from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { prefetchOnIntent } from '../../../common/lazyPanel';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Hint } from '../../../common/Tooltip';
import { RoomWidgetThumbnailEvent } from '../../../events';
import {
    isRaidProtectionFeatureEnabled,
    useHasPermission,
    useHelp,
    useNavigatorData,
    useNavigatorFavourite,
    useRaidProtectionStore,
    useRoom,
    useUserDataSnapshot
} from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { classNames } from '../../../layout';
import { prefetchFloorplanEditor } from '../../floorplan-editor/floorplanEditorPanelLoader';
import { HandheldRoomInfoView } from './HandheldRoomInfoView';

export interface NavigatorRoomInfoViewProps {
    onCloseClick: () => void;
}

export const NavigatorRoomInfoView: FC<NavigatorRoomInfoViewProps> = (props) => {
    const { onCloseClick = null } = props;
    const [isRoomPicked, setIsRoomPicked] = useState(false);
    const [isRoomMuted, setIsRoomMuted] = useState(false);
    const { report = null } = useHelp('report');
    const { navigatorData } = useNavigatorData();
    const { roomSession = null } = useRoom('roomSession');
    const canManageAnyRoom = useHasPermission('acc_anyroomowner');
    const canUseRoomThumbnailCamera = useHasPermission('acc_camera');
    const canStaffPick = useHasPermission('acc_staff_pick');
    const canOpenHousekeeping = useHasPermission('acc_housekeeping') && isHousekeepingEnabled();
    const isHandheld = useIsHandheld();
    const { userId } = useUserDataSnapshot();

    const enteredRoomId = navigatorData?.enteredGuestRoom?.roomId ?? 0;
    // AIR refreshRaidProtectionButton: the room's capability packet says whether the viewer may manage it.
    const canManageRaidProtection =
        useRaidProtectionStore((state) => state.manageableRoomId > 0 && state.manageableRoomId === enteredRoomId) && isRaidProtectionFeatureEnabled();
    const { isFavourite: isRoomInFavouritesList, toggle: toggleFavourite } = useNavigatorFavourite(enteredRoomId);

    useEffect(() => {
        if (!enteredRoomId) return;
        SendMessageComposer(new GetGuestRoomMessageComposer(enteredRoomId, false, false));
    }, [enteredRoomId]);

    const hasPermission = (permission: string) => {
        if (!navigatorData?.enteredGuestRoom) return false;

        switch (permission) {
            case 'settings':
                return userId === navigatorData.enteredGuestRoom.ownerId || canManageAnyRoom;
            case 'mute_all':
                return !!navigatorData.enteredGuestRoom.canMute;
            case 'staff_pick':
                return canStaffPick;
            case 'floor':
                return roomSession?.controllerLevel >= RoomControllerLevel.GUEST;
            case 'guest':
                return roomSession?.controllerLevel === RoomControllerLevel.GUEST;
            default:
                return false;
        }
    };

    const processAction = (action: string, value?: string) => {
        if (!navigatorData?.enteredGuestRoom) return;

        const roomId = navigatorData.enteredGuestRoom.roomId;

        switch (action) {
            case 'set_home_room': {
                let newRoomId = -1;
                if (navigatorData.homeRoomId !== roomId) newRoomId = roomId;
                if (newRoomId > 0) SendMessageComposer(new UpdateHomeRoomMessageComposer(newRoomId));
                return;
            }
            case 'navigator_search_tag':
                CreateLinkEvent(`navigator/tag/${value}`);
                return;
            case 'open_room_thumbnail_camera':
                DispatchUiEvent(new RoomWidgetThumbnailEvent(RoomWidgetThumbnailEvent.TOGGLE_THUMBNAIL));
                return;
            case 'open_group_info':
                GetGroupInformation(navigatorData.enteredGuestRoom.habboGroupId);
                return;
            case 'toggle_room_link':
                CreateLinkEvent('navigator/toggle-room-link');
                return;
            case 'open_room_settings':
                SendMessageComposer(new RoomSettingsComposer(roomId));
                return;
            case 'toggle_pick':
                setIsRoomPicked((prev) => !prev);
                SendMessageComposer(new ToggleStaffPickMessageComposer(roomId));
                SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
                return;
            case 'toggle_mute':
                setIsRoomMuted((prev) => !prev);
                SendMessageComposer(new RoomMuteComposer());
                SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
                return;
            case 'raid_protection':
                // AIR onRaidProtectionSettingsClick: the link opens the settings, the room info closes.
                CreateLinkEvent(`navigator/raidprotection/${roomId}`);
                onCloseClick();
                return;
            case 'room_filter':
                SendMessageComposer(new GetCustomRoomFilterMessageComposer(roomId));
                return;
            case 'open_floorplan_editor':
                CreateLinkEvent('floor-editor/toggle');
                return;
            case 'report_room':
                report(ReportType.ROOM, { roomId, roomName: navigatorData.enteredGuestRoom.roomName });
                return;
            case 'room_favourite':
                toggleFavourite();
                SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
                return;
            case 'remove_rights':
                SendMessageComposer(new RemoveOwnRoomRightsRoomMessageComposer(roomId));
                return;
            case 'close':
                onCloseClick();
                return;
        }
    };

    useEffect(() => {
        if (!navigatorData) return;
        setIsRoomPicked(navigatorData.currentRoomIsStaffPick);
        if (navigatorData.enteredGuestRoom) setIsRoomMuted(navigatorData.enteredGuestRoom.allInRoomMuted);
    }, [navigatorData]);

    if (!navigatorData?.enteredGuestRoom) return null;

    if (isHandheld) {
        return (
            <HandheldRoomInfoView
                access={{
                    settings: hasPermission('settings'),
                    muteAll: hasPermission('mute_all'),
                    camera: hasPermission('settings') && canUseRoomThumbnailCamera,
                    favourite: userId !== navigatorData.enteredGuestRoom.ownerId,
                    removeRights: hasPermission('guest'),
                    raidProtection: canManageRaidProtection,
                    floorPlan: hasPermission('settings') || hasPermission('floor'),
                    staffPick: hasPermission('staff_pick'),
                    housekeeping: canOpenHousekeeping && enteredRoomId > 0
                }}
                isFavourite={isRoomInFavouritesList}
                isHome={navigatorData.homeRoomId === navigatorData.enteredGuestRoom.roomId}
                isMuted={isRoomMuted}
                isPicked={isRoomPicked}
                rating={navigatorData.currentRoomRating}
                room={navigatorData.enteredGuestRoom}
                onAction={processAction}
                onHousekeeping={() => CreateLinkEvent(`housekeeping/room/${enteredRoomId}`)}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                uniqueKey="navigator-room-info"
                className="octane-room-info min-w-0 w-[min(236px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]"
                isResizable={false}
            >
                <OctaneCardHeaderView headerText={LocalizeText('navigator.roomsettings.roominfo')} onCloseClick={() => processAction('close')} />
                <OctaneCardContentView className="octane-room-info__content text-black max-h-[calc(100vh-72px)]" overflow="auto">
                    <div className="octane-room-info__heading">
                        <Text bold className="octane-room-info__name">
                            {navigatorData.enteredGuestRoom.roomName}
                        </Text>
                        <Hint content={LocalizeText('navigator.room.popup.room.info.home')}>
                            <BaseButton
                                aria-label={LocalizeText('navigator.room.popup.room.info.home')}
                                type="button"
                                className={classNames(
                                    'octane-room-info__home shrink-0',
                                    navigatorData.homeRoomId === navigatorData.enteredGuestRoom.roomId && 'is-home'
                                )}
                                onClick={() => processAction('set_home_room')}
                            />
                        </Hint>
                    </div>
                    {navigatorData.enteredGuestRoom.showOwner && (
                        <Flex alignItems="center" gap={1} className="octane-room-info__meta">
                            <Text bold className="octane-room-info__caption">
                                {LocalizeText('navigator.roomownercaption')}
                            </Text>
                            <UserProfileIconView userId={navigatorData.enteredGuestRoom.ownerId} />
                            <Text
                                underline
                                className="border-0 bg-transparent p-0 text-left"
                                component={BaseButton}
                                onClick={() => GetUserProfile(navigatorData.enteredGuestRoom.ownerId)}
                            >
                                {navigatorData.enteredGuestRoom.ownerName}
                            </Text>
                        </Flex>
                    )}
                    <Flex alignItems="center" gap={1} className="octane-room-info__meta">
                        <Text bold className="octane-room-info__caption">
                            {LocalizeText('navigator.roomrating')}
                        </Text>
                        <Text>{navigatorData.currentRoomRating}</Text>
                    </Flex>
                    {navigatorData.enteredGuestRoom.tags?.length > 0 && (
                        <div className="octane-room-info__tags">
                            {navigatorData.enteredGuestRoom.tags.map((tag) => (
                                <BaseButton key={tag} className="octane-navigator-air__tag" onClick={() => processAction('navigator_search_tag', tag)}>
                                    #{tag}
                                </BaseButton>
                            ))}
                        </div>
                    )}
                    <Text className="octane-room-info__description">{navigatorData.enteredGuestRoom.description}</Text>
                    <LayoutRoomThumbnailView
                        className="octane-room-info__thumbnail"
                        customUrl={navigatorData.enteredGuestRoom.officialRoomPicRef}
                        roomId={navigatorData.enteredGuestRoom.roomId}
                    >
                        {hasPermission('settings') && canUseRoomThumbnailCamera && (
                            <Hint content={LocalizeText('navigator.thumbnail.camera.title')}>
                                <BaseButton
                                    type="button"
                                    className="octane-room-info__camera octane-icon icon-camera-small absolute bottom-0 right-0 m-1"
                                    aria-label={LocalizeText('navigator.thumbnail.camera.title')}
                                    onClick={() => processAction('open_room_thumbnail_camera')}
                                />
                            </Hint>
                        )}
                    </LayoutRoomThumbnailView>
                    <Flex className="octane-room-info__quick-actions" gap={1} justifyContent="center">
                        {userId !== navigatorData.enteredGuestRoom.ownerId && (
                            <Hint content={LocalizeText('navigator.room.popup.room.info.favorite')}>
                                <BaseButton
                                    aria-label={LocalizeText('navigator.room.popup.room.info.favorite')}
                                    aria-pressed={isRoomInFavouritesList}
                                    className={classNames(
                                        'octane-icon cursor-pointer border-0 bg-transparent p-0',
                                        isRoomInFavouritesList ? 'icon-group-favorite' : 'icon-group-not-favorite'
                                    )}
                                    type="button"
                                    onClick={() => processAction('room_favourite')}
                                />
                            </Hint>
                        )}
                        {hasPermission('guest') && (
                            <Hint content={LocalizeText('navigator.roominfo.removerights.tooltip')}>
                                <BaseButton
                                    aria-label={LocalizeText('navigator.roominfo.removerights.tooltip')}
                                    type="button"
                                    className="border-0 bg-transparent p-0 cursor-pointer"
                                    onClick={() => processAction('remove_rights')}
                                >
                                    <img src={removeRightsIcon} alt="" width={17} height={22} />
                                </BaseButton>
                            </Hint>
                        )}
                    </Flex>
                    <Flex
                        pointer
                        alignItems="center"
                        component={BaseButton}
                        gap={1}
                        className="octane-room-info__room-link border-0 bg-transparent p-0 text-left"
                        onClick={() => processAction('toggle_room_link')}
                    >
                        <img src={weblinkIcon} alt="" />
                        <Text underline>{LocalizeText('navigator.embed.caption')}</Text>
                    </Flex>
                    {navigatorData.enteredGuestRoom.habboGroupId > 0 && (
                        <Flex
                            pointer
                            alignItems="center"
                            component={BaseButton}
                            gap={1}
                            className="octane-room-info__group border-0 bg-transparent p-0 text-left"
                            onClick={() => processAction('open_group_info')}
                        >
                            <LayoutBadgeImageView badgeCode={navigatorData.enteredGuestRoom.groupBadgeCode} className="flex-none" isGroup={true} />
                            <Text underline>{LocalizeText('navigator.guildbase', ['groupName'], [navigatorData.enteredGuestRoom.groupName])}</Text>
                        </Flex>
                    )}
                    <div className="octane-room-info__actions">
                        {hasPermission('settings') && (
                            <BaseButton
                                type="button"
                                className="octane-room-info__action habbo-btn-primary"
                                onClick={() => processAction('open_room_settings')}
                            >
                                {LocalizeText('navigator.roomsettings')}
                            </BaseButton>
                        )}
                        {canManageRaidProtection && (
                            <BaseButton type="button" className="octane-room-info__action habbo-btn-primary" onClick={() => processAction('raid_protection')}>
                                {localizeWithFallback('raid.protection.settings.button', 'Raid protection')}
                            </BaseButton>
                        )}
                        {hasPermission('settings') && (
                            <BaseButton type="button" className="octane-room-info__action habbo-btn-primary" onClick={() => processAction('room_filter')}>
                                {LocalizeText('navigator.roomsettings.roomfilter')}
                            </BaseButton>
                        )}
                        {(hasPermission('settings') || hasPermission('floor')) && (
                            <BaseButton
                                type="button"
                                className="octane-room-info__action habbo-btn-primary"
                                onClick={() => processAction('open_floorplan_editor')}
                                {...prefetchOnIntent(prefetchFloorplanEditor)}
                            >
                                {LocalizeText('open.floor.plan.editor')}
                            </BaseButton>
                        )}
                        {hasPermission('staff_pick') && (
                            <BaseButton type="button" className="octane-room-info__action habbo-btn-primary" onClick={() => processAction('toggle_pick')}>
                                {LocalizeText(isRoomPicked ? 'navigator.staffpicks.unpick' : 'navigator.staffpicks.pick')}
                            </BaseButton>
                        )}
                        <BaseButton type="button" className="octane-room-info__action habbo-btn-danger" onClick={() => processAction('report_room')}>
                            {LocalizeText('help.emergency.main.report.room')}
                        </BaseButton>
                        {hasPermission('mute_all') && (
                            <BaseButton type="button" className="octane-room-info__action habbo-btn-primary" onClick={() => processAction('toggle_mute')}>
                                {LocalizeText(isRoomMuted ? 'navigator.muteall_on' : 'navigator.muteall_off')}
                            </BaseButton>
                        )}
                        {canOpenHousekeeping && enteredRoomId > 0 && (
                            <BaseButton
                                type="button"
                                className="octane-room-info__action habbo-btn-primary"
                                onClick={() => CreateLinkEvent(`housekeeping/room/${enteredRoomId}`)}
                            >
                                {LocalizeText('housekeeping.menu.open_room')}
                            </BaseButton>
                        )}
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
