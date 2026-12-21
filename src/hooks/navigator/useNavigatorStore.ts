import {
    CanCreateRoomEventEvent,
    CantConnectMessageParser,
    CategoriesWithVisitorCountEvent,
    CreateLinkEvent,
    FavouriteChangedEvent,
    FavouritesEvent,
    FlatCreatedEvent,
    FollowFriendMessageComposer,
    GenericErrorEvent,
    GetGuestRoomMessageComposer,
    GetGuestRoomResultEvent,
    GetRoomSessionManager,
    GetSessionDataManager,
    GetUserEventCatsMessageComposer,
    GetUserFlatCatsMessageComposer,
    HabboWebTools,
    LegacyExternalInterface,
    type NavigatorCategoryDataParser,
    type NavigatorEventCategoryDataParser,
    NavigatorHomeRoomEvent,
    NavigatorLiftedEvent,
    NavigatorMetadataEvent,
    NavigatorOpenRoomCreatorEvent,
    type NavigatorSavedSearch,
    NavigatorSearchesEvent,
    type NavigatorTopLevelContext,
    OctaneEventType,
    RoomDataParser,
    RoomEnterErrorEvent,
    RoomEntryInfoMessageEvent,
    RoomForwardEvent,
    RoomScoreEvent,
    RoomSettingsUpdatedEvent,
    SecurityLevel,
    UserEventCatsEvent,
    UserFlatCatsEvent,
    UserInfoEvent,
    UserPermissionsEvent
} from '@octane/renderer';
import { useCallback, useRef, useState } from 'react';
import {
    CreateRoomSession,
    GenericErrorCode,
    GetConfigurationValue,
    GetRenamedConfigurationValue,
    type INavigatorData,
    type INavigatorLiftedRoom,
    IsAnyRoomController,
    LocalizeText,
    localizeWithFallback,
    NotificationAlertType,
    SendMessageComposer,
    TryVisitRoom,
    toNavigatorLiftedRooms,
    VisitDesktop
} from '../../api';
import { useMessageEvent, useOctaneEvent } from '../events';
import { useNotificationActions } from '../notification';
import { useRoomEnterOnce } from '../rooms/useRoomEnterOnce';
import { useNavigatorFavouritesStore } from './navigatorFavouritesStore';
import { useNavigatorUiStore } from './navigatorUiStore';

/**
 * Whether a {@link GetGuestRoomResultEvent} carrying roomEnter may become the current
 * room's data.
 *
 * The server answers roomEnter for any request that is not exactly
 * `(roomId, false, true)`, so an answer about a different room - the furni room link
 * asking about the room it points at, say - used to point room info, settings, the word
 * filter and favourites at a room the user is not in.
 */
/** Whether a RoomSettingsUpdated for {@link updatedRoomId} concerns the room the player is in. */
export const refreshesEnteredRoom = (currentRoomId: number, updatedRoomId: number): boolean => currentRoomId > 0 && currentRoomId === updatedRoomId;

export const adoptsEnteredRoom = (currentRoomId: number, answeredRoomId: number): boolean => !currentRoomId || currentRoomId === answeredRoomId;

