/**
 * The official wired context menu (AIR build WIN63-202610131318): the context menu item add-on
 * (`wf_xtra_context_menu_item`, add-on 2004), the click context menu trigger (`wf_trg_click_context_menu`, trigger 35)
 * and the WIRED menu a unit or furni shows in place of its normal menu.
 *
 * The add-on's parameters are AIR's exactly: 50 ints, 12 variable ids and `buttonId \t buttonText`.
 *
 * | ints    | content                                                                  |
 * |---------|--------------------------------------------------------------------------|
 * | 0       | menu type (0 furni, 1 user)                                              |
 * | 1-42    | visibility 0, enable 0, visibility 1, enable 1, visibility 2, enable 2   |
 * | 43, 44  | furni restrictions: floor, wall                                          |
 * | 45-47   | user restrictions: player, pet, bot                                      |
 * | 48, 49  | player scope, pet scope                                                  |
 *
 * A predicate is 7 ints (active, mode, target, comparator, reference kind, constant, reference target) and 2 variable
 * ids (variable, reference); its merged sources are the same slots as its variable ids (even = the variable's holder,
 * odd = the reference's holder).
 */

export const WIRED_CONTEXT_MENU_TYPE_FURNI = 0;
export const WIRED_CONTEXT_MENU_TYPE_USER = 1;

export const WIRED_CONTEXT_MENU_INT_COUNT = 50;
export const WIRED_CONTEXT_MENU_VARIABLE_COUNT = 12;
export const WIRED_CONTEXT_MENU_MAX_PREDICATES = 3;
export const WIRED_CONTEXT_MENU_BUTTON_ID_MAX = 32;
export const WIRED_CONTEXT_MENU_TEXT_MAX = 100;

/** AIR's "no variable" id (WiredVariable none). */
const VARIABLE_ID_NONE = 'n';

/** Predicate modes: the variable exists, does not exist, exists and its value compares. */
export const WIRED_PREDICATE_MODE_EXISTS = 0;
export const WIRED_PREDICATE_MODE_ABSENT = 1;
export const WIRED_PREDICATE_MODE_MATCHES = 2;

/** Official comparisons (0 <, 1 =, 2 >, 3 <=, 4 !=, 5 >=) in AIR's dropdown order. */
export const WIRED_PREDICATE_COMPARATORS: ReadonlyArray<{ value: number; label: string }> = [
    { value: 0, label: '<' },
    { value: 3, label: '<=' },
    { value: 1, label: '=' },
    { value: 4, label: '!=' },
    { value: 5, label: '>=' },
    { value: 2, label: '>' }
];

/** Reference kinds of a compare: a constant or another variable. */
export const WIRED_PREDICATE_REFERENCE_CONSTANT = 0;
export const WIRED_PREDICATE_REFERENCE_VARIABLE = 1;

/** Official variable targets. */
export const WIRED_PREDICATE_TARGET_GLOBAL = -10;
export const WIRED_PREDICATE_TARGET_FURNI = 0;
export const WIRED_PREDICATE_TARGET_USER = 1;

/** The user sources a predicate may read: the viewer (the triggering user) and, in a user menu, the clicked unit. */
export const WIRED_CONTEXT_MENU_SOURCE_VIEWER = 0;
export const WIRED_CONTEXT_MENU_SOURCE_CLICKED_UNIT = 11;

/** Player scope, in AIR's dropdown order (0 everyone, 1 same team, 4 other teams, 2 everyone but me, 3 only me). */
export const WIRED_CONTEXT_MENU_PLAYER_SCOPES: ReadonlyArray<{ value: number; key: string; fallback: string }> = [
    { value: 0, key: 'wiredfurni.context_menu.restrictions.user.everyone', fallback: 'Everyone' },
    { value: 1, key: 'wiredfurni.context_menu.restrictions.user.team', fallback: 'Players in the same team' },
    { value: 4, key: 'wiredfurni.context_menu.restrictions.user.other_teams', fallback: 'Users in other teams' },
    { value: 2, key: 'wiredfurni.context_menu.restrictions.user.others', fallback: 'Everyone except me' },
    { value: 3, key: 'wiredfurni.context_menu.restrictions.user.me', fallback: 'Only me' }
];

