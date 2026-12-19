import { describe, expect, it } from 'vitest';
import {
    buildWiredContextMenuRows,
    createWiredContextMenuItemConfig,
    type IWiredContextMenuItemConfig,
    normalizeWiredContextMenuButtonId,
    readWiredContextMenuItem,
    readWiredContextMenuTriggerType,
    retargetWiredContextMenuItem,
    validateWiredContextMenuItem,
    WIRED_CONTEXT_MENU_BACK_ID,
    WIRED_CONTEXT_MENU_INT_COUNT,
    WIRED_CONTEXT_MENU_TYPE_FURNI,
    WIRED_CONTEXT_MENU_TYPE_USER,
    WIRED_CONTEXT_MENU_VARIABLE_COUNT,
    type WiredContextMenuVariableLookup,
    wiredContextMenuFurniId,
    wiredContextMenuPredicateOffset,
    wiredContextMenuPredicateSlot,
    wiredContextMenuTriggerOptions,
    writeWiredContextMenuItem
} from './WiredContextMenu';

/** A saved user-menu box: visibility 0 = user var compare >= 5, enable 1 = global var exists; players (only me) and bots. */
const savedInts = () => {
    const ints = new Array(WIRED_CONTEXT_MENU_INT_COUNT).fill(0);

    ints[0] = 1;
    // visibility 0 at 1: active, mode compare, user target, >=, constant, 5, global reference target
    ints.splice(1, 7, 1, 2, 1, 5, 0, 5, -10);
    // enable 1 at 22: active, absent, global target
    ints.splice(22, 7, 1, 1, -10, 1, 0, 0, -10);
    // unused predicates keep AIR's reset target (user) and reference (global)
    for (const offset of [8, 15, 29, 36]) {
        ints[offset + 2] = 1;
        ints[offset + 3] = 1;
        ints[offset + 6] = -10;
    }
    ints.splice(43, 7, 0, 0, 1, 0, 1, 3, 2);

    return ints;
};

const savedVariables = () => {
    const ids = new Array(WIRED_CONTEXT_MENU_VARIABLE_COUNT).fill('n');

    ids[0] = 'user:12';
    ids[6] = 'room:40';

    return ids;
};

describe('wired context menu item params (AIR add-on 2004)', () => {
    it('places predicates as AIR: vis i at 1 + 14i, enable i at 8 + 14i; variables vis i at 4i, enable i at 4i + 2', () => {
        expect([0, 1, 2].map((index) => wiredContextMenuPredicateOffset('visibility', index))).toEqual([1, 15, 29]);
        expect([0, 1, 2].map((index) => wiredContextMenuPredicateOffset('enabled', index))).toEqual([8, 22, 36]);
        expect([0, 1, 2].map((index) => wiredContextMenuPredicateSlot('visibility', index))).toEqual([0, 4, 8]);
        expect([0, 1, 2].map((index) => wiredContextMenuPredicateSlot('enabled', index))).toEqual([2, 6, 10]);
    });

    it('reads a saved box', () => {
        const users = new Array(12).fill(0);

        users[0] = 11;

        const config = readWiredContextMenuItem(savedInts(), savedVariables(), 'open_door\tOpen the door', users);

        expect(config.menuType).toBe(WIRED_CONTEXT_MENU_TYPE_USER);
        expect(config.buttonId).toBe('open_door');
        expect(config.buttonText).toBe('Open the door');
        expect(config.visibility[0]).toMatchObject({
            active: true,
            mode: 2,
            target: 1,
            comparator: 5,
            referenceKind: 0,
            constant: 5,
            variableId: 'user:12',
            userSource: 11
        });
        expect(config.enabled[1]).toMatchObject({ active: true, mode: 1, target: -10, variableId: 'room:40', userSource: 0 });
        expect(config.visibility[1].active).toBe(false);
        expect(config).toMatchObject({ floor: false, wall: false, players: true, pets: false, bots: true, playerScope: 3, petScope: 2 });
    });

    it('writes back exactly what it read: 50 ints, 12 variable ids, id\\ttext, 12 merged sources', () => {
        const users = new Array(12).fill(0);

        users[0] = 11;

        const saved = writeWiredContextMenuItem(readWiredContextMenuItem(savedInts(), savedVariables(), 'open_door\tOpen the door', users));

        expect(saved.intParams).toEqual(savedInts());
        expect(saved.intParams).toHaveLength(50);
        expect(saved.variableIds).toEqual(savedVariables());
        expect(saved.stringParam).toBe('open_door\tOpen the door');
        expect(saved.userSources).toEqual(users);
        expect(saved.furniSources).toEqual(new Array(12).fill(0));
    });

    it('opens a never-saved box as a user menu with every kind allowed and no conditions', () => {
        const config = readWiredContextMenuItem([], [], '', []);

        expect(config).toMatchObject({ menuType: 1, buttonId: '', buttonText: '', floor: true, wall: true, players: true, pets: true, bots: true });
        expect([...config.visibility, ...config.enabled].every((predicate) => !predicate.active && predicate.target === 1 && predicate.comparator === 1)).toBe(
            true
        );
        expect(writeWiredContextMenuItem(config).intParams).toHaveLength(50);
    });

    it('keeps the viewer as the only source of a furni menu', () => {
        const config: IWiredContextMenuItemConfig = { ...createWiredContextMenuItemConfig(), menuType: WIRED_CONTEXT_MENU_TYPE_FURNI };

        config.visibility[0] = { ...config.visibility[0], active: true, userSource: 11, target: 0 };

        const saved = writeWiredContextMenuItem(config);

        expect(saved.intParams[0]).toBe(0);
        expect(saved.userSources.every((source) => source === 0)).toBe(true);
        expect(saved.intParams[3]).toBe(0);
    });

    it('moves predicates to targets the new menu type offers', () => {
        const config = createWiredContextMenuItemConfig();

        config.menuType = WIRED_CONTEXT_MENU_TYPE_FURNI;
        config.visibility[0] = { ...config.visibility[0], active: true, target: 0, variableId: 'furni:3', userSource: 0 };
        config.enabled[0] = { ...config.enabled[0], active: true, target: 1, variableId: 'user:4' };

        const moved = retargetWiredContextMenuItem(config, WIRED_CONTEXT_MENU_TYPE_USER);

        expect(moved.visibility[0]).toMatchObject({ target: -10, variableId: '' });
        expect(moved.enabled[0]).toMatchObject({ target: 1, variableId: 'user:4' });
    });

    it('normalizes the button id as AIR: lower case, spaces to underscores, [a-z0-9_], 32 at most', () => {
        expect(normalizeWiredContextMenuButtonId('Open The Door!')).toBe('open_the_door');
        expect(normalizeWiredContextMenuButtonId('é-x')).toBe('x');
        expect(normalizeWiredContextMenuButtonId('a'.repeat(40))).toHaveLength(32);
    });
});

