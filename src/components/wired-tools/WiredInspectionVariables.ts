import { AvatarExpressionEnum, GetRoomEngine, IFurnitureData, IRoomObject, IRoomSession, RoomControllerLevel, RoomObjectCategory, RoomObjectType, RoomObjectVariable } from '@octane/renderer';
import { IsBuildersClubFurniId, IsTemporaryFurniId } from '../../api/utils/FurniIdBand';
import { getBuiltinTextConnectorLabel, MONTH_NAMES, WEEKDAY_NAMES, WIRED_FREEZE_EFFECT_IDS, WIRED_FURNI_GRAVITY_MODEL_KEY } from './WiredCreatorTools.constants';
import { getHotelDateTimeParts } from './WiredCreatorTools.helpers';
import type { InspectionFurniLiveState, InspectionFurniSelection, InspectionUserLiveState, InspectionUserSelection, InspectionVariable } from './WiredCreatorTools.types';
import {
    getDanceDisplayName,
    getDayOfYear,
    getEffectDisplayName,
    getHandItemDisplayName,
    getIsoWeekOfYear,
    getMondayBasedWeekday,
    getRoomEntryMethodNumericValue,
    getRoomTeamScore,
    getSelectedUserTeamData,
    getSignDisplayName,
    getTeamColorDisplayName,
    getTeamEffectData,
    getTeamTypeDisplayName,
    getTimeZoneOffsetMinutes
} from './WiredInspectionDisplay.helpers';
import { recolorableFurniVariables } from './WiredRecolorableFurni.helpers';

/**
 * The variable lists of the inspection tab: everything AIR shows for a furni, a user (or bot / pet) and the room, the
 * holder's custom variables first. Pure apart from reading the room objects through the room engine.
 */

interface CustomDefinition {
    itemId: number;
    name: string;
    hasValue?: boolean;
}

type AssignmentMap = ReadonlyMap<number, { value: number }>;

export interface FurniInspectionInput {
    selectedFurni: InspectionFurniSelection | null;
    selectedRoomObject: IRoomObject | null;
    selectedFurnitureData: IFurnitureData | null;
    selectedFurniLiveState: InspectionFurniLiveState | null;
    getFurniLiveState: (objectId: number, category: number) => InspectionFurniLiveState | null;
    selectedFurniRuntimeState: { itemId: number; value: number; supported: boolean } | null;
    wallItemOffset: string | null;
    canEditInspection: boolean;
    selectedFurniCustomVariableDefinitions: ReadonlyArray<CustomDefinition>;
    selectedFurniAssignmentMap: AssignmentMap;
}