export const WIRED_CONTEXT_MENU_PET_SCOPES: ReadonlyArray<{ value: number; key: string; fallback: string }> = [
    { value: 0, key: 'wiredfurni.context_menu.restrictions.pet.all', fallback: 'All pets' },
    { value: 1, key: 'wiredfurni.context_menu.restrictions.pet.mine', fallback: 'My pets' },
    { value: 2, key: 'wiredfurni.context_menu.restrictions.pet.others', fallback: 'Pets that are not mine' }
];

export type WiredContextMenuBlock = 'visibility' | 'enabled';

export interface IWiredContextMenuPredicate {
    active: boolean;
    mode: number;
    /** Official target of the variable (-10 global, 0 furni, 1 user). */
    target: number;
    comparator: number;
    referenceKind: number;
    constant: number;
    referenceTarget: number;
    /** The variable id as the definition carries it ('' for none). */
    variableId: string;
    referenceVariableId: string;
    /** User source of the variable's holder (0 viewer, 11 clicked unit). */
    userSource: number;
    referenceUserSource: number;
}

export interface IWiredContextMenuItemConfig {
    menuType: number;
    buttonId: string;
    buttonText: string;
    visibility: IWiredContextMenuPredicate[];
    enabled: IWiredContextMenuPredicate[];
    floor: boolean;
    wall: boolean;
    players: boolean;
    pets: boolean;
    bots: boolean;
    playerScope: number;
    petScope: number;
}

/** The targets a predicate may read in a menu: user menu global / user, furni menu global / furni / user. */
export const wiredContextMenuTargets = (menuType: number): number[] =>
    menuType === WIRED_CONTEXT_MENU_TYPE_USER
        ? [WIRED_PREDICATE_TARGET_GLOBAL, WIRED_PREDICATE_TARGET_USER]
        : [WIRED_PREDICATE_TARGET_GLOBAL, WIRED_PREDICATE_TARGET_FURNI, WIRED_PREDICATE_TARGET_USER];

/** The user sources a predicate may read: the viewer, and in a user menu the clicked unit too. */
export const wiredContextMenuUserSources = (menuType: number): number[] =>
    menuType === WIRED_CONTEXT_MENU_TYPE_USER ? [WIRED_CONTEXT_MENU_SOURCE_VIEWER, WIRED_CONTEXT_MENU_SOURCE_CLICKED_UNIT] : [WIRED_CONTEXT_MENU_SOURCE_VIEWER];

const blockIndex = (block: WiredContextMenuBlock) => (block === 'visibility' ? 0 : 1);

/** The first int of a predicate: `1 + (block + 2 * index) * 7`. */
export const wiredContextMenuPredicateOffset = (block: WiredContextMenuBlock, index: number): number => 1 + (blockIndex(block) + 2 * index) * 7;

/** The variable id (and merged source) slot of a predicate's variable; the reference is the next one. */
export const wiredContextMenuPredicateSlot = (block: WiredContextMenuBlock, index: number): number => 2 * blockIndex(block) + 4 * index;

/** AIR PredicatePreset.reset: inactive, "exists", "=", the user target when the menu offers it, a constant 0. */
export const createWiredContextMenuPredicate = (menuType: number = WIRED_CONTEXT_MENU_TYPE_USER): IWiredContextMenuPredicate => {
    const targets = wiredContextMenuTargets(menuType);

    return {
        active: false,
        mode: WIRED_PREDICATE_MODE_EXISTS,
        target: targets.includes(WIRED_PREDICATE_TARGET_USER) ? WIRED_PREDICATE_TARGET_USER : targets[0],
        comparator: 1,
        referenceKind: WIRED_PREDICATE_REFERENCE_CONSTANT,
        constant: 0,
        referenceTarget: WIRED_PREDICATE_TARGET_GLOBAL,
        variableId: '',
        referenceVariableId: '',
        userSource: WIRED_CONTEXT_MENU_SOURCE_VIEWER,
        referenceUserSource: WIRED_CONTEXT_MENU_SOURCE_VIEWER
    };
};

