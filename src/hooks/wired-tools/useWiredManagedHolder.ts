import {
    type IRoomSession,
    WIRED_OBJECT_VARIABLE_ACTION_CREATE,
    WIRED_OBJECT_VARIABLE_ACTION_DELETE,
    WIRED_OBJECT_VARIABLE_ACTION_SET,
    WiredObjectVariableChangeComposer
} from '@octane/renderer';
import { useMemo } from 'react';
import {
    findUserVariableHolderData,
    getWiredObjectInspectionRequest,
    parseWiredVariableValue,
    SendMessageComposer,
    WIRED_VARIABLE_TYPE_INTERNAL,
    type WiredVariableCatalog
} from '../../api';
import { isPersistedWiredVariable } from '../../api/wired/WiredVariableCatalog';
import type { ManagedHolder } from '../../components/wired-tools/WiredCreatorTools.types';
import {
    buildInspectionRows,
    inspectionObjectType,
    type WiredGiveVariable,
    type WiredObjectVariableRow,
    wiredGiveVariables
} from '../../components/wired-tools/WiredInspectionRows.helpers';
import { useWiredObjectInspection } from './useWiredObjectInspection';
import { useWiredPermanentVariables } from './useWiredPermanentVariables';
import { useWiredRowSelection } from './useWiredRowSelection';

export interface WiredManagedHolderOptions {
    holder: ManagedHolder;
    roomSession: IRoomSession | null;
    canInspect: boolean;
    canModify: boolean;
    catalog: WiredVariableCatalog;
}

/**
 * The detail window's data (AIR VariableManagementDetailController). A user, pet or bot opened from a saved variable
 * is read from the hotel, with its saved variables, whether it is in the room or not; a furni, the room, or a user
 * opened from a variable of this visit is read from the room, with the variables the wired boxes made.
 */
export const useWiredManagedHolder = ({ holder, roomSession, canInspect, canModify, catalog }: WiredManagedHolderOptions) => {
    const isPermanent = holder.type === 'user' && holder.isPersisted;
    const roomIndex = holder.type === 'user' ? findUserVariableHolderData(roomSession?.userDataManager, holder.entityId)?.roomIndex : undefined;
    const permanent = useWiredPermanentVariables(isPermanent ? holder.entityId : null);
    const request = useMemo(() => {
        if (isPermanent || holder.type === 'context') return null;

        return getWiredObjectInspectionRequest(
            holder.type,
            holder.type === 'furni' ? { objectId: holder.entityId } : null,
            roomIndex === undefined ? null : { roomIndex }
        );
    }, [isPermanent, holder.type, holder.entityId, roomIndex]);
    const inspection = useWiredObjectInspection({ active: !!roomSession?.roomId && canInspect, request, poll: false });
    const permanentVariables = permanent.holder?.variables ?? null;
    const rows = useMemo(() => {
        const values = isPermanent
            ? permanentVariables && new Map(permanentVariables.map((variable) => [variable.variableId, variable.value]))
            : inspection.data && new Map([...inspection.data.values].filter(([id]) => catalog.get(id)?.variable.variableType !== WIRED_VARIABLE_TYPE_INTERNAL));

        return buildInspectionRows(values, catalog, canModify).filter((row) => catalog.has(row.id));
    }, [isPermanent, permanentVariables, inspection.data, catalog, canModify]);
    const objectKey = `${holder.type}:${holder.entityId}`;
    const selection = useWiredRowSelection(rows, objectKey);
    const isLoaded = isPermanent ? !!permanentVariables : !!inspection.data;
    const giveVariables = useMemo(() => {
        if (!isLoaded || holder.type === 'global' || holder.type === 'context') return [];

        return wiredGiveVariables(catalog, inspectionObjectType(holder.type), new Set(rows.map((row) => row.id))).filter(
            (variable) => variable.variableType !== WIRED_VARIABLE_TYPE_INTERNAL && (!isPermanent || isPersistedWiredVariable(variable))
        );
    }, [isLoaded, holder.type, catalog, rows, isPermanent]);

    const send = (variableId: string, value: number, action: number) => {
        if (!canModify) return;

        if (isPermanent) permanent.change(variableId, value, action);
        else if (request) SendMessageComposer(new WiredObjectVariableChangeComposer(request.type, request.objectId, variableId, value, action));
    };

    return {
        permanentHolder: permanent.holder,
        roomIndex,
        objectKey,
        rows,
        selectedId: selection.selectedId,
        select: selection.select,
        giveVariables,
        isLoading: isPermanent ? permanent.isLoading : !!request && !inspection.data,
        refresh: isPermanent ? permanent.refresh : inspection.refresh,
        changeValue: (row: WiredObjectVariableRow, text: string) => {
            const value = parseWiredVariableValue(text);

            if (row.editable && !Number.isNaN(value) && value !== row.value) send(row.id, value, WIRED_OBJECT_VARIABLE_ACTION_SET);
        },
        canGive: canModify && isLoaded && holder.type !== 'global' && holder.type !== 'context',
        give: (variable: WiredGiveVariable, value: number) => send(variable.variableId, value, WIRED_OBJECT_VARIABLE_ACTION_CREATE),
        canRemove: holder.type !== 'global' && !!selection.selectedRow?.removable,
        remove: () => {
            if (!selection.selectedRow?.removable) return;

            selection.expectRemoval(selection.selectedRow.id);
            send(selection.selectedRow.id, 0, WIRED_OBJECT_VARIABLE_ACTION_DELETE);
        }
    };
};