export const buildFurniInspectionVariables = (input: FurniInspectionInput): InspectionVariable[] => {
    const {
        selectedFurni,
        selectedRoomObject,
        selectedFurnitureData,
        selectedFurniLiveState,
        getFurniLiveState,
        selectedFurniRuntimeState,
        wallItemOffset,
        canEditInspection,
        selectedFurniCustomVariableDefinitions,
        selectedFurniAssignmentMap
    } = input;

        if (!selectedFurni || !selectedRoomObject) return [];

        const classId = selectedRoomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID);
        const tileSizeZ = Number(selectedFurnitureData?.tileSizeZ ?? 0);
        const liveState = selectedFurniLiveState ?? getFurniLiveState(selectedFurni.objectId, selectedFurni.category);
        const opacity = Math.round(Math.max(0, Math.min(1, selectedRoomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_ALPHA_MULTIPLIER) ?? 1)) * 100);
        const gravity = Math.max(0, Math.min(1, selectedRoomObject.model.getValue<number>(WIRED_FURNI_GRAVITY_MODEL_KEY) ?? 0));

        const dynamicFlags: InspectionVariable[] = [];

        if (selectedFurni.info?.allowSit) dynamicFlags.push({ key: '@can_sit_on', value: '' });
        if (selectedFurni.info?.allowLay) dynamicFlags.push({ key: '@can_lay_on', value: '' });
        if (selectedFurni.info?.allowWalk) dynamicFlags.push({ key: '@can_stand_on', value: '' });
        if (selectedFurni.info?.allowStack) dynamicFlags.push({ key: '@is_stackable', value: '' });

        const customVariables: InspectionVariable[] = selectedFurniCustomVariableDefinitions.map((definition) => {
            const assignment = selectedFurniAssignmentMap.get(definition.itemId);

            return {
                key: definition.name,
                value: definition.hasValue ? String(assignment?.value ?? 0) : '',
                editable: canEditInspection && definition.hasValue
            };
        });

        // Official furni @type: 0 normal, 1 Builders Club, 2 a temporary (Wired) copy.
        const selectedFurniTypeValue = IsTemporaryFurniId(selectedFurni.objectId)
            ? 2
            : IsBuildersClubFurniId(selectedFurni.objectId) || selectedFurnitureData?.availableForBuildersClub
              ? 1
              : 0;
        const variables: InspectionVariable[] = [
            ...customVariables,
            ...(Number(selectedFurni.info?.teleportTargetId ?? 0) > 0
                ? [{ key: '~teleport.target_id', value: String(selectedFurni.info.teleportTargetId) }]
                : []),
            ...recolorableFurniVariables(selectedFurnitureData, canEditInspection && selectedFurni.category === RoomObjectCategory.FLOOR),
            { key: '@id', value: String(selectedFurni.objectId) },
            { key: '@class_id', value: String(classId) },
            { key: '@height', value: String(Math.round(tileSizeZ * 100)) },
            { key: '@state', value: String(liveState?.state ?? 0), editable: canEditInspection },
            { key: '@position_x', value: String(liveState?.positionX ?? 0), editable: canEditInspection },
            { key: '@position_y', value: String(liveState?.positionY ?? 0), editable: canEditInspection },
            { key: '@rotation', value: String(liveState?.rotation ?? 0), editable: canEditInspection },
            { key: '@altitude', value: String(liveState?.altitude ?? 0), editable: canEditInspection },
            { key: '@opacity', value: String(opacity), editable: canEditInspection },
            {
                key: '@gravity',
                value: String(
                    selectedFurniRuntimeState?.itemId === selectedFurni.objectId && selectedFurniRuntimeState.supported
                        ? selectedFurniRuntimeState.value
                        : gravity
                ),
                editable: canEditInspection
            },
            { key: '@is_invisible', value: '0' },
            ...(wallItemOffset ? [{ key: '@wallitem_offset', value: wallItemOffset, editable: canEditInspection }] : []),
            {
                key: '@type',
                value: String(selectedFurniTypeValue),
                label: getBuiltinTextConnectorLabel('furni', '@type', selectedFurniTypeValue)
            },
            ...dynamicFlags,
            { key: '@dimensions.x', value: String(selectedFurni.info?.tileSizeX ?? 0) },
            { key: '@dimensions.y', value: String(selectedFurni.info?.tileSizeY ?? 0) },
            { key: '@owner_id', value: String(selectedFurni.info?.ownerId ?? 0) }
        ];

        return variables;
};

export interface UserInspectionInput {
    selectedUser: InspectionUserSelection | null;
    selectedUserLiveState: InspectionUserLiveState | null;
    getUserLiveState: (roomIndex: number) => InspectionUserLiveState | null;
    selectedUserRoomObject: IRoomObject | null;
    roomSession: IRoomSession | null;
    canEditSelectedUser: boolean;
    isTrading: boolean;
    tradeOwnUser: { userId: number } | null;
    tradeOtherUser: { userId: number } | null;
    selectedUserCustomVariableDefinitions: ReadonlyArray<CustomDefinition>;
    selectedUserAssignmentMap: AssignmentMap;
}