/** A new box: a user menu with every kind of unit and furni allowed, no conditions. */
export const createWiredContextMenuItemConfig = (): IWiredContextMenuItemConfig => ({
    menuType: WIRED_CONTEXT_MENU_TYPE_USER,
    buttonId: '',
    buttonText: '',
    visibility: Array.from({ length: WIRED_CONTEXT_MENU_MAX_PREDICATES }, () => createWiredContextMenuPredicate()),
    enabled: Array.from({ length: WIRED_CONTEXT_MENU_MAX_PREDICATES }, () => createWiredContextMenuPredicate()),
    floor: true,
    wall: true,
    players: true,
    pets: true,
    bots: true,
    playerScope: 0,
    petScope: 0
});

const toInt = (value: unknown, fallback = 0): number => (typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback);

const readVariableId = (ids: readonly string[] | null | undefined, slot: number): string => {
    const id = (ids?.[slot] ?? '').trim();

    return id === VARIABLE_ID_NONE ? '' : id;
};

const readUserSource = (sources: readonly number[] | null | undefined, slot: number, menuType: number): number => {
    const source = toInt(sources?.[slot], WIRED_CONTEXT_MENU_SOURCE_VIEWER);

    return wiredContextMenuUserSources(menuType).includes(source) ? source : WIRED_CONTEXT_MENU_SOURCE_VIEWER;
};

/** The stored button id and text (`buttonId \t buttonText`); the text keeps anything after a second tab. */
export const splitWiredContextMenuString = (stringParam: string | null | undefined): { buttonId: string; buttonText: string } => {
    const text = stringParam ?? '';
    const tab = text.indexOf('\t');

    if (tab < 0) return { buttonId: text, buttonText: '' };

    return { buttonId: text.slice(0, tab), buttonText: text.slice(tab + 1) };
};

/**
 * Reads an add-on's definition. A box that never saved (fewer than 50 ints) opens with the new-box defaults; the
 * strings and variable ids are read either way.
 */
