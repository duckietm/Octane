import {
    FigureUpdateEvent,
    FurnitureFloorAddEvent,
    FurnitureFloorUpdateEvent,
    FurnitureWallUpdateEvent,
    GetRoomEngine,
    GetSessionDataManager,
    type IRoomSession,
    RoomControllerLevel,
    RoomObjectCategory,
    RoomObjectType,
    RoomObjectVariable,
    RoomUnitDanceEvent,
    RoomUnitEffectEvent,
    RoomUnitExpressionEvent,
    RoomUnitHandItemEvent,
    RoomUnitInfoEvent,
    RoomUnitStatusEvent,
    WiredFurniRuntimeStateEvent
} from '@octane/renderer';
import { useCallback, useEffect, useState } from 'react';
import { AvatarInfoUtilities } from '../../api';
import { WIRED_INSPECTION_REFRESH_MS } from '../../components/wired-tools/WiredCreatorTools.constants';
import type {
    InspectionElementType,
    InspectionFurniLiveState,
    InspectionUserLiveState,
    WiredToolsTab
} from '../../components/wired-tools/WiredCreatorTools.types';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useMessageEvent } from '../events';
import { useObjectSelectedEvent } from '../rooms/engine/useObjectSelectedEvent';

export interface WiredInspectionSelectionOptions {
    roomSession: IRoomSession | null;
    isVisible: boolean;
    activeTab: WiredToolsTab;
    inspectionType: InspectionElementType;
    /** "Keep selected": a click in the room does not change what is inspected. */
    keepSelected: boolean;
}

/**
 * What the inspection tab of the Wired creator tools looks at: the furni or user picked in the room (or through a
 * wiredmenu link), kept fresh from the room engine and the packets that change it (moves, state, figure, dance,
 * effect, hand item, expression, mute), plus the furni's server-side gravity.
 */