export const buildUserInspectionVariables = (input: UserInspectionInput): InspectionVariable[] => {
    const {
        selectedUser,
        selectedUserLiveState,
        getUserLiveState,
        selectedUserRoomObject,
        roomSession,
        canEditSelectedUser,
        isTrading,
        tradeOwnUser,
        tradeOtherUser,
        selectedUserCustomVariableDefinitions,
        selectedUserAssignmentMap
    } = input;

        if (!selectedUser) return [];

        const liveState = selectedUserLiveState ?? getUserLiveState(selectedUser.roomIndex);
        const currentControllerLevel =
            selectedUser.kind === 'user'
                ? selectedUser.roomIndex === roomSession?.ownRoomIndex
                    ? (roomSession?.controllerLevel ?? selectedUser.level ?? 0)
                    : Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_FLAT_CONTROL) ?? selectedUser.level ?? 0)
                : Number(selectedUser.level ?? 0);
        const isSelectedUserOwner =
            selectedUser.kind === 'user'
                ? (selectedUser.roomIndex === roomSession?.ownRoomIndex && !!roomSession?.isRoomOwner) ||
                  currentControllerLevel >= RoomControllerLevel.ROOM_OWNER
                : !!selectedUser.isOwner;
        const hasSelectedUserRights = selectedUser.kind === 'user' ? currentControllerLevel >= RoomControllerLevel.GUEST : !!selectedUser.hasRights;
        const isSelectedUserGroupAdmin =
            selectedUser.kind === 'user' && !!roomSession?.isGuildRoom && currentControllerLevel >= RoomControllerLevel.GUILD_ADMIN;
        const isSelectedUserMuted = Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_IS_MUTED) ?? 0) > 0;
        const isSelectedUserTrading =
            !!isTrading && selectedUser.kind === 'user' && (tradeOwnUser?.userId === selectedUser.userId || tradeOtherUser?.userId === selectedUser.userId);
        const signValue = Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_SIGN) ?? -1);
        const danceValue = Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_DANCE) ?? 0);
        const handItemValue = Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_CARRY_OBJECT) ?? 0);
        const expressionValue = Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_EXPRESSION) ?? 0);
        const effectValue = Number(selectedUserRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_EFFECT) ?? 0);
        const petOwnerId = selectedUser.kind === 'pet' ? Number(roomSession?.userDataManager.getPetData(selectedUser.userId)?.ownerId ?? 0) : 0;
        const identityKey =
            selectedUser.kind === 'pet' ? '@pet_id' : selectedUser.kind === 'bot' || selectedUser.kind === 'rentable_bot' ? '@bot_id' : '@user_id';
        const teamData = getSelectedUserTeamData(roomSession?.roomId ?? null, effectValue);
        const selectedUserTypeValue = selectedUser.kind === 'user' ? 1 : selectedUser.kind === 'pet' ? 2 : 4;
        const selectedUserGenderValue = selectedUser.gender === 'F' ? 1 : selectedUser.gender === 'M' ? 0 : -1;
        const dynamicUserFlags: InspectionVariable[] = [];
        const dynamicUserActions: InspectionVariable[] = [];

        if (selectedUser.isHC) dynamicUserFlags.push({ key: '@is_hc', value: '' });
        if (hasSelectedUserRights) dynamicUserFlags.push({ key: '@has_rights', value: '' });
        if (isSelectedUserOwner) dynamicUserFlags.push({ key: '@is_owner', value: '' });
        if (isSelectedUserGroupAdmin) dynamicUserFlags.push({ key: '@is_group_admin', value: '' });
        if (isSelectedUserMuted) dynamicUserFlags.push({ key: '@is_muted', value: '' });
        if (isSelectedUserTrading) dynamicUserFlags.push({ key: '@is_trading', value: '' });
        if (WIRED_FREEZE_EFFECT_IDS.has(effectValue)) dynamicUserFlags.push({ key: '@is_frozen', value: '' });
        if (effectValue > 0) dynamicUserActions.push({ key: '@effect_id', value: `${effectValue} (${getEffectDisplayName(effectValue)})` });
        if (teamData) dynamicUserActions.push({ key: '@team_score', value: String(teamData.score) });
        if (teamData) dynamicUserActions.push({ key: '@team_color', value: `${teamData.colorId} (${getTeamColorDisplayName(teamData.colorId)})` });
        if (teamData) dynamicUserActions.push({ key: '@team_type', value: `${teamData.typeId} (${getTeamTypeDisplayName(teamData.typeId)})` });
        if (signValue >= 0) dynamicUserActions.push({ key: '@sign', value: `${signValue} (${getSignDisplayName(signValue)})` });
        if (danceValue > 0) dynamicUserActions.push({ key: '@dance', value: `${danceValue} (${getDanceDisplayName(danceValue)})` });
        if (expressionValue === AvatarExpressionEnum.IDLE.ordinal) dynamicUserActions.push({ key: '@is_idle', value: '' });
        if (handItemValue > 0) dynamicUserActions.push({ key: '@handitem_id', value: `${handItemValue} (${getHandItemDisplayName(handItemValue)})` });

        const customVariables: InspectionVariable[] = selectedUserCustomVariableDefinitions.map((definition) => {
            const assignment = selectedUserAssignmentMap.get(definition.itemId);

            return {
                key: definition.name,
                value: definition.hasValue ? String(assignment?.value ?? 0) : '',
                editable: canEditSelectedUser && definition.hasValue
            };
        });

        return [
            ...customVariables,
            { key: '@index', value: String(selectedUser.roomIndex) },
            { key: '@type', value: String(selectedUserTypeValue), label: getBuiltinTextConnectorLabel('user', '@type', selectedUserTypeValue) },
            { key: '@gender', value: String(selectedUserGenderValue), label: getBuiltinTextConnectorLabel('user', '@gender', selectedUserGenderValue) },
            { key: '@level', value: String(currentControllerLevel) },
            { key: '@achievement_score', value: String(selectedUser.achievementScore ?? 0) },
            ...dynamicUserFlags,
            ...dynamicUserActions,
            { key: '@position_x', value: String(liveState?.positionX ?? 0), editable: canEditSelectedUser },
            { key: '@position_y', value: String(liveState?.positionY ?? 0), editable: canEditSelectedUser },
            {
                key: '@direction',
                value: String(liveState?.direction ?? 0),
                label: getBuiltinTextConnectorLabel('user', '@direction', liveState?.direction ?? 0),
                editable: canEditSelectedUser
            },
            { key: '@altitude', value: String(liveState?.altitude ?? 0) },
            ...(Number(selectedUser.favouriteGroupId ?? 0) > 0 ? [{ key: '@favourite_group_id', value: String(selectedUser.favouriteGroupId) }] : []),
            ...(selectedUser.roomEntryMethod && selectedUser.roomEntryMethod !== 'unknown'
                ? [{ key: '@room_entry.method', value: `${getRoomEntryMethodNumericValue(selectedUser.roomEntryMethod)} (${selectedUser.roomEntryMethod})` }]
                : []),
            ...(selectedUser.roomEntryMethod === 'teleport' && Number(selectedUser.roomEntryTeleportId ?? 0) > 0
                ? [{ key: '@room_entry.teleport_id', value: String(selectedUser.roomEntryTeleportId) }]
                : []),
            { key: identityKey, value: String(selectedUser.kind === 'bot' || selectedUser.kind === 'rentable_bot' ? Math.abs(selectedUser.userId ?? 0) : (selectedUser.userId ?? 0)) },
            ...(petOwnerId > 0 ? [{ key: '@pet_owner_id', value: String(petOwnerId) }] : [])
        ];
};

