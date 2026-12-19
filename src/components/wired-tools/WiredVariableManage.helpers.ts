import { GetRoomEngine, type IRoomSession, type IWiredPermanentVariable, RoomObjectCategory, RoomObjectType, RoomObjectVariable } from '@octane/renderer';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { decodeUserVariableHolder, findUserVariableHolderData } from '../../api/wired/WiredUserVariableHolders';
import { permanentVariableItemId } from '../../hooks/wired-tools/useWiredPermanentVariables';
import { isDerivedVariableItemId } from '../wired/views/WiredVariablePickerData';
import type { ManagedHolderVariableEntry, VariableManageEntry, VariablesElementType } from './WiredCreatorTools.types';
import { getVariableAvailabilityLabel } from './WiredInspectionDisplay.helpers';

/**
 * The "Manage" panel of the Variables tab: the variables one holder (a user, a furni, the room) has, the ones it can
 * still be given, and the texts around them.
 */

interface HolderDefinition {
    itemId: number;
    name: string;
    hasValue: boolean;
    isReadOnly?: boolean;
    availability: number;
}

interface HolderAssignment {
    variableItemId: number;
    value: number | null;
    createdAt?: number;
    updatedAt?: number;
}

const byName = (left: { name: string }, right: { name: string }) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' });

const toEntry = (
    definition: HolderDefinition,
    target: 'user' | 'furni' | 'global',
    value: number | null,
    createdAt: number,
    updatedAt: number
): ManagedHolderVariableEntry => ({
    variableItemId: definition.itemId,
    name: definition.name,
    hasValue: definition.hasValue,
    isReadOnly: !!definition.isReadOnly,
    value,
    availability: getVariableAvailabilityLabel(definition.availability, target),
    createdAt,
    updatedAt
});

const assignedEntries = (
    assignments: ReadonlyArray<HolderAssignment>,
    definitionsById: ReadonlyMap<number, HolderDefinition>,
    target: 'user' | 'furni'
): ManagedHolderVariableEntry[] =>
    assignments
        .map((assignment) => {
            const definition = definitionsById.get(assignment.variableItemId);

            return definition ? toEntry(definition, target, assignment.value, Number(assignment.createdAt ?? 0), Number(assignment.updatedAt ?? 0)) : null;
        })
        .filter((entry): entry is ManagedHolderVariableEntry => !!entry)
        .sort(byName);

export interface ManagedHolderInput {
    variablesType: VariablesElementType;
    holder: VariableManageEntry | null;
    /** The holder's permanent variables from the server when it is a user who is not in the room, else undefined. */
    absentVariables?: ReadonlyArray<IWiredPermanentVariable> | null;
    userVariableAssignments: Readonly<Record<number, ReadonlyArray<HolderAssignment>>>;
    userVariableDefinitionsById: ReadonlyMap<number, HolderDefinition>;
    furniVariableAssignments: Readonly<Record<number, ReadonlyArray<HolderAssignment>>>;
    furniVariableDefinitionsById: ReadonlyMap<number, HolderDefinition>;
    roomVariableDefinitions: ReadonlyArray<HolderDefinition>;
    roomVariableAssignmentMap: ReadonlyMap<number, { value: number | null; updatedAt?: number }>;
}

/** The variables the holder has, by name. A user away from the room is read from the server's permanent variables. */
export const buildManagedHolderVariableEntries = (input: ManagedHolderInput): ManagedHolderVariableEntry[] => {
    const { variablesType, holder, absentVariables } = input;

    if (!holder) return [];

    if (absentVariables !== undefined) {
        return (absentVariables ?? [])
            .map((variable) => {
                const definition = input.userVariableDefinitionsById.get(permanentVariableItemId(variable.variableId));

                return definition
                    ? toEntry(definition, 'user', variable.value, Math.floor(variable.creationTime / 1000), Math.floor(variable.lastUpdateTime / 1000))
                    : null;
            })
            .filter((entry): entry is ManagedHolderVariableEntry => !!entry)
            .sort(byName);
    }

    switch (variablesType) {
        case 'user':
            return assignedEntries(input.userVariableAssignments[holder.entityId] || [], input.userVariableDefinitionsById, 'user');
        case 'furni':
            return assignedEntries(input.furniVariableAssignments[holder.entityId] || [], input.furniVariableDefinitionsById, 'furni');
        case 'context':
            return [];
        default:
            return input.roomVariableDefinitions
                .map((definition) => {
                    const assignment = input.roomVariableAssignmentMap.get(definition.itemId);

                    return toEntry(definition, 'global', assignment?.value ?? 0, 0, Number(assignment?.updatedAt ?? 0));
                })
                .sort(byName);
    }
};