describe('wired context menu item validation', () => {
    const variables: Record<string, { available: boolean; hasValue: boolean }> = {
        '1:user:12': { available: true, hasValue: true },
        '1:user:13': { available: true, hasValue: false },
        '-10:room:40': { available: true, hasValue: true },
        '1:user:99': { available: false, hasValue: true }
    };
    const lookup: WiredContextMenuVariableLookup = (target, id) => variables[`${target}:${id}`] ?? null;
    const base = () => ({ ...createWiredContextMenuItemConfig(), buttonId: 'open', buttonText: 'Open' });

    it('allows an empty button id (an inactive item), with empty text too', () => {
        expect(validateWiredContextMenuItem({ ...base(), buttonId: '', buttonText: '' }, lookup)).toBeNull();
    });

    it('refuses a button id outside \\w{1,32}', () => {
        expect(validateWiredContextMenuItem({ ...base(), buttonId: 'bad id' }, lookup)).toBe('invalid_id');
        expect(validateWiredContextMenuItem({ ...base(), buttonId: 'a'.repeat(33) }, lookup)).toBe('invalid_id');
    });

    it('refuses an empty, long or multi-line text', () => {
        expect(validateWiredContextMenuItem({ ...base(), buttonText: '   ' }, lookup)).toBe('invalid_text');
        expect(validateWiredContextMenuItem({ ...base(), buttonText: 'x'.repeat(101) }, lookup)).toBe('invalid_text');
        expect(validateWiredContextMenuItem({ ...base(), buttonText: 'a\tb' }, lookup)).toBe('invalid_text');
    });

    it('refuses an active predicate without an offered variable, or a compare on a variable without a value', () => {
        const missing = base();

        missing.visibility[0] = { ...missing.visibility[0], active: true };
        expect(validateWiredContextMenuItem(missing, lookup)).toBe('invalid_predicate');

        const filtered = base();

        filtered.enabled[2] = { ...filtered.enabled[2], active: true, variableId: 'user:99' };
        expect(validateWiredContextMenuItem(filtered, lookup)).toBe('invalid_predicate');

        const noValue = base();

        noValue.visibility[0] = { ...noValue.visibility[0], active: true, mode: 2, variableId: 'user:13' };
        expect(validateWiredContextMenuItem(noValue, lookup)).toBe('invalid_predicate');

        const reference = base();

        reference.visibility[0] = { ...reference.visibility[0], active: true, mode: 2, variableId: 'user:12', referenceKind: 1, referenceTarget: -10 };
        expect(validateWiredContextMenuItem(reference, lookup)).toBe('invalid_predicate');
        reference.visibility[0] = { ...reference.visibility[0], referenceVariableId: 'room:40' };
        expect(validateWiredContextMenuItem(reference, lookup)).toBeNull();
    });
});

describe('wired context menu trigger and menu rows', () => {
    const options = [
        { id: 3, buttonId: 'open', userMenu: true },
        { id: 4, buttonId: 'lamp', userMenu: false },
        { id: 5, buttonId: 'wave', userMenu: true }
    ];

    it('lists the buttons of one menu type', () => {
        expect(wiredContextMenuTriggerOptions(options, 1).map((option) => option.buttonId)).toEqual(['open', 'wave']);
        expect(wiredContextMenuTriggerOptions(options, 0).map((option) => option.buttonId)).toEqual(['lamp']);
        expect(wiredContextMenuTriggerOptions(null, 0)).toEqual([]);
    });

    it('reads the trigger menu type, user by default', () => {
        expect(readWiredContextMenuTriggerType([])).toBe(1);
        expect(readWiredContextMenuTriggerType([0])).toBe(0);
    });

    it('ends a menu with the way back only when asked and only after items', () => {
        const items = [
            { id: 9, text: 'Open', enabled: true },
            { id: 10, text: 'Locked', enabled: false }
        ];

        expect(buildWiredContextMenuRows(items, false, 'Back')).toEqual([
            { id: 9, text: 'Open', enabled: true, back: false },
            { id: 10, text: 'Locked', enabled: false, back: false }
        ]);
        expect(buildWiredContextMenuRows(items, true, 'Back').at(-1)).toEqual({ id: WIRED_CONTEXT_MENU_BACK_ID, text: 'Back', enabled: true, back: true });
        expect(buildWiredContextMenuRows([], true, 'Back')).toEqual([]);
    });

    it('signs furni ids as the packets do: + floor, - wall', () => {
        expect(wiredContextMenuFurniId(7, false)).toBe(7);
        expect(wiredContextMenuFurniId(7, true)).toBe(-7);
    });
});
