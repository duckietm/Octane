import {
    FurnitureMultiStateComposer,
    FurnitureWallMultiStateComposer,
    FurnitureWallUpdateComposer,
    GetRoomEngine,
    IRoomObject,
    RoomObjectCategory,
    RoomObjectVariable,
    UpdateFurniturePositionComposer,
    Vector3d,
    WiredFurniRuntimeStateRequestComposer,
    WiredUserInspectMoveComposer
} from '@octane/renderer';
import { SendMessageComposer } from '../../api/octane/SendMessageComposer';
import { WIRED_FURNI_GRAVITY_MODEL_KEY, WIRED_FURNI_RUNTIME_ACTION_WRITE } from './WiredCreatorTools.constants';
import { parseWiredVariableValue } from './WiredCreatorTools.helpers';
import type {
    InspectionElementType,
    InspectionFurniLiveState,
    InspectionFurniSelection,
    InspectionUserLiveState,
    InspectionUserSelection,
    ParsedWallLocation
} from './WiredCreatorTools.types';
import { isRecolorableFurniKey, parseRecolorableFurniValue } from './WiredRecolorableFurni.helpers';

type Updater<T> = T | ((previous: T) => T);

interface EditableDefinition {
    itemId: number;
    hasValue?: boolean;
    isReadOnly?: boolean;
}

/** What committing a typed value in the inspection tab needs: the edit, the inspected object and the actions. */
export interface InspectionVariableEdit {
    inspectionType: InspectionElementType;
    editingVariable: string;
    editingValue: string;
    /** The active room, or null outside a room. */
    roomId: number | null;
    roomCustomVariableDefinitionMap: ReadonlyMap<string, EditableDefinition>;
    inspectedRoomValues: ReadonlyMap<number, number>;
    updateRoomVariableValue: (variableItemId: number, value: number) => void;
    selectedUser: InspectionUserSelection | null;
    selectedUserHolderKey: number;
    selectedUserCustomVariableDefinitionMap: ReadonlyMap<string, EditableDefinition>;
    selectedUserAssignmentMap: ReadonlyMap<number, { value: number }>;
    selectedUserLiveState: InspectionUserLiveState | null;
    getUserLiveState: (roomIndex: number) => InspectionUserLiveState | null;
    setSelectedUserLiveState: (next: Updater<InspectionUserLiveState | null>) => void;
    updateUserVariableValue: (userId: number, variableItemId: number, value: number) => void;
    selectedFurni: InspectionFurniSelection | null;
    selectedRoomObject: IRoomObject | null;
    selectedFurniCustomVariableDefinitionMap: ReadonlyMap<string, EditableDefinition>;
    selectedFurniAssignmentMap: ReadonlyMap<number, { value: number }>;
    selectedFurniRuntimeState: { itemId: number; value: number } | null;
    selectedFurniLiveState: InspectionFurniLiveState | null;
    getFurniLiveState: (objectId: number, category: number) => InspectionFurniLiveState | null;
    setSelectedFurniLiveState: (next: Updater<InspectionFurniLiveState | null>) => void;
    parsedWallLocation: ParsedWallLocation | null;
    updateFurniVariableValue: (furniId: number, variableItemId: number, value: number) => void;
    /** The furni's internal values changed (gravity): re-read them. */
    bumpFurniInternalRevision: () => void;
    refreshObjectInspection: () => void;
}

/**
 * Commits the value typed for a variable in the inspection tab: a custom variable of the room, a user or a furni goes
 * to the server, a built-in one (position, rotation, altitude, state, opacity, gravity, wall offset, colour) moves the
 * object locally and tells the server. Returns true when the edit is over (committed, unchanged or refused) and false
 * when there was nothing to commit it to yet, in which case the editor stays open.
 */