/**
 * The variables the holder can still be given: not yet assigned, writable and made with a box; a user who is away
 * only those kept between visits (AIR variableFilter: permanent, shared).
 */
export const availableHolderDefinitions = <D extends HolderDefinition>(
    variablesType: VariablesElementType,
    holder: VariableManageEntry | null,
    entries: ReadonlyArray<ManagedHolderVariableEntry>,
    definitions: ReadonlyArray<D>,
    holderIsAway: boolean
): D[] => {
    if (!holder || variablesType === 'global' || variablesType === 'context') return [];

    const assignedIds = new Set(entries.map((entry) => entry.variableItemId));

    return definitions
        .filter((definition) => !assignedIds.has(definition.itemId) && !definition.isReadOnly && !isDerivedVariableItemId(definition.itemId))
        .filter((definition) => !holderIsAway || definition.availability === 10 || definition.availability === 11)
        .sort(byName);
};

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
            return localizeWithFallback('octane.wired_tools.manage_user_variables', 'Manage User Variables');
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
                'octane.wired_tools.do_not_use_this_tool_for',
                'Do not use this tool for users who are currently in the room/using the changed variable in another room.'
            );
    }
};

/** A furni holder's room object category, from the row's category label. */
export const managedHolderFurniCategory = (holder: VariableManageEntry | null): number =>
    holder?.categoryLabel === 'Wall furni' ? RoomObjectCategory.WALL : RoomObjectCategory.FLOOR;

/** The lines above the holder's variables: kind, name, owner and id. */
export const managedHolderInfoLines = (variablesType: VariablesElementType, holder: VariableManageEntry | null, roomSession: IRoomSession | null): string[] => {
    if (!holder || !roomSession) return [];

    const header = variableManageCategoryHeader(variablesType);
    const nameLine = localizeWithFallback('octane.wired_tools.name_entity_name', 'Name: %entity_name%', ['entity_name'], [String(holder.entityName)]);

    if (variablesType === 'user') {
        const userData = findUserVariableHolderData(roomSession.userDataManager, holder.entityId);
        const decoded = decodeUserVariableHolder(holder.entityId);
        const idLabel =
            decoded?.kind === 'pet'
                ? localizeWithFallback('octane.wired_tools.pet_id', 'Pet id')
                : decoded?.kind === 'bot'
                  ? localizeWithFallback('octane.wired_tools.bot_id', 'Bot id')
                  : localizeWithFallback('octane.wired_tools.user_id', 'User id');

        return [
            `${header}: ${holder.categoryLabel}`,
            nameLine,
            ...(decoded?.kind !== 'user' && userData?.ownerName
                ? [localizeWithFallback('octane.wired_tools.owner_owner_name', 'Owner: %owner_name%', ['owner_name'], [String(userData.ownerName)])]
                : []),
            `${idLabel}: ${decoded?.id ?? holder.entityId}`,
            ...(userData?.type === RoomObjectType.PET ? [`Pet level: ${Number(userData.petLevel ?? 0)}`] : [])
        ];
    }

    if (variablesType === 'furni') {
        const owner =
            GetRoomEngine()
                .getRoomObject(roomSession.roomId, holder.entityId, managedHolderFurniCategory(holder))
                ?.model?.getValue<string>(RoomObjectVariable.FURNITURE_OWNER_NAME) || '';

        return [
            `${header}: ${holder.categoryLabel}`,
            nameLine,
            ...(owner ? [localizeWithFallback('octane.wired_tools.owner_owner', 'Owner: %owner%', ['owner'], [String(owner)])] : []),
            localizeWithFallback('octane.wired_tools.furni_id_entity_id', 'Furni id: %entity_id%', ['entity_id'], [String(holder.entityId)])
        ];
    }

    if (variablesType === 'context') {
        return [
            `${header}: Current execution`,
            nameLine,
            localizeWithFallback('octane.wired_tools.context_id_entity_id', 'Context id: %entity_id%', ['entity_id'], [String(holder.entityId)])
        ];
    }

    return [
        `${header}: Room`,
        localizeWithFallback('octane.wired_tools.name_room_room_id', 'Name: Room #%room_id%', ['room_id'], [String(roomSession.roomId)]),
        localizeWithFallback('octane.wired_tools.room_id_room_id', 'Room id: %room_id%', ['room_id'], [String(roomSession.roomId)])
    ];
};
