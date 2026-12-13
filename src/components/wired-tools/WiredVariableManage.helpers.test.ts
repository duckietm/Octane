// @vitest-environment jsdom
import { GetLocalizationManager, GetRoomEngine, RoomObjectCategory } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    availableHolderDefinitions,
    buildManagedHolderVariableEntries,
    managedHolderFurniCategory,
    managedHolderInfoLines,
    managedHolderPanelTitle,
    variableManageCategoryHeader
} from './WiredVariableManage.helpers';

beforeEach(() => {
    vi.mocked(GetLocalizationManager).mockReturnValue({ getValueWithParameters: (key: string) => key } as never);
});

const definition = (itemId: number, name: string, extra: object = {}) => ({ itemId, name, hasValue: true, availability: 0, ...extra });
const holder = (entityId: number, categoryLabel = 'User') => ({
    entityId,
    entityName: 'Ada',
    categoryLabel,
    manageLabel: '',
    createdAt: 0,
    updatedAt: 0,
    value: null
});

const input = {
    variablesType: 'user' as const,
    holder: holder(7),
    userVariableAssignments: {
        7: [
            { variableItemId: 2, value: 5, createdAt: 10, updatedAt: 20 },
            { variableItemId: 99, value: 1 }
        ]
    },
    userVariableDefinitionsById: new Map([
        [1, definition(1, 'zeta')],
        [2, definition(2, 'alpha', { isReadOnly: true, availability: 10 })]
    ]),
    furniVariableAssignments: { 3: [{ variableItemId: 4, value: 8 }] },
    furniVariableDefinitionsById: new Map([[4, definition(4, 'lit')]]),
    roomVariableDefinitions: [definition(6, 'round'), definition(5, 'phase')],
    roomVariableAssignmentMap: new Map([[6, { value: 3, updatedAt: 40 }]])
};

describe('the Manage panel of the Variables tab', () => {
    it('lists the variables a user in the room has, by name, leaving out what it has no definition for', () => {
        expect(buildManagedHolderVariableEntries(input)).toEqual([
            { variableItemId: 2, name: 'alpha', hasValue: true, isReadOnly: true, value: 5, availability: 'Permanent', createdAt: 10, updatedAt: 20 }
        ]);
    });

    it("reads a user who is away from the server's permanent variables, in seconds", () => {
        const entries = buildManagedHolderVariableEntries({
            ...input,
            absentVariables: [{ variableId: 'user:1', value: 4, creationTime: 5_000, lastUpdateTime: 9_999 }] as never
        });

        expect(entries).toEqual([expect.objectContaining({ variableItemId: 1, name: 'zeta', value: 4, createdAt: 5, updatedAt: 9 })]);
        expect(buildManagedHolderVariableEntries({ ...input, absentVariables: null })).toEqual([]);
    });

    it("lists a furni's variables, every room variable (0 when unset) and nothing for a context", () => {
        expect(buildManagedHolderVariableEntries({ ...input, variablesType: 'furni', holder: holder(3, 'Floor furni') }).map((entry) => entry.name)).toEqual([
            'lit'
        ]);
        expect(buildManagedHolderVariableEntries({ ...input, variablesType: 'global' }).map((entry) => [entry.name, entry.value, entry.updatedAt])).toEqual([
            ['phase', 0, 0],
            ['round', 3, 40]
        ]);
        expect(buildManagedHolderVariableEntries({ ...input, variablesType: 'context' })).toEqual([]);
        expect(buildManagedHolderVariableEntries({ ...input, holder: null })).toEqual([]);
    });

    it('offers only unassigned, writable variables, and to a user who is away only the kept ones', () => {
        const definitions = [
            definition(1, 'zeta'),
            definition(2, 'alpha'),
            definition(3, 'read only', { isReadOnly: true }),
            definition(4, 'kept', { availability: 11 })
        ];
        const entries = [{ variableItemId: 2 }] as never;

        expect(availableHolderDefinitions('user', holder(7), entries, definitions, false).map((entry) => entry.name)).toEqual(['kept', 'zeta']);
        expect(availableHolderDefinitions('user', holder(7), entries, definitions, true).map((entry) => entry.name)).toEqual(['kept']);
        expect(availableHolderDefinitions('global', holder(7), entries, definitions, false)).toEqual([]);
    });

    it('names the panel and the holder kind, and finds a wall furni', () => {
        expect(managedHolderPanelTitle('furni')).toBe('Manage Furni Variables');
        expect(variableManageCategoryHeader('global')).toBe('Scope');
        expect(managedHolderFurniCategory(holder(3, 'Wall furni'))).toBe(RoomObjectCategory.WALL);
        expect(managedHolderFurniCategory(holder(3, 'Floor furni'))).toBe(RoomObjectCategory.FLOOR);
    });

    it('describes a furni holder with its owner, and the room by its id', () => {
        vi.mocked(GetRoomEngine).mockReturnValue({ getRoomObject: () => ({ model: { getValue: () => 'Bob' } }) } as never);
        const roomSession = { roomId: 12 } as never;

        expect(managedHolderInfoLines('furni', holder(3, 'Floor furni'), roomSession)).toEqual([
            'Furni type: Floor furni',
            'Name: Ada',
            'Owner: Bob',
            'Furni id: 3'
        ]);
        expect(managedHolderInfoLines('global', holder(0, 'Room'), roomSession)).toEqual(['Scope: Room', 'Name: Room #12', 'Room id: 12']);
        expect(managedHolderInfoLines('global', holder(0), null)).toEqual([]);
    });
});