export const useWiredInspectionSelection = ({ roomSession, isVisible, activeTab, inspectionType, keepSelected }: WiredInspectionSelectionOptions) => {
    const selectedFurni = useWiredCreatorToolsUiStore((s) => s.selectedFurni);
    const setSelectedFurni = useWiredCreatorToolsUiStore((s) => s.setSelectedFurni);
    const setSelectedFurniLiveState = useWiredCreatorToolsUiStore((s) => s.setSelectedFurniLiveState);
    const selectedUser = useWiredCreatorToolsUiStore((s) => s.selectedUser);
    const setSelectedUser = useWiredCreatorToolsUiStore((s) => s.setSelectedUser);
    const setSelectedUserLiveState = useWiredCreatorToolsUiStore((s) => s.setSelectedUserLiveState);
    const selectedUserActionVersion = useWiredCreatorToolsUiStore((s) => s.selectedUserActionVersion);
    const setSelectedUserActionVersion = useWiredCreatorToolsUiStore((s) => s.setSelectedUserActionVersion);
    const [selectedFurniRuntimeState, setSelectedFurniRuntimeState] = useState<{
        itemId: number;
        key: string;
        value: number;
        supported: boolean;
    }>(null);
    const [furniInternalRevision, setFurniInternalRevision] = useState(0);
    const getFurniLiveState = useCallback(
        (objectId: number, category: number): InspectionFurniLiveState => {
            if (!roomSession) return null;

            const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, objectId, category);

            if (!roomObject) return null;

            const location = roomObject.getLocation();
            const rawRotation = Math.round(roomObject.getDirection().x / 45);

            return {
                positionX: Math.round(location?.x ?? 0),
                positionY: Math.round(location?.y ?? 0),
                altitude: Math.round(Number(location?.z ?? 0) * 100),
                rotation: ((rawRotation % 8) + 8) % 8,
                state: Number(roomObject.getState(0) ?? 0)
            };
        },
        [roomSession]
    );

    const getUserLiveState = useCallback(
        (roomIndex: number): InspectionUserLiveState => {
            if (!roomSession) return null;

            const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, roomIndex, RoomObjectCategory.UNIT);

            if (!roomObject) return null;

            const location = roomObject.getLocation();
            const rawDirection = Math.round(roomObject.getDirection().x / 45);

            return {
                positionX: Math.round(location?.x ?? 0),
                positionY: Math.round(location?.y ?? 0),
                altitude: Math.round(Number(location?.z ?? 0) * 100),
                direction: ((rawDirection % 8) + 8) % 8
            };
        },
        [roomSession]
    );

    const refreshSelectedUser = useCallback(
        (roomIndex: number = selectedUser?.roomIndex) => {
            if (roomIndex === null || roomIndex === undefined || !roomSession) return;

            const userData = roomSession.userDataManager.getUserDataByIndex(roomIndex);

            if (!userData) return;

            const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, roomIndex, RoomObjectCategory.UNIT);
            const gender = String(userData.sex || roomObject?.model.getValue<string>(RoomObjectVariable.GENDER) || 'U').toUpperCase();
            const isOwnUser = userData.webID === GetSessionDataManager().userId;
            const roomOwnerLevel = isOwnUser
                ? roomSession.controllerLevel
                : Number(roomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_FLAT_CONTROL) ?? 0);
            const hasRights = roomOwnerLevel >= RoomControllerLevel.GUEST;
            const isOwner = (isOwnUser && roomSession.isRoomOwner) || roomOwnerLevel >= RoomControllerLevel.ROOM_OWNER;
            const roomEntryMethod = userData.roomEntryMethod || 'unknown';
            const roomEntryTeleportId = Number(userData.roomEntryTeleportId ?? 0);

            switch (userData.type) {
                case RoomObjectType.USER: {
                    const info = AvatarInfoUtilities.getUserInfo(RoomObjectCategory.UNIT, userData);

                    if (!info) return;

                    setSelectedUser({
                        kind: 'user',
                        roomIndex,
                        name: info.name,
                        figure: info.figure,
                        gender,
                        userId: info.webID,
                        level: isOwnUser ? info.roomControllerLevel : info.targetRoomControllerLevel,
                        achievementScore: info.achievementScore,
                        isHC: isOwnUser && GetSessionDataManager().clubLevel > 0,
                        hasRights,
                        isOwner,
                        favouriteGroupId: info.groupId,
                        roomEntryMethod,
                        roomEntryTeleportId
                    });
                    break;
                }
                case RoomObjectType.BOT: {
                    const info = AvatarInfoUtilities.getBotInfo(RoomObjectCategory.UNIT, userData);

                    if (!info) return;

                    setSelectedUser({
                        kind: 'bot',
                        roomIndex,
                        name: info.name,
                        figure: info.figure,
                        gender,
                        userId: info.webID,
                        level: 0,
                        achievementScore: 0,
                        isHC: false,
                        hasRights: false,
                        isOwner: false,
                        favouriteGroupId: 0,
                        roomEntryMethod,
                        roomEntryTeleportId
                    });
                    break;
                }
                case RoomObjectType.RENTABLE_BOT: {
                    const info = AvatarInfoUtilities.getRentableBotInfo(RoomObjectCategory.UNIT, userData);

                    if (!info) return;

                    setSelectedUser({
                        kind: 'rentable_bot',
                        roomIndex,
                        name: info.name,
                        figure: info.figure,
                        gender,
                        userId: info.webID,
                        level: 0,
                        achievementScore: 0,
                        isHC: false,
                        hasRights: false,
                        isOwner: false,
                        favouriteGroupId: 0,
                        roomEntryMethod,
                        roomEntryTeleportId
                    });
                    break;
                }
                case RoomObjectType.PET:
                    setSelectedUser({
                        kind: 'pet',
                        roomIndex,
                        name: userData.name,
                        figure: userData.figure,
                        gender,
                        userId: userData.webID,
                        level: Number(userData.petLevel ?? 0),
                        achievementScore: 0,
                        isHC: false,
                        hasRights: false,
                        isOwner: false,
                        favouriteGroupId: 0,
                        roomEntryMethod,
                        roomEntryTeleportId,
                        posture: 'std'
                    });
                    break;
            }

            setSelectedUserLiveState(getUserLiveState(roomIndex));
        },
        [getUserLiveState, roomSession, selectedUser?.roomIndex]
    );

    const refreshSelectedFurni = useCallback(
        (objectId: number = selectedFurni?.objectId, category: number = selectedFurni?.category) => {
            if (!objectId && objectId !== 0) return;

            const info = AvatarInfoUtilities.getFurniInfo(objectId, category);

            if (!info) return;

            setSelectedFurni({
                objectId,
                category,
                info
            });

            setSelectedFurniLiveState(getFurniLiveState(objectId, category));
        },
        [getFurniLiveState, selectedFurni?.category, selectedFurni?.objectId]
    );

    useObjectSelectedEvent((event) => {
        if (keepSelected || !roomSession) return;

        if (inspectionType === 'furni' && (event.category === RoomObjectCategory.FLOOR || event.category === RoomObjectCategory.WALL)) {
            refreshSelectedFurni(event.id, event.category);

            return;
        }

        if (inspectionType !== 'user' || event.category !== RoomObjectCategory.UNIT) return;

        refreshSelectedUser(event.id);
    });

    useMessageEvent<WiredFurniRuntimeStateEvent>(WiredFurniRuntimeStateEvent, (event) => {
        const parser = event.getParser();

        if (parser.key !== '@gravity' || parser.itemId !== selectedFurni?.objectId) return;

        setSelectedFurniRuntimeState({
            itemId: parser.itemId,
            key: parser.key,
            value: parser.value,
            supported: parser.supported
        });
    });

    useMessageEvent<FurnitureFloorUpdateEvent>(FurnitureFloorUpdateEvent, (event) => {
        if (!selectedFurni) return;

        const parser = event.getParser();

        if (parser.item.itemId !== selectedFurni.objectId) return;

        refreshSelectedFurni(selectedFurni.objectId, selectedFurni.category);
    });

    // A recolor re-adds the furni with another type: look at the new room object.
    useMessageEvent<FurnitureFloorAddEvent>(FurnitureFloorAddEvent, (event) => {
        if (!selectedFurni || selectedFurni.category !== RoomObjectCategory.FLOOR) return;

        if (event.getParser()?.item?.itemId !== selectedFurni.objectId) return;

        refreshSelectedFurni(selectedFurni.objectId, selectedFurni.category);
        setFurniInternalRevision((previousValue) => previousValue + 1);
    });

    useMessageEvent<FurnitureFloorUpdateEvent>(FurnitureFloorUpdateEvent, () => {
        if (inspectionType !== 'user' || !selectedUser) return;

        setSelectedUserActionVersion((previousValue) => previousValue + 1);
    });

    useMessageEvent<FurnitureWallUpdateEvent>(FurnitureWallUpdateEvent, (event) => {
        if (!selectedFurni || selectedFurni.category !== RoomObjectCategory.WALL) return;

        const parser = event.getParser();

        if (parser.item.itemId !== selectedFurni.objectId) return;

        refreshSelectedFurni(selectedFurni.objectId, selectedFurni.category);
    });

    useMessageEvent<RoomUnitStatusEvent>(RoomUnitStatusEvent, (event) => {
        if (!selectedUser) return;

        const parser = event.getParser();

        if (!parser?.statuses?.some((status) => status.id === selectedUser.roomIndex)) return;

        setSelectedUserLiveState(getUserLiveState(selectedUser.roomIndex));
        setSelectedUserActionVersion((previousValue) => previousValue + 1);
    });

    useMessageEvent<RoomUnitInfoEvent>(RoomUnitInfoEvent, (event) => {
        if (!selectedUser) return;

        const parser = event.getParser();

        if (parser.unitId !== selectedUser.roomIndex) return;

        refreshSelectedUser(selectedUser.roomIndex);
    });

    useMessageEvent<FigureUpdateEvent>(FigureUpdateEvent, () => {
        if (!selectedUser || selectedUser.kind !== 'user' || !roomSession) return;

        if (selectedUser.roomIndex !== roomSession.ownRoomIndex) return;

        refreshSelectedUser(selectedUser.roomIndex);
    });

    useMessageEvent<RoomUnitDanceEvent>(RoomUnitDanceEvent, (event) => {
        if (!selectedUser) return;

        if (event.getParser().unitId !== selectedUser.roomIndex) return;

        setSelectedUserActionVersion((previousValue) => previousValue + 1);
    });

    useMessageEvent<RoomUnitEffectEvent>(RoomUnitEffectEvent, (event) => {
        if (!selectedUser) return;

        if (event.getParser().unitId !== selectedUser.roomIndex) return;

        setSelectedUserActionVersion((previousValue) => previousValue + 1);
    });

    useMessageEvent<RoomUnitHandItemEvent>(RoomUnitHandItemEvent, (event) => {
        if (!selectedUser) return;

        if (event.getParser().unitId !== selectedUser.roomIndex) return;

        setSelectedUserActionVersion((previousValue) => previousValue + 1);
    });

    useMessageEvent<RoomUnitExpressionEvent>(RoomUnitExpressionEvent, (event) => {
        if (!selectedUser) return;

        if (event.getParser().unitId !== selectedUser.roomIndex) return;

        setSelectedUserActionVersion((previousValue) => previousValue + 1);
    });

    useEffect(() => {
        if (!isVisible || inspectionType !== 'user' || !selectedUser || !roomSession) return;

        let lastMutedValue = Number(
            GetRoomEngine()
                .getRoomObject(roomSession.roomId, selectedUser.roomIndex, RoomObjectCategory.UNIT)
                ?.model.getValue<number>(RoomObjectVariable.FIGURE_IS_MUTED) ?? 0
        );

        const interval = window.setInterval(() => {
            const currentMutedValue = Number(
                GetRoomEngine()
                    .getRoomObject(roomSession.roomId, selectedUser.roomIndex, RoomObjectCategory.UNIT)
                    ?.model.getValue<number>(RoomObjectVariable.FIGURE_IS_MUTED) ?? 0
            );

            if (currentMutedValue === lastMutedValue) return;

            lastMutedValue = currentMutedValue;

            setSelectedUserActionVersion((previousValue) => previousValue + 1);
        }, WIRED_INSPECTION_REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [isVisible, inspectionType, selectedUser, roomSession]);

    const [selectedRoomObject, setSelectedRoomObject] = useState<ReturnType<ReturnType<typeof GetRoomEngine>['getRoomObject']> | null>(null);
    const [selectedUserRoomObject, setSelectedUserRoomObject] = useState<ReturnType<ReturnType<typeof GetRoomEngine>['getRoomObject']> | null>(null);

    useEffect(() => {
        setSelectedRoomObject(
            roomSession && selectedFurni ? GetRoomEngine().getRoomObject(roomSession.roomId, selectedFurni.objectId, selectedFurni.category) : null
        );
    }, [roomSession, selectedFurni, furniInternalRevision]);

    useEffect(() => {
        setSelectedUserRoomObject(
            roomSession && selectedUser ? GetRoomEngine().getRoomObject(roomSession.roomId, selectedUser.roomIndex, RoomObjectCategory.UNIT) : null
        );
    }, [roomSession, selectedUser, selectedUserActionVersion]);

    useEffect(() => {
        if (!isVisible || activeTab !== 'inspection') return;

        const refreshInspectionState = () => {
            if (inspectionType === 'furni' && selectedFurni) {
                const nextLiveState = getFurniLiveState(selectedFurni.objectId, selectedFurni.category);

                setSelectedFurniLiveState((previousValue) => {
                    if (
                        previousValue?.positionX === nextLiveState?.positionX &&
                        previousValue?.positionY === nextLiveState?.positionY &&
                        previousValue?.altitude === nextLiveState?.altitude &&
                        previousValue?.rotation === nextLiveState?.rotation &&
                        previousValue?.state === nextLiveState?.state
                    )
                        return previousValue;

                    return nextLiveState;
                });

                return;
            }

            if (inspectionType === 'user' && selectedUser) {
                const nextLiveState = getUserLiveState(selectedUser.roomIndex);

                setSelectedUserLiveState((previousValue) => {
                    if (
                        previousValue?.positionX === nextLiveState?.positionX &&
                        previousValue?.positionY === nextLiveState?.positionY &&
                        previousValue?.altitude === nextLiveState?.altitude &&
                        previousValue?.direction === nextLiveState?.direction
                    )
                        return previousValue;

                    return nextLiveState;
                });

                setSelectedUserActionVersion((previousValue) => previousValue + 1);
            }
        };

        refreshInspectionState();

        const interval = window.setInterval(refreshInspectionState, WIRED_INSPECTION_REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [isVisible, activeTab, inspectionType, selectedFurni, selectedUser, getFurniLiveState, getUserLiveState]);

    return {
        getFurniLiveState,
        getUserLiveState,
        refreshSelectedFurni,
        refreshSelectedUser,
        selectedFurniRuntimeState,
        setSelectedFurniRuntimeState,
        furniInternalRevision,
        setFurniInternalRevision,
        selectedRoomObject,
        selectedUserRoomObject
    };
};
