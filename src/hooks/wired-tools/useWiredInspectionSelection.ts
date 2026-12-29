import {
    FigureUpdateEvent,
    FurnitureFloorAddEvent,
    FurnitureWallUpdateEvent,
    GetRoomEngine,
    type IRoomSession,
    type IRoomUserData,
    RoomObjectCategory,
    RoomObjectType,
    RoomUnitInfoEvent
} from '@octane/renderer';
import { useCallback, useMemo, useState } from 'react';
import { AvatarInfoUtilities } from '../../api';
import type { InspectionUserSelection, ParsedWallLocation } from '../../components/wired-tools/WiredCreatorTools.types';
import { parseWallLocation } from '../../components/wired-tools/WiredInspectionRows.helpers';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useMessageEvent } from '../events';
import { useObjectSelectedEvent } from '../rooms/engine/useObjectSelectedEvent';

const { setSelectedFurni, setSelectedUser, setInspectionType, setKeepSelected } = useWiredCreatorToolsUiStore.getState();

const USER_KINDS: Record<number, InspectionUserSelection['kind']> = {
    [RoomObjectType.USER]: 'user',
    [RoomObjectType.BOT]: 'bot',
    [RoomObjectType.RENTABLE_BOT]: 'rentable_bot',
    [RoomObjectType.PET]: 'pet'
};

const toUserSelection = (roomIndex: number, userData: IRoomUserData): InspectionUserSelection | null => {
    const kind = USER_KINDS[userData.type];

    if (!kind) return null;

    return { kind, roomIndex, name: userData.name, figure: userData.figure, userId: userData.webID, ...(kind === 'pet' ? { posture: 'std' } : {}) };
};

export interface WiredInspectionSelectionOptions {
    roomSession: IRoomSession | null;
    /** The inspection tab is on screen: only then does a click in the room pick something. */
    isViewing: boolean;
}

/**
 * What the inspection tab of the Wired creator tools looks at: the furni or user picked in the room, or through a
 * link, which also pins it. Its look is kept fresh (a recolour, a new figure, a wall item that moved); its variables
 * come from the server.
 */
export const useWiredInspectionSelection = ({ roomSession, isViewing }: WiredInspectionSelectionOptions) => {
    const inspectionType = useWiredCreatorToolsUiStore((s) => s.inspectionType);
    const selectedFurni = useWiredCreatorToolsUiStore((s) => s.selectedFurni);
    const selectedUser = useWiredCreatorToolsUiStore((s) => s.selectedUser);
    const keepSelected = useWiredCreatorToolsUiStore((s) => s.keepSelected);
    const [previewRevision, setPreviewRevision] = useState(0);
    const [wallRevision, setWallRevision] = useState(0);

    const selectFurni = useCallback((objectId: number, category: number) => {
        const info = AvatarInfoUtilities.getFurniInfo(objectId, category);

        if (info) setSelectedFurni({ objectId, category, info });
    }, []);

    const selectUser = useCallback(
        (roomIndex: number) => {
            const userData = roomSession?.userDataManager.getUserDataByIndex(roomIndex);
            const selection = userData ? toUserSelection(roomIndex, userData) : null;

            if (selection) setSelectedUser(selection);
        },
        [roomSession]
    );

    const inspectFurni = useCallback(
        (objectId: number, category: number) => {
            setInspectionType('furni');
            selectFurni(objectId, category);
            setKeepSelected(true);
        },
        [selectFurni]
    );

    const inspectUser = useCallback(
        (roomIndex: number) => {
            setInspectionType('user');
            selectUser(roomIndex);
            setKeepSelected(true);
        },
        [selectUser]
    );

    useObjectSelectedEvent((event) => {
        if (!isViewing || !roomSession) return;
        if (keepSelected && (selectedFurni || selectedUser)) return;

        if (inspectionType === 'furni' && (event.category === RoomObjectCategory.FLOOR || event.category === RoomObjectCategory.WALL))
            selectFurni(event.id, event.category);

        if (inspectionType === 'user' && event.category === RoomObjectCategory.UNIT) selectUser(event.id);
    });

    useMessageEvent<FurnitureFloorAddEvent>(FurnitureFloorAddEvent, (event) => {
        if (selectedFurni?.category !== RoomObjectCategory.FLOOR) return;
        if (event.getParser()?.item?.itemId !== selectedFurni.objectId) return;

        selectFurni(selectedFurni.objectId, selectedFurni.category);
        setPreviewRevision((revision) => revision + 1);
    });

    useMessageEvent<FurnitureWallUpdateEvent>(FurnitureWallUpdateEvent, (event) => {
        if (selectedFurni?.category !== RoomObjectCategory.WALL) return;
        if (event.getParser()?.item?.itemId !== selectedFurni.objectId) return;

        setWallRevision((revision) => revision + 1);
    });

    useMessageEvent<RoomUnitInfoEvent>(RoomUnitInfoEvent, (event) => {
        if (selectedUser && event.getParser().unitId === selectedUser.roomIndex) selectUser(selectedUser.roomIndex);
    });

    useMessageEvent<FigureUpdateEvent>(FigureUpdateEvent, () => {
        if (selectedUser?.kind === 'user' && selectedUser.roomIndex === roomSession?.ownRoomIndex) selectUser(selectedUser.roomIndex);
    });

    const wallLocation = useMemo((): ParsedWallLocation | null => {
        if (!roomSession || selectedFurni?.category !== RoomObjectCategory.WALL) return null;

        const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, selectedFurni.objectId, RoomObjectCategory.WALL);
        const wallGeometry = GetRoomEngine().getLegacyWallGeometry(roomSession.roomId);

        if (!roomObject || !wallGeometry) return null;

        const angle = (((Math.round(roomObject.getDirection().x / 45) % 8) + 8) % 8) * 45;

        return parseWallLocation(wallGeometry.getOldLocationString(roomObject.getLocation(), angle));
    }, [roomSession, selectedFurni, wallRevision]);

    return { inspectionType, selectedFurni, selectedUser, keepSelected, previewRevision, wallLocation, inspectFurni, inspectUser };
};