export const useNavigatorStore = () => {
    const [categories, setCategories] = useState<NavigatorCategoryDataParser[]>(null);
    const [eventCategories, setEventCategories] = useState<NavigatorEventCategoryDataParser[]>(null);
    const [topLevelContext, setTopLevelContext] = useState<NavigatorTopLevelContext>(null);
    const [topLevelContexts, setTopLevelContexts] = useState<NavigatorTopLevelContext[]>(null);
    const [navigatorSearches, setNavigatorSearches] = useState<NavigatorSavedSearch[]>(null);
    const [categoryVisitorCounts, setCategoryVisitorCounts] = useState<Map<number, number>>(null);
    const [categoryMaxVisitorCounts, setCategoryMaxVisitorCounts] = useState<Map<number, number>>(null);
    const [liftedRooms, setLiftedRooms] = useState<INavigatorLiftedRoom[]>([]);
    const [navigatorData, setNavigatorData] = useState<INavigatorData>({
        settingsReceived: false,
        homeRoomId: 0,
        enteredGuestRoom: null,
        currentRoomOwner: false,
        currentRoomId: 0,
        currentRoomIsStaffPick: false,
        createdFlatId: 0,
        avatarId: 0,
        roomPicker: false,
        eventMod: false,
        currentRoomRating: 0,
        canRate: true
    });

    // Whether the navigator settings of this connection have arrived; the first ones forward the user to a room.
    const settingsReceivedRef = useRef(false);

    const { simpleAlert = null } = useNotificationActions();

    useMessageEvent<FavouritesEvent>(
        FavouritesEvent,
        useCallback((event) => {
            const parser = event.getParser();
            useNavigatorFavouritesStore.getState().setAll(parser.favoriteRoomIds || [], parser.limit);
        }, [])
    );

    useMessageEvent<FavouriteChangedEvent>(
        FavouriteChangedEvent,
        useCallback((event) => {
            const parser = event.getParser();
            useNavigatorFavouritesStore.getState().apply(parser.flatId, !!parser.added);
        }, [])
    );

    useMessageEvent<CanCreateRoomEventEvent>(
        CanCreateRoomEventEvent,
        useCallback(
            (event) => {
                const parser = event.getParser();
                if (parser.canCreate) return;
                simpleAlert(
                    LocalizeText(`navigator.cannotcreateevent.error.${parser.errorCode}`),
                    null,
                    null,
                    null,
                    LocalizeText('navigator.cannotcreateevent.title')
                );
            },
            [simpleAlert]
        )
    );

    useMessageEvent<UserInfoEvent>(
        UserInfoEvent,
        useCallback((event) => {
            SendMessageComposer(new GetUserFlatCatsMessageComposer());
            SendMessageComposer(new GetUserEventCatsMessageComposer());
        }, [])
    );

    useMessageEvent<UserPermissionsEvent>(
        UserPermissionsEvent,
        useCallback((event) => {
            const parser = event.getParser();
            setNavigatorData((prev) => ({
                ...prev,
                eventMod: parser.securityLevel >= SecurityLevel.MODERATOR,
                roomPicker: parser.permissions.size ? parser.permissions.get('acc_staff_pick') === 1 : parser.securityLevel >= SecurityLevel.COMMUNITY
            }));
        }, [])
    );

    useMessageEvent<RoomForwardEvent>(
        RoomForwardEvent,
        useCallback((event) => {
            const parser = event.getParser();
            TryVisitRoom(parser.roomId);
        }, [])
    );

    useMessageEvent<RoomEntryInfoMessageEvent>(
        RoomEntryInfoMessageEvent,
        useCallback((event) => {
            const parser = event.getParser();
            setNavigatorData((prev) => ({
                ...prev,
                enteredGuestRoom: null,
                currentRoomOwner: parser.isOwner,
                currentRoomId: parser.roomId
            }));
            SendMessageComposer(new GetGuestRoomMessageComposer(parser.roomId, true, false));
            if (LegacyExternalInterface.available) LegacyExternalInterface.call('legacyTrack', 'navigator', 'private', [parser.roomId]);
        }, [])
    );

    // AIR's onRoomInfoUpdated: the room the player is in had its settings changed (name, door, trading...), so its
    // info is asked again and the room info, the infostand trade rules and the like show the new values.
    useMessageEvent<RoomSettingsUpdatedEvent>(
        RoomSettingsUpdatedEvent,
        useCallback((event) => {
            const roomId = event.getParser()?.roomId ?? 0;

            if (!refreshesEnteredRoom(GetRoomSessionManager().getSession(-1)?.roomId ?? 0, roomId)) return;

            SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
        }, [])
    );

    const isFirstRoomEnter = useRoomEnterOnce();

    useMessageEvent<GetGuestRoomResultEvent>(
        GetGuestRoomResultEvent,
        useCallback(
            (event) => {
                const parser = event.getParser();
                if (parser.roomEnter) {
                    setNavigatorData((prev) => {
                        if (!adoptsEnteredRoom(prev.currentRoomId, parser.data.roomId)) return prev;

                        const next = { ...prev };
                        next.enteredGuestRoom = parser.data;
                        next.currentRoomIsStaffPick = parser.staffPick;
                        const isCreated = next.createdFlatId === parser.data.roomId;
                        // The data refreshes with every answer; the entry ad opens on the entry only, not on each refresh.
                        if (!isCreated && parser.data.displayRoomEntryAd && isFirstRoomEnter(parser.data.roomId)) {
                            const roomEnterAd = GetRenamedConfigurationValue<boolean>('roomenterad.octane.enabled', 'roomenterad.habblet.enabled', false);

                            if (roomEnterAd) HabboWebTools.openRoomEnterAd();
                        }
                        next.createdFlatId = 0;
                        return next;
                    });
                    return;
                }
                if (parser.roomForward && GetRoomSessionManager().getSession(-1)?.roomId === parser.data.roomId) {
                    // A forward to the room the player is already in is the server refreshing its data (a staff pick,
                    // a group created or deleted there): it used to reload the room, or show its door to visitors.
                    setNavigatorData((prev) => ({
                        ...prev,
                        enteredGuestRoom: parser.data,
                        currentRoomIsStaffPick: parser.staffPick
                    }));
                    return;
                }
                if (parser.roomForward) {
                    // Door-mode branches (DOORBELL_STATE / PASSWORD_STATE) are handled by useDoorState — skip them here.
                    const isOwner = parser.data.ownerName === GetSessionDataManager().userName;
                    if (!isOwner && !parser.isGroupMember) {
                        if (parser.data.doorMode === RoomDataParser.DOORBELL_STATE) return;
                        if (parser.data.doorMode === RoomDataParser.PASSWORD_STATE) return;
                    }
                    if (
                        parser.data.doorMode === RoomDataParser.NOOB_STATE &&
                        !GetSessionDataManager().isAmbassador &&
                        !GetSessionDataManager().isRealNoob &&
                        !IsAnyRoomController()
                    )
                        return;
                    CreateRoomSession(parser.data.roomId);
                    return;
                }
                setNavigatorData((prev) => ({
                    ...prev,
                    enteredGuestRoom: parser.data,
                    currentRoomIsStaffPick: parser.staffPick
                }));
            },
            [isFirstRoomEnter]
        )
    );

    useMessageEvent<RoomScoreEvent>(
        RoomScoreEvent,
        useCallback((event) => {
            const parser = event.getParser();
            setNavigatorData((prev) => ({
                ...prev,
                currentRoomRating: parser.totalLikes,
                canRate: parser.canLike
            }));
        }, [])
    );

    useMessageEvent<GenericErrorEvent>(
        GenericErrorEvent,
        useCallback(
            (event) => {
                const parser = event.getParser();
                // -100002 (wrong password) is handled by useDoorState — skip it here.
                switch (parser.errorCode) {
                    case GenericErrorCode.VIP_REQUIRED:
                        simpleAlert(
                            LocalizeText('navigator.alert.need.to.be.vip'),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            LocalizeText('generic.alert.title')
                        );
                        return;
                    case GenericErrorCode.ROOM_NAME_UNACCEPTABLE:
                        simpleAlert(
                            LocalizeText('navigator.alert.invalid_room_name'),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            LocalizeText('generic.alert.title')
                        );
                        return;
                    case 4011:
                        simpleAlert(
                            LocalizeText('navigator.alert.cannot_perm_ban'),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            LocalizeText('generic.alert.title')
                        );
                        return;
                    case 4013:
                        simpleAlert(
                            LocalizeText('navigator.alert.room_in_maintenance'),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            LocalizeText('generic.alert.title')
                        );
                        return;
                }
            },
            [simpleAlert]
        )
    );

    useMessageEvent<NavigatorMetadataEvent>(
        NavigatorMetadataEvent,
        useCallback((event) => {
            const parser = event.getParser();
            setTopLevelContexts(parser.topLevelContexts);
            setTopLevelContext(parser.topLevelContexts.length ? parser.topLevelContexts[0] : null);
            // Seed the query's tab code so useNavigatorSearch activates immediately
            useNavigatorUiStore.getState().setTab(parser.topLevelContexts[0]?.code ?? '');
        }, [])
    );

    useMessageEvent<UserFlatCatsEvent>(
        UserFlatCatsEvent,
        useCallback((event) => {
            const parser = event.getParser();
            setCategories(parser.categories);
        }, [])
    );

    useMessageEvent<UserEventCatsEvent>(
        UserEventCatsEvent,
        useCallback((event) => {
            const parser = event.getParser();
            setEventCategories(parser.categories);
        }, [])
    );

    useMessageEvent<FlatCreatedEvent>(
        FlatCreatedEvent,
        useCallback((event) => {
            const parser = event.getParser();
            CreateRoomSession(parser.roomId);
        }, [])
    );

    useOctaneEvent(
        OctaneEventType.SOCKET_RECONNECTING,
        useCallback(() => {
            settingsReceivedRef.current = false;
            setNavigatorData((prev) => ({ ...prev, settingsReceived: false }));
        }, [])
    );

    useMessageEvent<NavigatorHomeRoomEvent>(
        NavigatorHomeRoomEvent,
        useCallback((event) => {
            const parser = event.getParser();
            // Read from a ref: a value copied out of an updater is stale when React runs the updater later.
            const firstSettings = !settingsReceivedRef.current;
            settingsReceivedRef.current = true;
            setNavigatorData((prev) => ({ ...prev, homeRoomId: parser.homeRoomId, settingsReceived: true }));
            if (!firstSettings) return;
            if (GetRoomSessionManager().viewerSession) return;

            let forwardType = -1;
            let forwardId = -1;
            if (GetConfigurationValue<string>('friend.id') !== undefined && parseInt(GetConfigurationValue<string>('friend.id'), 10) > 0) {
                forwardType = 0;
                SendMessageComposer(new FollowFriendMessageComposer(parseInt(GetConfigurationValue<string>('friend.id'), 10)));
            }
            if (GetConfigurationValue<number>('forward.type') !== undefined && GetConfigurationValue<number>('forward.id') !== undefined) {
                forwardType = parseInt(GetConfigurationValue<string>('forward.type'), 10);
                forwardId = parseInt(GetConfigurationValue<string>('forward.id'), 10);
            }
            if (forwardType === 2) {
                TryVisitRoom(forwardId);
            } else if (forwardType === -1 && parser.roomIdToEnter > 0) {
                CreateLinkEvent('navigator/close');
                CreateRoomSession(parser.roomIdToEnter !== parser.homeRoomId ? parser.roomIdToEnter : parser.homeRoomId);
            }
        }, [])
    );

    useMessageEvent<RoomEnterErrorEvent>(
        RoomEnterErrorEvent,
        useCallback(
            (event) => {
                const parser = event.getParser();
                switch (parser.reason) {
                    case CantConnectMessageParser.REASON_FULL:
                        simpleAlert(
                            LocalizeText('navigator.guestroomfull.text'),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            LocalizeText('navigator.guestroomfull.title')
                        );
                        break;
                    case CantConnectMessageParser.REASON_QUEUE_ERROR:
                        simpleAlert(
                            LocalizeText(`room.queue.error.${parser.parameter}`),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            LocalizeText('room.queue.error.title')
                        );
                        break;
                    case CantConnectMessageParser.REASON_BANNED:
                        simpleAlert(LocalizeText('navigator.banned.text'), NotificationAlertType.DEFAULT, null, null, LocalizeText('navigator.banned.title'));
                        break;
                    case CantConnectMessageParser.REASON_BLOCKED:
                        simpleAlert(
                            localizeWithFallback('navigator.blocked.text', 'Sorry, the room owner has blocked you. You cannot enter this room.'),
                            NotificationAlertType.DEFAULT,
                            null,
                            null,
                            localizeWithFallback('navigator.blocked.title', 'Blocked by the room owner')
                        );
                        break;
                    case CantConnectMessageParser.REASON_CLOSED:
                        // Polaris: a friends-only door the player is not a friend of the owner for.
                        if (parser.parameter === 'friends_only') {
                            simpleAlert(
                                localizeWithFallback('navigator.friendsonly.text', "Only the room owner's friends can enter this room."),
                                NotificationAlertType.DEFAULT,
                                null,
                                null,
                                localizeWithFallback('navigator.friendsonly.title', 'Friends only')
                            );
                            break;
                        }
                        simpleAlert(LocalizeText('room.queue.error.title'), NotificationAlertType.DEFAULT, null, null, LocalizeText('room.queue.error.title'));
                        break;
                    default:
                        simpleAlert(LocalizeText('room.queue.error.title'), NotificationAlertType.DEFAULT, null, null, LocalizeText('room.queue.error.title'));
                        break;
                }
                if (GetRoomSessionManager().isReconnecting) return;
                VisitDesktop();
            },
            [simpleAlert]
        )
    );

    useMessageEvent<NavigatorOpenRoomCreatorEvent>(
        NavigatorOpenRoomCreatorEvent,
        useCallback((_event) => {
            CreateLinkEvent('navigator/show');
        }, [])
    );

    useMessageEvent<NavigatorSearchesEvent>(
        NavigatorSearchesEvent,
        useCallback((event) => {
            const parser = event.getParser();
            if (!parser) return;
            setNavigatorSearches(parser.searches);
        }, [])
    );

    useMessageEvent<CategoriesWithVisitorCountEvent>(
        CategoriesWithVisitorCountEvent,
        useCallback((event) => {
            const data = event.getParser()?.data;
            if (!data) return;

            setCategoryVisitorCounts(new Map(data.categoryToCurrentUserCountMap));
            setCategoryMaxVisitorCounts(new Map(data.categoryToMaxUserCountMap));
        }, [])
    );

    // AIR HabboNewNavigator: NavigatorLifted replaces the LiftDataContainer's rooms and refreshes the view.
    useMessageEvent<NavigatorLiftedEvent>(
        NavigatorLiftedEvent,
        useCallback((event) => {
            const parser = event.getParser();
            if (!parser) return;
            setLiftedRooms(toNavigatorLiftedRooms(parser.rooms));
        }, [])
    );

    return {
        categories,
        eventCategories,
        topLevelContext,
        topLevelContexts,
        navigatorSearches,
        categoryVisitorCounts,
        categoryMaxVisitorCounts,
        navigatorData,
        liftedRooms
    };
};
