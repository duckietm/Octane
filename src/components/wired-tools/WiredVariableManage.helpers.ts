import { GetRoomEngine, GetSessionDataManager, type IRoomSession, RoomObjectCategory, RoomObjectType, RoomObjectVariable } from '@octane/renderer';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { decodeUserVariableHolder, findUserVariableHolderData } from '../../api/wired/WiredUserVariableHolders';
import type { WiredPermanentVariablesHolder } from '../../hooks/wired-tools/useWiredPermanentVariables';
import type { ManagedHolder, VariablesElementType } from './WiredCreatorTools.types';
import { HOLDER_TYPE_FURNI, HOLDER_TYPE_USER, type WiredHolderDescription } from './WiredVariableOwnersPanel';

/** The texts of the management windows: who a holder is, and what the detail window says about it. */

/** The column header of the holder kind. */
export const variableManageCategoryHeader = (variablesType: VariablesElementType): string => {
    switch (variablesType) {
        case 'furni':
            return localizeWithFallback('octane.wired_tools.furni_type', 'Furni type');
        case 'global':
            return 'Scope';
        case 'context':
            return localizeWithFallback('octane.wired_tools.execution_scope', 'Execution scope');
        default:
            return localizeWithFallback('octane.wired_tools.user_type', 'User type');
    }
};

export const managedHolderPanelTitle = (variablesType: VariablesElementType): string => {
    switch (variablesType) {
        case 'furni':
            return localizeWithFallback('octane.wired_tools.manage_furni_variables', 'Manage Furni Variables');
        case 'global':
            return localizeWithFallback('octane.wired_tools.manage_global_variables', 'Manage Global Variables');
        case 'context':
            return localizeWithFallback('octane.wired_tools.manage_context_variables', 'Manage Context Variables');
        default:
            return localizeWithFallback('wiredmenu.variable_management_detail.title', 'Manage User Variables');
    }
};

export const managedHolderWarningText = (variablesType: VariablesElementType): string => {
    switch (variablesType) {
        case 'furni':
            return localizeWithFallback(
                'octane.wired_tools.use_this_tool_only_for_furni',
                'Use this tool only for furni that are currently loaded in the room. Reload the panel after major room changes.'
            );
        case 'global':
            return localizeWithFallback(
                'octane.wired_tools.global_variables_are_room_scoped_only',
                'Global variables are room-scoped. Only the latest update time is tracked for these values.'
            );
        case 'context':
            return localizeWithFallback(
                'octane.wired_tools.context_variables_only_live_inside_the',
                'Context variables only live inside the current wired execution. They are shared through the signal chain until a branch overrides them.'
            );
        default:
            return localizeWithFallback(
                'wiredmenu.variable_management_detail.info',
                'Do not use this tool for users who are currently in the room/using the changed variable in another room.'
            ).replace(/\\n/g, '\n');
    }
};

/** The holder's furni in the room, with its category; null when it was picked up. */
export const findFurniHolder = (roomId: number, objectId: number) => {
    for (const category of [RoomObjectCategory.FLOOR, RoomObjectCategory.WALL]) {
        const roomObject = GetRoomEngine().getRoomObject(roomId, objectId, category);

        if (roomObject) return { roomObject, category };
    }

    return null;
};

/** A holder's kind and name for its row in the owners window. */
export const describeWiredVariableHolder = (
    roomSession: IRoomSession | null,
    entityType: number,
    entityId: number,
    entityName: string
): WiredHolderDescription => {
    if (entityType === HOLDER_TYPE_USER) {
        const userData = findUserVariableHolderData(roomSession?.userDataManager, entityId);
        const decoded = decodeUserVariableHolder(entityId);
        const categoryLabel =
            userData?.type === RoomObjectType.RENTABLE_BOT
                ? localizeWithFallback('octane.wired_tools.rentable_bot', 'Rentable bot')
                : decoded?.kind === 'pet'
                  ? localizeWithFallback('wiredfurni.params.usertype.2', 'Pet')
                  : decoded?.kind === 'bot'
                    ? localizeWithFallback('wiredfurni.params.usertype.4', 'Bot')
                    : localizeWithFallback('wiredfurni.params.usertype.1', 'Habbo');

        return { categoryLabel, entityName: userData?.name || entityName || `#${decoded?.id ?? entityId}` };
    }

    if (entityType === HOLDER_TYPE_FURNI) {
        const found = roomSession ? findFurniHolder(roomSession.roomId, entityId) : null;
        const isWall = found?.category === RoomObjectCategory.WALL;
        const typeId = found?.roomObject.model?.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID) ?? 0;
        const furnitureData = !found ? null : isWall ? GetSessionDataManager().getWallItemData(typeId) : GetSessionDataManager().getFloorItemData(typeId);

        return {
            categoryLabel: isWall
                ? localizeWithFallback('octane.wired_tools.wall_furni', 'Wall furni')
                : localizeWithFallback('octane.wired_tools.floor_furni', 'Floor furni'),
            entityName: furnitureData?.name || furnitureData?.className || entityName || `#${entityId}`
        };
    }

    return { categoryLabel: 'Global', entityName: entityName || `Room #${entityId}` };
};