export const readWiredContextMenuItem = (
    intParams: readonly number[] | null | undefined,
    variableIds: readonly string[] | null | undefined,
    stringParam: string | null | undefined,
    userSources?: readonly number[] | null
): IWiredContextMenuItemConfig => {
    const config = createWiredContextMenuItemConfig();
    const { buttonId, buttonText } = splitWiredContextMenuString(stringParam);

    config.buttonId = buttonId;
    config.buttonText = buttonText;

    if (!intParams || intParams.length < WIRED_CONTEXT_MENU_INT_COUNT) return config;

    const ints = intParams;
    const menuType = toInt(ints[0]) === WIRED_CONTEXT_MENU_TYPE_FURNI ? WIRED_CONTEXT_MENU_TYPE_FURNI : WIRED_CONTEXT_MENU_TYPE_USER;
    const targets = wiredContextMenuTargets(menuType);

    const readPredicate = (block: WiredContextMenuBlock, index: number): IWiredContextMenuPredicate => {
        const offset = wiredContextMenuPredicateOffset(block, index);
        const slot = wiredContextMenuPredicateSlot(block, index);
        const target = toInt(ints[offset + 2], WIRED_PREDICATE_TARGET_USER);
        const referenceTarget = toInt(ints[offset + 6], WIRED_PREDICATE_TARGET_GLOBAL);
        const mode = toInt(ints[offset + 1]);
        const comparator = toInt(ints[offset + 3], 1);

        return {
            active: toInt(ints[offset]) !== 0,
            mode: mode >= WIRED_PREDICATE_MODE_EXISTS && mode <= WIRED_PREDICATE_MODE_MATCHES ? mode : WIRED_PREDICATE_MODE_EXISTS,
            target: targets.includes(target) ? target : targets[0],
            comparator: comparator >= 0 && comparator <= 5 ? comparator : 1,
            referenceKind:
                toInt(ints[offset + 4]) === WIRED_PREDICATE_REFERENCE_VARIABLE ? WIRED_PREDICATE_REFERENCE_VARIABLE : WIRED_PREDICATE_REFERENCE_CONSTANT,
            constant: toInt(ints[offset + 5]),
            referenceTarget: targets.includes(referenceTarget) ? referenceTarget : targets[0],
            variableId: readVariableId(variableIds, slot),
            referenceVariableId: readVariableId(variableIds, slot + 1),
            userSource: readUserSource(userSources, slot, menuType),
            referenceUserSource: readUserSource(userSources, slot + 1, menuType)
        };
    };

    config.menuType = menuType;

    for (let index = 0; index < WIRED_CONTEXT_MENU_MAX_PREDICATES; index++) {
        config.visibility[index] = readPredicate('visibility', index);
        config.enabled[index] = readPredicate('enabled', index);
    }

    config.floor = toInt(ints[43]) !== 0;
    config.wall = toInt(ints[44]) !== 0;
    config.players = toInt(ints[45]) !== 0;
    config.pets = toInt(ints[46]) !== 0;
    config.bots = toInt(ints[47]) !== 0;
    config.playerScope = WIRED_CONTEXT_MENU_PLAYER_SCOPES.some((scope) => scope.value === toInt(ints[48])) ? toInt(ints[48]) : 0;
    config.petScope = WIRED_CONTEXT_MENU_PET_SCOPES.some((scope) => scope.value === toInt(ints[49])) ? toInt(ints[49]) : 0;

    return config;
};

export interface IWiredContextMenuItemSave {
    intParams: number[];
    variableIds: string[];
    stringParam: string;
    /** One user source per merged source (12); a furni menu reads the viewer only. */
    userSources: number[];
    /** One furni source per merged source (12): always the clicked furni / trigger furni. */
    furniSources: number[];
}

const predicateInts = (predicate: IWiredContextMenuPredicate): number[] => [
    predicate.active ? 1 : 0,
    predicate.mode,
    predicate.target,
    predicate.comparator,
    predicate.referenceKind,
    predicate.constant | 0,
    predicate.referenceTarget
];

/** AIR readIntParamsFromForm / readVariableIdsFromForm / readStringParamFromForm, with the merged sources. */
export const writeWiredContextMenuItem = (config: IWiredContextMenuItemConfig): IWiredContextMenuItemSave => {
    const menuType = config.menuType === WIRED_CONTEXT_MENU_TYPE_FURNI ? WIRED_CONTEXT_MENU_TYPE_FURNI : WIRED_CONTEXT_MENU_TYPE_USER;
    const intParams: number[] = [menuType];
    const variableIds: string[] = [];
    const userSources: number[] = [];
    const allowedSources = wiredContextMenuUserSources(menuType);
    const source = (value: number) => (allowedSources.includes(value) ? value : WIRED_CONTEXT_MENU_SOURCE_VIEWER);

    for (let index = 0; index < WIRED_CONTEXT_MENU_MAX_PREDICATES; index++) {
        for (const predicate of [config.visibility[index], config.enabled[index]]) {
            const value = predicate ?? createWiredContextMenuPredicate(menuType);

            intParams.push(...predicateInts(value));
            variableIds.push(value.variableId || VARIABLE_ID_NONE, value.referenceVariableId || VARIABLE_ID_NONE);
            userSources.push(source(value.userSource), source(value.referenceUserSource));
        }
    }

    intParams.push(
        config.floor ? 1 : 0,
        config.wall ? 1 : 0,
        config.players ? 1 : 0,
        config.pets ? 1 : 0,
        config.bots ? 1 : 0,
        config.playerScope,
        config.petScope
    );

    return {
        intParams,
        variableIds,
        stringParam: `${config.buttonId}\t${config.buttonText}`,
        userSources,
        furniSources: Array.from({ length: WIRED_CONTEXT_MENU_VARIABLE_COUNT }, () => 0)
    };
};