export const commitInspectionVariableEdit = (edit: InspectionVariableEdit): boolean => {
    const {
        inspectionType,
        editingVariable,
        editingValue,
        roomId,
        roomCustomVariableDefinitionMap,
        inspectedRoomValues,
        updateRoomVariableValue,
        selectedUser,
        selectedUserHolderKey,
        selectedUserCustomVariableDefinitionMap,
        selectedUserAssignmentMap,
        selectedUserLiveState,
        getUserLiveState,
        setSelectedUserLiveState,
        updateUserVariableValue,
        selectedFurni,
        selectedRoomObject,
        selectedFurniCustomVariableDefinitionMap,
        selectedFurniAssignmentMap,
        selectedFurniRuntimeState,
        selectedFurniLiveState,
        getFurniLiveState,
        setSelectedFurniLiveState,
        parsedWallLocation,
        updateFurniVariableValue,
        bumpFurniInternalRevision,
        refreshObjectInspection
    } = edit;

        if (inspectionType === 'global') {
            const customDefinition = roomCustomVariableDefinitionMap.get(editingVariable);

            if (!customDefinition || customDefinition.isReadOnly) return true;

            const parsed = parseWiredVariableValue(editingValue);

            if (Number.isNaN(parsed)) return true;

            const currentValue = inspectedRoomValues.get(customDefinition.itemId) ?? 0;

            if (currentValue === parsed) return true;

            updateRoomVariableValue(customDefinition.itemId, parsed);
            refreshObjectInspection();
            return true;
        }

        if (inspectionType === 'user' && selectedUser) {
            const customDefinition = selectedUserCustomVariableDefinitionMap.get(editingVariable);

            if (customDefinition?.hasValue && !customDefinition.isReadOnly) {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) return true;

                const assignment = selectedUserAssignmentMap.get(customDefinition.itemId);

                if (!assignment || assignment.value === parsed) return true;

                updateUserVariableValue(selectedUserHolderKey, customDefinition.itemId, parsed);
                refreshObjectInspection();
                return true;
            }

            if (roomId === null) return true;

            const currentLiveState = selectedUserLiveState ?? getUserLiveState(selectedUser.roomIndex);

            if (!currentLiveState) return true;

            let nextX = currentLiveState.positionX;
            let nextY = currentLiveState.positionY;
            let nextDirection = currentLiveState.direction;
            let isValid = true;

            switch (editingVariable) {
                case '@position_x': {
                    const parsed = parseWiredVariableValue(editingValue);

                    if (Number.isNaN(parsed)) {
                        isValid = false;
                        break;
                    }

                    nextX = parsed;
                    break;
                }
                case '@position_y': {
                    const parsed = parseWiredVariableValue(editingValue);

                    if (Number.isNaN(parsed)) {
                        isValid = false;
                        break;
                    }

                    nextY = parsed;
                    break;
                }
                case '@direction': {
                    const parsed = parseWiredVariableValue(editingValue);

                    if (Number.isNaN(parsed)) {
                        isValid = false;
                        break;
                    }

                    nextDirection = ((parsed % 8) + 8) % 8;
                    break;
                }
                default:
                    isValid = false;
                    break;
            }

            if (!isValid) return true;

            if (nextX === currentLiveState.positionX && nextY === currentLiveState.positionY && nextDirection === currentLiveState.direction) return true;

            const selectedRoomObject = GetRoomEngine().getRoomObject(roomId, selectedUser.roomIndex, RoomObjectCategory.UNIT);
            const currentLocation =
                selectedRoomObject?.getLocation() ?? new Vector3d(currentLiveState.positionX, currentLiveState.positionY, currentLiveState.altitude / 100);
            const nextLocation = new Vector3d(nextX, nextY, currentLocation.z);
            const nextDirectionVector = new Vector3d(nextDirection * 45);

            GetRoomEngine().updateRoomObjectUserLocation(
                roomId,
                selectedUser.roomIndex,
                currentLocation,
                nextLocation,
                false,
                0,
                nextDirectionVector,
                nextDirection * 45,
                false,
                true
            );

            SendMessageComposer(new WiredUserInspectMoveComposer(selectedUser.roomIndex, nextX, nextY, nextDirection));

            setSelectedUserLiveState({
                ...currentLiveState,
                positionX: nextX,
                positionY: nextY,
                direction: nextDirection
            });

            return true;
        }

        const customFurniDefinition = selectedFurniCustomVariableDefinitionMap.get(editingVariable);

        if (customFurniDefinition?.hasValue && !customFurniDefinition.isReadOnly) {
            const parsed = parseWiredVariableValue(editingValue);

            if (Number.isNaN(parsed)) return true;

            const assignment = selectedFurniAssignmentMap.get(customFurniDefinition.itemId);

            if (!assignment || assignment.value === parsed) return true;

            updateFurniVariableValue(selectedFurni.objectId, customFurniDefinition.itemId, parsed);
            refreshObjectInspection();
            return true;
        }

        // The server swaps the furni to the nearest colour of its Builders Club palette.
        if (isRecolorableFurniKey(editingVariable)) {
            const parsed = parseRecolorableFurniValue(editingVariable, editingValue);

            if (parsed === null || !selectedFurni || roomId === null) return true;

            SendMessageComposer(new WiredFurniRuntimeStateRequestComposer(selectedFurni.objectId, WIRED_FURNI_RUNTIME_ACTION_WRITE, editingVariable, parsed));
            return true;
        }

        if (editingVariable === '@gravity') {
            const parsed = parseWiredVariableValue(editingValue);
            if (!selectedFurni || roomId === null || (parsed !== 0 && parsed !== 1)) return true;
            if (selectedFurniRuntimeState?.itemId === selectedFurni.objectId && selectedFurniRuntimeState.value === parsed) return true;

            SendMessageComposer(new WiredFurniRuntimeStateRequestComposer(selectedFurni.objectId, WIRED_FURNI_RUNTIME_ACTION_WRITE, '@gravity', parsed));
            return true;
        }

        if (!editingVariable || !selectedFurni || !selectedRoomObject || roomId === null) return false;

        const currentLiveState = selectedFurniLiveState ?? getFurniLiveState(selectedFurni.objectId, selectedFurni.category);

        if (!currentLiveState) return true;

        let nextX = currentLiveState.positionX;
        let nextY = currentLiveState.positionY;
        let nextZ = currentLiveState.altitude / 100;
        let nextRotation = currentLiveState.rotation;
        let nextState: number = null;
        let nextOpacity: number = null;
        let nextGravity: number = null;
        let nextWallOffsetX: number = null;
        let nextWallOffsetY: number = null;
        let isValid = true;

        switch (editingVariable) {
            case '@position_x': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextX = parsed;
                break;
            }
            case '@position_y': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextY = parsed;
                break;
            }
            case '@rotation': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextRotation = ((parsed % 8) + 8) % 8;
                break;
            }
            case '@altitude': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextZ = Math.max(0, Math.min(40, parsed / 100));
                break;
            }
            case '@state': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextState = parsed;
                break;
            }
            case '@opacity': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextOpacity = Math.max(0, Math.min(100, parsed));
                break;
            }
            case '@gravity': {
                const parsed = parseWiredVariableValue(editingValue);

                if (Number.isNaN(parsed)) {
                    isValid = false;
                    break;
                }

                nextGravity = parsed > 0 ? 1 : 0;
                break;
            }
            case '@wallitem_offset': {
                if (selectedFurni.category !== RoomObjectCategory.WALL) {
                    isValid = false;
                    break;
                }

                const match = editingValue.trim().match(/^(-?\d+)\s*,\s*(-?\d+)$/);

                if (!match) {
                    isValid = false;
                    break;
                }

                nextWallOffsetX = parseInt(match[1], 10);
                nextWallOffsetY = parseInt(match[2], 10);
                break;
            }
        }

        if (!isValid) return true;

        if (editingVariable === '@opacity') {
            const currentOpacity = Math.round(
                Math.max(0, Math.min(1, selectedRoomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_ALPHA_MULTIPLIER) ?? 1)) * 100
            );

            if (nextOpacity === currentOpacity) return true;

            selectedRoomObject.model.setValue(RoomObjectVariable.FURNITURE_ALPHA_MULTIPLIER, nextOpacity / 100);
            SendMessageComposer(new WiredFurniRuntimeStateRequestComposer(selectedFurni.objectId, WIRED_FURNI_RUNTIME_ACTION_WRITE, '@opacity', nextOpacity));
            return true;
        }

        if (editingVariable === '@gravity') {
            const currentGravity = Math.max(0, Math.min(1, selectedRoomObject.model.getValue<number>(WIRED_FURNI_GRAVITY_MODEL_KEY) ?? 0));

            if (nextGravity === currentGravity) return true;

            selectedRoomObject.model.setValue(WIRED_FURNI_GRAVITY_MODEL_KEY, nextGravity);
            bumpFurniInternalRevision();
            SendMessageComposer(new WiredFurniRuntimeStateRequestComposer(selectedFurni.objectId, WIRED_FURNI_RUNTIME_ACTION_WRITE, '@gravity', nextGravity));
            return true;
        }

        if (editingVariable === '@state') {
            if (nextState === currentLiveState.state) return true;

            setSelectedFurniLiveState((previousValue) => {
                if (!previousValue) return previousValue;

                return { ...previousValue, state: nextState };
            });

            if (selectedFurni.category === RoomObjectCategory.WALL) SendMessageComposer(new FurnitureWallMultiStateComposer(selectedFurni.objectId, nextState));
            else SendMessageComposer(new FurnitureMultiStateComposer(selectedFurni.objectId, nextState));

            return true;
        }

        if (editingVariable === '@wallitem_offset') {
            if (selectedFurni.category !== RoomObjectCategory.WALL || !parsedWallLocation) return true;

            if (nextWallOffsetX === parsedWallLocation.localX && nextWallOffsetY === parsedWallLocation.localY) return true;

            const wallGeometry = GetRoomEngine().getLegacyWallGeometry(roomId);

            if (!wallGeometry) return true;

            const nextWallLocationString = `:w=${parsedWallLocation.width},${parsedWallLocation.height} l=${nextWallOffsetX},${nextWallOffsetY} ${parsedWallLocation.direction}`;
            const nextLocation = wallGeometry.getLocation(
                parsedWallLocation.width,
                parsedWallLocation.height,
                nextWallOffsetX,
                nextWallOffsetY,
                parsedWallLocation.direction
            );
            const nextAngle = wallGeometry.getDirection(parsedWallLocation.direction);
            const currentExtra = selectedFurni.info?.stuffData?.getLegacyString?.() ?? selectedFurni.info?.extraParam ?? '0';

            if (!nextLocation) return true;

            GetRoomEngine().updateRoomObjectWall(
                roomId,
                selectedFurni.objectId,
                nextLocation,
                new Vector3d(nextAngle),
                currentLiveState.state,
                currentExtra
            );

            setSelectedFurniLiveState((previousValue) => {
                if (!previousValue) return previousValue;

                return {
                    ...previousValue,
                    positionX: Math.round(nextLocation.x),
                    positionY: Math.round(nextLocation.y),
                    altitude: Math.round(nextLocation.z * 100),
                    rotation: ((Math.round(nextAngle / 45) % 8) + 8) % 8
                };
            });

            SendMessageComposer(new FurnitureWallUpdateComposer(selectedFurni.objectId, nextWallLocationString));
            return true;
        }

        if (
            nextX === currentLiveState.positionX &&
            nextY === currentLiveState.positionY &&
            Math.round(nextZ * 100) === currentLiveState.altitude &&
            nextRotation === currentLiveState.rotation
        ) return true;

        setSelectedFurniLiveState((previousValue) => {
            if (!previousValue) return previousValue;

            return {
                ...previousValue,
                positionX: nextX,
                positionY: nextY,
                altitude: Math.round(nextZ * 100),
                rotation: nextRotation
            };
        });

        if (selectedFurni.category === RoomObjectCategory.WALL) {
            const wallGeometry = GetRoomEngine().getLegacyWallGeometry(roomId);

            if (!wallGeometry) return true;

            const currentLocation = selectedRoomObject.getLocation();
            const currentExtra = selectedFurni.info?.stuffData?.getLegacyString?.() ?? selectedFurni.info?.extraParam ?? '0';
            const nextLocation = new Vector3d(nextX, nextY, nextZ);
            const nextAngle = nextRotation * 45;
            const wallLocation = wallGeometry.getOldLocationString(nextLocation, nextAngle);

            if (!wallLocation) return true;

            GetRoomEngine().updateRoomObjectWall(
                roomId,
                selectedFurni.objectId,
                nextLocation,
                new Vector3d(nextAngle),
                currentLiveState.state,
                currentExtra
            );

            if (currentLocation) {
                setSelectedFurniLiveState((previousValue) => {
                    if (!previousValue) return previousValue;

                    return {
                        ...previousValue,
                        positionX: Math.round(nextLocation.x),
                        positionY: Math.round(nextLocation.y),
                        altitude: Math.round(nextLocation.z * 100),
                        rotation: nextRotation
                    };
                });
            }

            SendMessageComposer(new FurnitureWallUpdateComposer(selectedFurni.objectId, wallLocation));
            return true;
        }

        SendMessageComposer(new UpdateFurniturePositionComposer(selectedFurni.objectId, nextX, nextY, Math.round(nextZ * 10000), nextRotation));

        return true;
};