const officialLines = (key: string, fallback: string, values: Record<string, string>): string[] =>
    localizeWithFallback(key, fallback, Object.keys(values), Object.values(values))
        .split(/\\n|\n/)
        .map((line) => line.trim())
        .filter(Boolean);

/** AIR `variable_management_detail.info.user|pet|bot`: name and id, and for a pet or bot its owner too. */
export const permanentHolderInfoLines = (holder: WiredPermanentVariablesHolder): string[] => {
    const id = String(decodeUserVariableHolder(holder.entityId)?.id ?? holder.entityId);

    if (holder.entityType === 1)
        return officialLines('wiredmenu.variable_management_detail.info.user', 'Name: %name%\nUser ID: %id%', { name: holder.name, id });

    const kind = holder.entityType === 2 ? 'pet' : 'bot';

    return officialLines(
        `wiredmenu.variable_management_detail.info.${kind}`,
        `Name: %name%\n${kind === 'pet' ? 'Pet' : 'Bot'} ID: %id%\nOwner: %owner_name%\nOwner ID: %owner_id%`,
        { name: holder.name, id, owner_name: holder.ownerName, owner_id: String(holder.ownerId) }
    );
};

/** The lines about a holder read from the room itself: kind, name, owner and id. */
export const managedHolderInfoLines = (holder: ManagedHolder, roomSession: IRoomSession | null): string[] => {
    const header = variableManageCategoryHeader(holder.type);

    if (holder.type === 'global' || holder.type === 'context') {
        const roomId = String(roomSession?.roomId ?? holder.entityId);

        return [
            `${header}: Room`,
            localizeWithFallback('octane.wired_tools.name_room_room_id', 'Name: Room #%room_id%', ['room_id'], [roomId]),
            localizeWithFallback('octane.wired_tools.room_id_room_id', 'Room id: %room_id%', ['room_id'], [roomId])
        ];
    }

    const name = localizeWithFallback('octane.wired_tools.name_entity_name', 'Name: %entity_name%', ['entity_name'], [holder.entityName]);

    if (holder.type === 'furni') {
        const owner = roomSession
            ? findFurniHolder(roomSession.roomId, holder.entityId)?.roomObject.model?.getValue<string>(RoomObjectVariable.FURNITURE_OWNER_NAME)
            : '';

        return [
            `${header}: ${holder.categoryLabel}`,
            name,
            ...(owner ? [localizeWithFallback('octane.wired_tools.owner_owner', 'Owner: %owner%', ['owner'], [owner])] : []),
            localizeWithFallback('octane.wired_tools.furni_id_entity_id', 'Furni id: %entity_id%', ['entity_id'], [String(holder.entityId)])
        ];
    }

    const userData = findUserVariableHolderData(roomSession?.userDataManager, holder.entityId);
    const decoded = decodeUserVariableHolder(holder.entityId);
    const idLabel =
        decoded?.kind === 'pet'
            ? localizeWithFallback('octane.wired_tools.pet_id', 'Pet id')
            : decoded?.kind === 'bot'
              ? localizeWithFallback('octane.wired_tools.bot_id', 'Bot id')
              : localizeWithFallback('octane.wired_tools.user_id', 'User id');

    return [
        `${header}: ${holder.categoryLabel}`,
        name,
        ...(decoded?.kind !== 'user' && userData?.ownerName
            ? [localizeWithFallback('octane.wired_tools.owner_owner_name', 'Owner: %owner_name%', ['owner_name'], [userData.ownerName])]
            : []),
        `${idLabel}: ${decoded?.id ?? holder.entityId}`
    ];
};