/** AIR onButtonIdChanged with the input's own rules: allowed characters `a-zA-Z_0-9 `, spaces to `_`, lower case, 32 at most. */
export const normalizeWiredContextMenuButtonId = (text: string): string =>
    (text ?? '')
        .replace(/[^a-zA-Z0-9_ ]/g, '')
        .split(' ')
        .join('_')
        .toLowerCase()
        .slice(0, WIRED_CONTEXT_MENU_BUTTON_ID_MAX);

/** What the editor knows of a variable to check a predicate: whether it is offered and has a value. */
export interface IWiredContextMenuVariableInfo {
    /** Offered for this target (not filtered out, e.g. needing an execution context). */
    available: boolean;
    hasValue: boolean;
}

export type WiredContextMenuVariableLookup = (target: number, variableId: string) => IWiredContextMenuVariableInfo | null;

export const WIRED_CONTEXT_MENU_ERRORS = {
    invalid_id: { key: 'wiredfurni.error.context_menu.invalid_id', fallback: 'Enter a button ID of 1 to 32 characters with letters, digits or underscores.' },
    invalid_text: { key: 'wiredfurni.error.context_menu.invalid_text', fallback: 'Enter a button text of 1 to 100 characters on one line.' },
    invalid_predicate: {
        key: 'wiredfurni.error.context_menu.invalid_predicate',
        fallback: 'Select an available variable and a valid comparison. Value comparisons need variables with a numeric value.'
    }
} as const;

export type WiredContextMenuError = keyof typeof WIRED_CONTEXT_MENU_ERRORS;

/** PredicatePreset.validationError: an active predicate needs an offered variable, and a compare one with a value. */
export const validateWiredContextMenuPredicate = (predicate: IWiredContextMenuPredicate, lookup: WiredContextMenuVariableLookup): boolean => {
    if (!predicate.active) return true;

    const variable = predicate.variableId ? lookup(predicate.target, predicate.variableId) : null;

    if (!variable || !variable.available) return false;
    if (predicate.mode !== WIRED_PREDICATE_MODE_MATCHES) return true;
    if (!variable.hasValue) return false;

    if (predicate.referenceKind === WIRED_PREDICATE_REFERENCE_CONSTANT)
        return Number.isInteger(predicate.constant) && predicate.constant >= -2147483648 && predicate.constant <= 2147483647;

    const reference = predicate.referenceVariableId ? lookup(predicate.referenceTarget, predicate.referenceVariableId) : null;

    return !!reference && reference.available && reference.hasValue;
};

/** AIR's validate: the button id, then the text, then each block's predicates. Null when the box may be saved. */
export const validateWiredContextMenuItem = (config: IWiredContextMenuItemConfig, lookup: WiredContextMenuVariableLookup): WiredContextMenuError | null => {
    const id = config.buttonId ?? '';
    const text = config.buttonText ?? '';

    if (id.length > 0 && !/^\w{1,32}$/.test(id)) return 'invalid_id';
    if ((id.length > 0 && text.trim().length === 0) || text.length > WIRED_CONTEXT_MENU_TEXT_MAX || /[\t\r\n]/.test(text)) return 'invalid_text';

    for (const predicate of [...config.visibility, ...config.enabled]) {
        if (!validateWiredContextMenuPredicate(predicate, lookup)) return 'invalid_predicate';
    }

    return null;
};

/** The active predicates of a block, with their slot index (a block shows the active ones; adding takes the first free). */
export const activeWiredContextMenuPredicates = (predicates: readonly IWiredContextMenuPredicate[]): number[] =>
    predicates.map((predicate, index) => (predicate.active ? index : -1)).filter((index) => index >= 0);

