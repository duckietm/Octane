import type { IWiredVariableData } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { buildInspectionRows, giveVariableValue, parseWallOffset, rowAfterRemoval, wiredGiveVariables } from './WiredInspectionRows.helpers';

const variable = (variableId: string, variableName: string, overrides: Partial<IWiredVariableData> = {}): IWiredVariableData =>
    ({
        variableId,
        variableName,
        variableTarget: 0,
        variableType: 0,
        availabilityType: 0,
        hasValue: true,
        canWriteValue: true,
        canCreateAndDelete: false,
        isInvisible: false,
        textConnector: null,
        textConnectorFallback: null,
        ...overrides
    }) as IWiredVariableData;

const catalogOf = (...variables: IWiredVariableData[]) => new Map(variables.map((entry) => [entry.variableId, { hash: 1, variable: entry }]));

describe('buildInspectionRows', () => {
    const catalog = catalogOf(
        variable('-110', '@state', { variableType: 1 }),
        variable('-100', '@id', { variableType: 1, canWriteValue: false }),
        variable('furni:4', 'zeta', { canCreateAndDelete: true }),
        variable('furni:3', 'alpha', { hasValue: false, canCreateAndDelete: true }),
        variable('furni:9', 'secret', { isInvisible: true }),
        variable('-190', '@wallitem_offset', { variableType: 1, canWriteValue: false })
    );

    it('shows what the server sent, in the order and with the rights of the catalogue', () => {
        const rows = buildInspectionRows(
            new Map([
                ['-110', 2],
                ['-100', 77],
                ['furni:4', 5],
                ['furni:3', 0],
                ['furni:9', 1],
                ['furni:404', 1]
            ]),
            catalog,
            true
        );

        expect(rows.map((row) => row.name)).toEqual(['alpha', 'zeta', '@id', '@state']);
        expect(rows.map((row) => row.text.text)).toEqual(['', '5', '77', '2']);
        expect(rows.map((row) => row.editable)).toEqual([false, true, false, true]);
        expect(rows.map((row) => row.removable)).toEqual([true, true, false, false]);
    });

    it('is read-only without the right to modify and empty without an answer', () => {
        const rows = buildInspectionRows(new Map([['furni:4', 5]]), catalog, false);

        expect(rows[0]).toMatchObject({ editable: false, removable: false });
        expect(buildInspectionRows(null, catalog, true)).toEqual([]);
    });

    it('adds our own variables and writes the place on the wall as x,y', () => {
        const rows = buildInspectionRows(
            new Map([
                ['@opacity', 50],
                ['@timezone_server', 1],
                ['-190', 1]
            ]),
            catalog,
            true,
            { width: 1, height: 2, localX: 7, localY: 9, direction: 'l' }
        );

        expect(rows.map((row) => [row.name, row.text.text, row.editable])).toEqual([
            ['@wallitem_offset', '7,9', true],
            ['@opacity', '50', true],
            ['@timezone_server', '1', false]
        ]);
    });
});

describe('giving and removing', () => {
    it('offers the creatable variables the object lacks, built-in ones included', () => {
        const catalog = catalogOf(
            variable('furni:1', 'held', { canCreateAndDelete: true }),
            variable('furni:2', 'free', { canCreateAndDelete: true }),
            variable('-300', '@effect', { variableType: 1, canCreateAndDelete: true }),
            variable('-110', '@state', { variableType: 1 }),
            variable('user:2', 'other', { variableTarget: 1, canCreateAndDelete: true })
        );

        expect(wiredGiveVariables(catalog, 0, new Set(['furni:1'])).map((entry) => entry.variableName)).toEqual(['free', '@effect']);
    });

    it('starts at 0 when the variable has no value or the text is no number', () => {
        expect(giveVariableValue({ hasValue: true }, '0x10')).toBe(16);
        expect(giveVariableValue({ hasValue: true }, 'abc')).toBe(0);
        expect(giveVariableValue({ hasValue: false }, '5')).toBe(0);
    });

    it('selects the row that took the place of the removed one', () => {
        const rows = [{ id: 'a' }, { id: 'b' }];

        expect(rowAfterRemoval(rows, 0)).toBe('a');
        expect(rowAfterRemoval(rows, 2)).toBe('b');
        expect(rowAfterRemoval([], 0)).toBe('');
    });

    it('reads a place on the wall', () => {
        expect(parseWallOffset(' 4, -2 ')).toEqual({ x: 4, y: -2 });
        expect(parseWallOffset('4')).toBeNull();
    });
});
