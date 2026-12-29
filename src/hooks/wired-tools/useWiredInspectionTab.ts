import {
    FurnitureWallUpdateComposer,
    type IRoomSession,
    type IWiredVariableData,
    RoomObjectCategory,
    WIRED_OBJECT_VARIABLE_ACTION_CREATE,
    WIRED_OBJECT_VARIABLE_ACTION_DELETE,
    WIRED_OBJECT_VARIABLE_ACTION_SET,
    WiredObjectVariableChangeComposer
} from '@octane/renderer';
import { useEffect, useMemo, useState } from 'react';
import {
    canHighlightWiredBoxesFor,
    getWiredObjectInspectionRequest,
    localizeWithFallback,
    parseWiredVariableValue,
    SendMessageComposer,
    WiredSelectionVisualizer,
    type WiredVariableCatalog
} from '../../api';
import {
    buildInspectionRows,
    inspectionObjectType,
    parseWallOffset,
    WALL_OFFSET_VARIABLE_ID,
    type WiredObjectVariableRow,
    wiredGiveVariables
} from '../../components/wired-tools/WiredInspectionRows.helpers';
import type { WiredInspectionTabViewProps } from '../../components/wired-tools/WiredInspectionTabView';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useWiredInspectionSelection } from './useWiredInspectionSelection';
import { useWiredObjectInspection } from './useWiredObjectInspection';
import { useWiredRowSelection } from './useWiredRowSelection';

const { setKeepSelected } = useWiredCreatorToolsUiStore.getState();

export interface WiredInspectionTabOptions {
    roomSession: IRoomSession | null;
    isViewing: boolean;
    canInspect: boolean;
    canModify: boolean;
    catalog: WiredVariableCatalog;
    catalogReady: boolean;
}

/**
 * AIR's WiredMenuInspectionTab: the picked furni or user, or the room, with every variable the server says it has,
 * the changes to them, giving and removing, and the highlight of the wired boxes that picked the furni.
 */
export const useWiredInspectionTab = ({ roomSession, isViewing, canInspect, canModify, catalog, catalogReady }: WiredInspectionTabOptions) => {
    const { inspectionType, selectedFurni, selectedUser, keepSelected, previewRevision, wallLocation, inspectFurni, inspectUser } = useWiredInspectionSelection(
        {
            roomSession,
            isViewing
        }
    );
    const [highlightedObject, setHighlightedObject] = useState('');
    const furniId = selectedFurni?.objectId ?? null;
    const userIndex = selectedUser?.roomIndex ?? null;
    const request = useMemo(
        () =>
            getWiredObjectInspectionRequest(
                inspectionType,
                furniId === null ? null : { objectId: furniId },
                userIndex === null ? null : { roomIndex: userIndex }
            ),
        [inspectionType, furniId, userIndex]
    );
    const { data } = useWiredObjectInspection({ active: isViewing && !!roomSession?.roomId && canInspect, request });
    const objectKey = `${roomSession?.roomId ?? 0}:${inspectionType}:${request?.objectId ?? ''}:${selectedFurni?.category ?? ''}`;
    const rows = useMemo(() => buildInspectionRows(data?.values ?? null, catalog, canModify, wallLocation), [data, catalog, canModify, wallLocation]);
    const { selectedId, selectedRow, select, expectRemoval } = useWiredRowSelection(rows, objectKey);
    const variableTarget = inspectionObjectType(inspectionType);
    const giveVariables = useMemo(
        () => (data && inspectionType !== 'global' ? wiredGiveVariables(catalog, variableTarget, new Set(data.values.keys())) : []),
        [data, inspectionType, catalog, variableTarget]
    );
    const canGive = canModify && inspectionType !== 'global' && !!data;
    const canHighlight = canHighlightWiredBoxesFor(data);
    const wiredBoxes = canHighlight && data ? data.configuredInWireds.join(',') : '';
    const isHighlighting = isViewing && canHighlight && highlightedObject === objectKey;

    useEffect(() => {
        if (highlightedObject && (!isViewing || highlightedObject !== objectKey)) setHighlightedObject('');
    }, [highlightedObject, isViewing, objectKey]);

    useEffect(() => {
        if (!isHighlighting || !wiredBoxes) return;

        const objects = wiredBoxes.split(',').map((id) => ({ category: RoomObjectCategory.FLOOR, objectId: Number(id) }));

        WiredSelectionVisualizer.applyVariableHighlightToObjects(objects);

        return () => WiredSelectionVisualizer.clearVariableHighlightFromObjects(objects);
    }, [isHighlighting, wiredBoxes]);

    const send = (variableId: string, value: number, action: number) => {
        if (request && canModify) SendMessageComposer(new WiredObjectVariableChangeComposer(request.type, request.objectId, variableId, value, action));
    };

    const moveOnWall = (text: string) => {
        const offset = parseWallOffset(text);

        if (!offset || !wallLocation || !selectedFurni) return;
        if (offset.x === wallLocation.localX && offset.y === wallLocation.localY) return;

        SendMessageComposer(
            new FurnitureWallUpdateComposer(
                selectedFurni.objectId,
                `:w=${wallLocation.width},${wallLocation.height} l=${offset.x},${offset.y} ${wallLocation.direction}`
            )
        );
    };

    const changeValue = (row: WiredObjectVariableRow, text: string) => {
        if (!row.editable) return;

        if (row.id === WALL_OFFSET_VARIABLE_ID && wallLocation) {
            moveOnWall(text);

            return;
        }

        const value = parseWiredVariableValue(text);

        if (Number.isNaN(value) || value === row.value) return;

        send(row.id, value, WIRED_OBJECT_VARIABLE_ACTION_SET);
    };

    const props: WiredInspectionTabViewProps = {
        selectedFurni,
        selectedUser,
        roomId: roomSession?.roomId ?? null,
        previewRevision,
        previewPlaceholder:
            inspectionType === 'user'
                ? localizeWithFallback('wiredmenu.inspection.preview_user_instruction', 'Select a user')
                : localizeWithFallback('wiredmenu.inspection.preview_furni_instruction', 'Select a furni'),
        keepSelected,
        onKeepSelectedChange: setKeepSelected,
        isLoading: !catalogReady || (!!request && !data),
        objectKey,
        rows,
        selectedVariableId: selectedId,
        onSelectVariable: select,
        onChangeValue: changeValue,
        giveVariables,
        canGive,
        onGive: (variable: Pick<IWiredVariableData, 'variableId'>, value: number) => send(variable.variableId, value, WIRED_OBJECT_VARIABLE_ACTION_CREATE),
        canRemove: inspectionType !== 'global' && !!selectedRow?.removable,
        onRemove: () => {
            if (!selectedRow?.removable) return;

            expectRemoval(selectedRow.id);
            send(selectedRow.id, 0, WIRED_OBJECT_VARIABLE_ACTION_DELETE);
        },
        canHighlightWireds: canHighlight,
        isHighlightingWireds: isHighlighting,
        onToggleHighlightWireds: () => setHighlightedObject(isHighlighting ? '' : objectKey)
    };

    return { props, inspectFurni, inspectUser, pickedKey: objectKey };
};
