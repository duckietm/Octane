import type { IWiredVariableData } from '@octane/renderer';
import {
    WIRED_INSPECTION_OBJECT_TYPE_FURNI,
    WIRED_INSPECTION_OBJECT_TYPE_GLOBAL,
    WIRED_INSPECTION_OBJECT_TYPE_USER
} from '../../api/wired/WiredObjectInspection';
import { compareWiredVariables, type WiredVariableCatalog, wiredVariablePickerRows } from '../../api/wired/WiredVariableCatalog';
import { parseWiredVariableValue, type WiredVariableValueText, wiredVariableValueText } from '../../api/wired/WiredVariableValueText';
import type { IWiredVariablePickerEntry } from '../wired/views/WiredVariablePickerData';
import type { InspectionElementType, ParsedWallLocation } from './WiredCreatorTools.types';

/** One line of the inspection table, or of the detail window: a variable the object has. */
export interface WiredObjectVariableRow {
    id: string;
    name: string;
    value: number | null;
    text: WiredVariableValueText;
    /** What the edit field opens with: the bare number. */
    editText: string;
    editable: boolean;
    removable: boolean;
}

/** The catalogue row of a wall item's place on its wall. */
export const WALL_OFFSET_VARIABLE_ID = '-190';

/** Variables AIR has no row for; our server sends them under their own name. All can be changed but the clock's zone. */
const EXTRA_VARIABLES: ReadonlyMap<string, boolean> = new Map([
    ['@opacity', true],
    ['@gravity', true],
    ['@player_score', true],
    ['@timezone_server', false]
]);

export const inspectionObjectType = (type: InspectionElementType): number => {
    switch (type) {
        case 'furni':
            return WIRED_INSPECTION_OBJECT_TYPE_FURNI;
        case 'user':
            return WIRED_INSPECTION_OBJECT_TYPE_USER;
        default:
            return WIRED_INSPECTION_OBJECT_TYPE_GLOBAL;
    }
};

export const toWiredObjectVariableRow = (variable: IWiredVariableData, value: number | null, canModify: boolean): WiredObjectVariableRow => {
    const held = variable.hasValue ? value : null;

    return {
        id: variable.variableId,
        name: variable.variableName,
        value: held,
        text: wiredVariableValueText(variable, held),
        editText: held === null ? '' : String(held),
        editable: canModify && variable.hasValue && variable.canWriteValue,
        removable: canModify && variable.canCreateAndDelete
    };
};

/**
 * The inspection table (AIR WiredMenuInspectionTab): what the server sent for the object, under the catalogue's names
 * and flags and in its order; variables the catalogue does not list, or hides, are left out. Our own ones follow.
 */
export const buildInspectionRows = (
    values: ReadonlyMap<string, number> | null,
    catalog: WiredVariableCatalog,
    canModify: boolean,
    wallLocation: ParsedWallLocation | null = null
): WiredObjectVariableRow[] => {
    if (!values) return [];

    const rows = [...values]
        .map(([id, value]) => ({ variable: catalog.get(id)?.variable, value }))
        .filter((entry): entry is { variable: IWiredVariableData; value: number } => !!entry.variable && !entry.variable.isInvisible)
        .sort((left, right) => compareWiredVariables(left.variable, right.variable))
        .map(({ variable, value }) => {
            const row = toWiredObjectVariableRow(variable, value, canModify);

            if (row.id !== WALL_OFFSET_VARIABLE_ID || !wallLocation) return row;

            const text = `${wallLocation.localX},${wallLocation.localY}`;

            return { ...row, text: { kind: 'plain' as const, text, tooltip: text }, editText: text, editable: canModify };
        });

    for (const [name, writable] of EXTRA_VARIABLES) {
        const value = values.get(name);

        if (value === undefined) continue;

        rows.push({
            id: name,
            name,
            value,
            text: { kind: 'plain', text: String(value), tooltip: String(value) },
            editText: String(value),
            editable: canModify && writable,
            removable: false
        });
    }

    return rows;
};

/** What "Give variable" offers: every variable of the target that can be created and that the object does not have yet. */
export const wiredGiveVariables = (catalog: WiredVariableCatalog, variableTarget: number, heldIds: ReadonlySet<string>): IWiredVariableData[] =>
    wiredVariablePickerRows(catalog, variableTarget).filter((variable) => variable.canCreateAndDelete && !heldIds.has(variable.variableId));

/** What the "Give variable" form needs of a variable. */
export type WiredGiveVariable = Pick<IWiredVariableData, 'variableId' | 'variableName' | 'variableTarget' | 'variableType' | 'hasValue'>;

export const toGiveVariableEntry = (variable: WiredGiveVariable): IWiredVariablePickerEntry => ({
    id: variable.variableId,
    token: variable.variableId,
    label: variable.variableName,
    displayLabel: variable.variableName,
    searchableText: variable.variableName,
    selectable: true,
    hasValue: variable.hasValue,
    kind: 'custom',
    variableType: variable.variableType,
    target: variable.variableTarget === 0 ? 'furni' : variable.variableTarget === 1 ? 'user' : 'global'
});

/** The value a new variable starts with: 0 when it has none or the field holds no number. */
export const giveVariableValue = (variable: Pick<IWiredVariableData, 'hasValue'>, text: string): number => {
    const value = parseWiredVariableValue(text);

    return variable.hasValue && !Number.isNaN(value) ? value : 0;
};

/** The row to select after one went away: the one that took its place, else the new last one. */
export const rowAfterRemoval = (rows: readonly { id: string }[], removedIndex: number): string =>
    rows.length && removedIndex >= 0 ? rows[Math.min(removedIndex, rows.length - 1)].id : '';

/** A typed place on the wall, "x,y"; null when it is none. */
export const parseWallOffset = (text: string): { x: number; y: number } | null => {
    const match = /^\s*(-?\d+)\s*[,;]\s*(-?\d+)\s*$/.exec(text);

    return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
};

/** A wall item's place as the room engine writes it, `:w=1,2 l=3,4 r`. */
export const parseWallLocation = (wallLocation: string): ParsedWallLocation | null => {
    if (!wallLocation) return null;

    const match = wallLocation.match(/^:w=(-?\d+),(-?\d+)\s+l=(-?\d+),(-?\d+)\s+([^\s]+)$/i);

    if (!match) return null;

    return {
        width: parseInt(match[1], 10),
        height: parseInt(match[2], 10),
        localX: parseInt(match[3], 10),
        localY: parseInt(match[4], 10),
        direction: match[5]
    };
};