/** Moves every predicate onto a new menu type: targets and user sources the menu does not offer fall back. */
export const retargetWiredContextMenuItem = (config: IWiredContextMenuItemConfig, menuType: number): IWiredContextMenuItemConfig => {
    const targets = wiredContextMenuTargets(menuType);
    const sources = wiredContextMenuUserSources(menuType);
    const move = (predicate: IWiredContextMenuPredicate): IWiredContextMenuPredicate => {
        const target = targets.includes(predicate.target) ? predicate.target : targets[0];
        const referenceTarget = targets.includes(predicate.referenceTarget) ? predicate.referenceTarget : targets[0];

        return {
            ...predicate,
            target,
            referenceTarget,
            variableId: target === predicate.target ? predicate.variableId : '',
            referenceVariableId: referenceTarget === predicate.referenceTarget ? predicate.referenceVariableId : '',
            userSource: sources.includes(predicate.userSource) ? predicate.userSource : WIRED_CONTEXT_MENU_SOURCE_VIEWER,
            referenceUserSource: sources.includes(predicate.referenceUserSource) ? predicate.referenceUserSource : WIRED_CONTEXT_MENU_SOURCE_VIEWER
        };
    };

    return { ...config, menuType, visibility: config.visibility.map(move), enabled: config.enabled.map(move) };
};

// ---------------------------------------------------------------------------
// The click context menu trigger (35)
// ---------------------------------------------------------------------------

export interface IWiredContextMenuOptionLike {
    id: number;
    buttonId: string;
    userMenu: boolean;
}

/** The trigger's dropdown: the room's buttons of the chosen menu type (context 11), in the server's order. */
export const wiredContextMenuTriggerOptions = (
    options: readonly IWiredContextMenuOptionLike[] | null | undefined,
    menuType: number
): IWiredContextMenuOptionLike[] => (options ?? []).filter((option) => option.userMenu === (menuType === WIRED_CONTEXT_MENU_TYPE_USER));

/** The trigger's menu type from its ints: a user menu unless the box says furni. */
export const readWiredContextMenuTriggerType = (intParams: readonly number[] | null | undefined): number =>
    toInt(intParams?.[0], WIRED_CONTEXT_MENU_TYPE_USER) === WIRED_CONTEXT_MENU_TYPE_FURNI ? WIRED_CONTEXT_MENU_TYPE_FURNI : WIRED_CONTEXT_MENU_TYPE_USER;

// ---------------------------------------------------------------------------
// The WIRED menu (AIR WiredContextMenuContents)
// ---------------------------------------------------------------------------

/** The "Back to the normal menu" row's id; item ids from the server are the add-ons' item ids, always above 0. */
export const WIRED_CONTEXT_MENU_BACK_ID = 0;

export interface IWiredContextMenuItemLike {
    id: number;
    text: string;
    enabled: boolean;
}

export interface IWiredContextMenuRow {
    id: number;
    text: string;
    enabled: boolean;
    /** The last row that shows the normal menu. */
    back: boolean;
}

/**
 * The rows of a WIRED menu: the server's items, then for a unit whose normal menu may open and has actions the
 * "Back to the normal menu" row (AIR applyWiredMenuResponse).
 */
export const buildWiredContextMenuRows = (items: readonly IWiredContextMenuItemLike[], showBack: boolean, backText: string): IWiredContextMenuRow[] => {
    const rows: IWiredContextMenuRow[] = (items ?? []).map((item) => ({ id: item.id, text: item.text, enabled: !!item.enabled, back: false }));

    if (showBack && rows.length) rows.push({ id: WIRED_CONTEXT_MENU_BACK_ID, text: backText, enabled: true, back: true });

    return rows;
};

/** The furni id the menu packets use: positive for a floor item, negative for a wall item. */
export const wiredContextMenuFurniId = (objectId: number, isWall: boolean): number => (isWall ? -Math.abs(objectId) : Math.abs(objectId));