export interface RoomInspectionInput {
    roomSession: IRoomSession | null;
    /** The client clock the tab ticks with. */
    now: number;
    roomEnteredAt: number;
    canEditInspection: boolean;
    roomCustomVariableDefinitions: ReadonlyArray<CustomDefinition>;
    inspectedRoomValues: ReadonlyMap<number, number>;
}

export const buildRoomInspectionVariables = (input: RoomInspectionInput): InspectionVariable[] => {
    const { roomSession, now: globalClock, roomEnteredAt, canEditInspection, roomCustomVariableDefinitions, inspectedRoomValues } = input;

        if (!roomSession) return [];

        const roomId = roomSession.roomId;
        const unitObjects = GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.UNIT);
        const floorObjects = GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.FLOOR);
        const wallObjects = GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.WALL);

        const teamSizes: Record<number, number> = {
            1: 0,
            2: 0,
            3: 0,
            4: 0
        };

        let userCount = 0;

        for (const roomObject of unitObjects) {
            if (!roomObject) continue;

            const userData = roomSession.userDataManager.getUserDataByIndex(roomObject.id);

            if (!userData || userData.type !== RoomObjectType.USER) continue;

            userCount++;

            const effectValue = Number(roomObject.model.getValue<number>(RoomObjectVariable.FIGURE_EFFECT) ?? 0);
            const teamData = getTeamEffectData(roomId, effectValue);

            if (!teamData) continue;

            teamSizes[teamData.colorId] = teamSizes[teamData.colorId] + 1;
        }

        const hotelTimeZone = roomSession.hotelTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const hotelTimeSnapshotMs = Number(roomSession.hotelTimeSnapshotMs ?? 0);
        const hotelTimeSyncMs = Number(roomSession.hotelTimeSyncMs ?? 0);
        const hotelCurrentTimeMs =
            hotelTimeSnapshotMs > 0 && hotelTimeSyncMs > 0 ? hotelTimeSnapshotMs + Math.max(0, globalClock - hotelTimeSyncMs) : globalClock;
        const hotelNow = getHotelDateTimeParts(hotelCurrentTimeMs, hotelTimeZone);
        const clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const hotelTimeZoneOffsetMinutes = getTimeZoneOffsetMinutes(hotelCurrentTimeMs, hotelTimeZone);
        const clientTimeZoneOffsetMinutes = getTimeZoneOffsetMinutes(hotelCurrentTimeMs, clientTimeZone);
        const weekdayIndex = getMondayBasedWeekday(hotelNow);
        const monthIndex = hotelNow.month;
        // Only the variables the server reported for the room, as AIR lists the reply's values.
        const customVariables: InspectionVariable[] = roomCustomVariableDefinitions
            .filter((definition) => inspectedRoomValues.has(definition.itemId))
            .map((definition) => ({
                key: definition.name,
                value: String(inspectedRoomValues.get(definition.itemId) ?? 0),
                editable: canEditInspection
            }));

        return [
            ...customVariables,
            { key: '@furni_count', value: String(floorObjects.length + wallObjects.length) },
            { key: '@user_count', value: String(userCount) },
            { key: '@wired_timer', value: String(Math.max(0, Math.floor((globalClock - roomEnteredAt) / 500))) },
            { key: '@team_red_score', value: String(getRoomTeamScore(roomId, 1)) },
            { key: '@team_green_score', value: String(getRoomTeamScore(roomId, 2)) },
            { key: '@team_blue_score', value: String(getRoomTeamScore(roomId, 3)) },
            { key: '@team_yellow_score', value: String(getRoomTeamScore(roomId, 4)) },
            { key: '@team_red_size', value: String(teamSizes[1]) },
            { key: '@team_green_size', value: String(teamSizes[2]) },
            { key: '@team_blue_size', value: String(teamSizes[3]) },
            { key: '@team_yellow_size', value: String(teamSizes[4]) },
            { key: '@room_id', value: String(roomId) },
            { key: '@group_id', value: String(Number(roomSession.groupId ?? 0)) },
            { key: '@timezone_server', value: `${hotelTimeZoneOffsetMinutes} (${hotelTimeZone})` },
            { key: '@timezone_client', value: `${clientTimeZoneOffsetMinutes} (${clientTimeZone})` },
            { key: '@current_time', value: String(Math.floor(hotelCurrentTimeMs / 1000)) },
            { key: '@current_time.milliseconds_of_seconds', value: String(hotelNow.millisecond) },
            { key: '@current_time.seconds_of_minute', value: String(hotelNow.second) },
            { key: '@current_time.minute_of_hour', value: String(hotelNow.minute) },
            { key: '@current_time.hour_of_day', value: String(hotelNow.hour) },
            { key: '@current_time.day_of_week', value: `${weekdayIndex} (${WEEKDAY_NAMES[weekdayIndex - 1]})` },
            { key: '@current_time.day_of_month', value: String(hotelNow.day) },
            { key: '@current_time.day_of_year', value: String(getDayOfYear(hotelNow)) },
            { key: '@current_time.week_of_year', value: String(getIsoWeekOfYear(hotelNow)) },
            { key: '@current_time.month_of_year', value: `${monthIndex} (${MONTH_NAMES[monthIndex - 1]})` },
            { key: '@current_time.year', value: String(hotelNow.year) }
        ];
};
