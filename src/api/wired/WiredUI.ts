import type { IHierarchicalDropdownOption } from '../../common/HierarchicalDropdown';
import { localizeWithFallback } from '../utils/localizeWithFallback';

/**
 * Wired UI (the official wf_ui_* window furni, AIR roomevents/wired_ui): the plain window data the client keeps, the
 * editor limits, the input names and the helpers the configuration editor, the player windows and the trigger editor
 * share. Everything here is pure so it can be tested without the renderer.
 */

/** AIR `WiredUIData` type statics. Type 4 does not exist in AIR and is dropped like any other unknown type. */
export const WIRED_UI_TYPE = {
    NOTIFICATION: 0,
    WARNING: 1,
    CONFIRMATION: 2,
    KEYBOARD: 3,
    CUTSCENE: 5
} as const;

export interface IWiredUIOption {
    id: string;
    text: string;
}

/** A UI furni's window, as the configuration and show packets carry it (renderer `WiredUIData`, copied to plain data). */
export interface IWiredUIWindowData {
    furniId: number;
    type: number;
    windowGroup: string;
    title: string;
    body: string;
    primaryLabel: string;
    secondaryLabel: string;
    hasSecondary: boolean;
    keys: number[];
    bindWasd: boolean;
    repeatTrigger: boolean;
    identifier: string;
    options: IWiredUIOption[];
}

/** The editor limits (AIR TextInputParam / TextAreaParam maxima, CutsceneWiredUIEditorPreset.MAX_OPTIONS, WiredUIInputListPreset.MAX_INPUTS). */
export const WIRED_UI_LIMITS = {
    TITLE: 80,
    BODY: 2000,
    BUTTON: 40,
    WINDOW_GROUP: 64,
    IDENTIFIER: 40,
    OPTION_ID: 40,
    OPTION_TEXT: 120,
    MAX_OPTIONS: 20,
    MAX_INPUTS: 10
} as const;

export const WIRED_UI_DEFAULT_KEYS: readonly number[] = [37, 38, 39, 40, 32];

/** AIR `WiredUIController.isSupported`: types 0..3 and 5. */
export const isSupportedWiredUIType = (type: number): boolean =>
    (type >= WIRED_UI_TYPE.NOTIFICATION && type <= WIRED_UI_TYPE.KEYBOARD) || type === WIRED_UI_TYPE.CUTSCENE;

/** Types 0..2: the dialog windows (WiredUIDialogView). */
export const isWiredUIDialogType = (type: number): boolean => type >= WIRED_UI_TYPE.NOTIFICATION && type <= WIRED_UI_TYPE.CONFIRMATION;

/** Copies whatever carries the WiredUIData fields (the renderer class, a draft) into plain data with every field set. */
export const toWiredUIWindowData = (source: Partial<IWiredUIWindowData> | null | undefined): IWiredUIWindowData => ({
    furniId: source?.furniId ?? 0,
    type: source?.type ?? WIRED_UI_TYPE.NOTIFICATION,
    windowGroup: source?.windowGroup ?? '',
    title: source?.title ?? '',
    body: source?.body ?? '',
    primaryLabel: source?.primaryLabel ?? '',
    secondaryLabel: source?.secondaryLabel ?? '',
    // AIR readFrom: a confirmation always has its second button.
    hasSecondary: source?.type === WIRED_UI_TYPE.CONFIRMATION ? true : !!source?.hasSecondary,
    keys: [...(source?.keys ?? WIRED_UI_DEFAULT_KEYS)],
    bindWasd: source?.bindWasd ?? true,
    repeatTrigger: source?.repeatTrigger ?? true,
    identifier: source?.identifier ?? '',
    options: (source?.options ?? []).map((option) => ({ id: option?.id ?? '', text: option?.text ?? '' }))
});

/** AIR onWindowIdChanged / the cutscene id fields: only `[a-zA-Z_0-9 ]` can be typed, spaces become `_`, lowercased, cut at `max`. */
export const normalizeWiredUIIdentifier = (text: string, max: number): string =>
    (text ?? '')
        .replace(/[^a-zA-Z_0-9 ]/g, '')
        .replace(/ /g, '_')
        .toLowerCase()
        .slice(0, max);

/** The prefix of a window's full input identifiers (AIR `WiredUIData.inputPrefix`). */
export const wiredUIInputPrefix = (data: Pick<IWiredUIWindowData, 'type' | 'identifier'>): string => {
    switch (data.type) {
        case WIRED_UI_TYPE.NOTIFICATION:
            return 'notification';
        case WIRED_UI_TYPE.WARNING:
            return 'warning';
        case WIRED_UI_TYPE.CONFIRMATION:
            return 'confirmation';
        case WIRED_UI_TYPE.KEYBOARD:
            return 'keyboard';
        case WIRED_UI_TYPE.CUTSCENE:
            return `cutscene.${data.identifier}`;
    }

    return '';
};

/** The full identifier a wf_trg_ui_input listens for: `<prefix>.<inputName>`. */
export const wiredUIFullInputName = (data: Pick<IWiredUIWindowData, 'type' | 'identifier'>, inputName: string): string =>
    `${wiredUIInputPrefix(data)}.${inputName}`;

/** AIR optionInputName: the option's id, or its 1-based position in the whole list when the id is empty. */
export const wiredUIOptionInputName = (options: readonly IWiredUIOption[], index: number): string => {
    const id = options[index]?.id ?? '';

    return id.length ? id : String(index + 1);
};

/**
 * AIR sendInput: types 0..2 and 5 hide the window themselves when the server does not listen to the input (nobody
 * waits for it); a listened input waits for the server. The keyboard never waits and never hides.
 */
export const wiredUIInputFinishesLocally = (data: Pick<IWiredUIWindowData, 'type' | 'identifier'>, inputName: string, listened: readonly string[]): boolean =>
    data.type === WIRED_UI_TYPE.KEYBOARD || !listened.includes(wiredUIFullInputName(data, inputName));

/** AIR: a locally finished input hides the window for `close`, every dialog input and every cutscene option. */
export const wiredUIInputHidesLocally = (type: number, inputName: string): boolean =>
    inputName === 'close' || isWiredUIDialogType(type) || type === WIRED_UI_TYPE.CUTSCENE;

const WINDOW_GROUP_PATTERN = /^[a-z0-9_]*$/;
const IDENTIFIER_PATTERN = /^[a-z0-9_]{1,40}$/;
const OPTION_ID_PATTERN = /^[a-z0-9_]{0,40}$/;

/**
 * The checks the server makes on a save (wired.ui.error.<code>), done before sending so the editor can say what is
 * wrong without a round trip: 0 when the draft may be sent, else the code whose text explains it. `supportedKeys` are
 * the key codes the keyboard window can show (its key table without T).
 */
export const validateWiredUIConfiguration = (data: IWiredUIWindowData, supportedKeys: ReadonlySet<number>): number => {
    if (data.title.length > WIRED_UI_LIMITS.TITLE) return 2;

    if (data.type !== WIRED_UI_TYPE.CUTSCENE) {
        if (data.windowGroup.length > WIRED_UI_LIMITS.WINDOW_GROUP) return 5;
        if (!WINDOW_GROUP_PATTERN.test(data.windowGroup)) return 10;
    }

    if (isWiredUIDialogType(data.type)) {
        if (data.body.length > WIRED_UI_LIMITS.BODY) return 3;
        if (data.primaryLabel.length > WIRED_UI_LIMITS.BUTTON) return 4;
        if (data.hasSecondary && data.secondaryLabel.length > WIRED_UI_LIMITS.BUTTON) return 4;
    }

    if (data.type === WIRED_UI_TYPE.KEYBOARD) {
        if (!data.keys.length) return 19;
        if (new Set(data.keys).size !== data.keys.length) return 19;
        if (data.keys.some((key) => !supportedKeys.has(key))) return 19;
    }

    if (data.type === WIRED_UI_TYPE.CUTSCENE) {
        if (!IDENTIFIER_PATTERN.test(data.identifier)) return 23;
        if (data.options.length < 1 || data.options.length > WIRED_UI_LIMITS.MAX_OPTIONS) return 25;
        if (data.options.some((option) => !OPTION_ID_PATTERN.test(option.id))) return 26;

        const ids = data.options.map((_, index) => wiredUIOptionInputName(data.options, index));

        if (new Set(ids).size !== ids.length) return 27;
        if (data.options.some((option) => !option.text.trim().length || option.text.length > WIRED_UI_LIMITS.OPTION_TEXT || /[\r\n]/.test(option.text)))
            return 28;
    }

    return 0;
};

/** The English texts of the server's save errors (ExternalTexts wired.ui.error.<code>). */
const WIRED_UI_ERROR_FALLBACKS: Record<number, string> = {
    1: 'The window type does not belong to this furni',
    2: 'The title can have at most 80 characters',
    3: 'The message can have at most 2000 characters',
    4: 'Button texts can have at most 40 characters',
    5: 'The window group name can have at most 64 characters',
    6: 'You do not have permission to configure this window',
    7: 'The window furni is no longer in this room',
    8: 'Change the window text before saving',
    9: 'WIRED configuration is currently disabled',
    10: 'The window group name can only contain lowercase letters, digits and underscores',
    19: 'Select at least one supported key, without duplicates',
    23: 'Enter a window ID of 1 to 40 characters with lowercase letters, digits and underscores',
    24: 'Another options window in this room already uses this ID',
    25: 'Add 1 to 20 options',
    26: 'An option ID can have at most 40 lowercase letters, digits and underscores. Leave it empty to use the position of the option',
    27: 'Every option needs a unique ID, including automatically assigned ones',
    28: 'Enter a text of 1 to 120 characters on one line for every option'
};

export const wiredUIErrorText = (code: number): string =>
    localizeWithFallback(`wired.ui.error.${code}`, WIRED_UI_ERROR_FALLBACKS[code] ?? `Saving the window failed (error ${code})`);

const DEFAULT_TITLES: Record<number, string> = { 0: 'Notification', 1: 'Warning', 2: 'Confirmation', 3: 'Keyboard controls' };
const DEFAULT_PRIMARY: Record<number, string> = { 0: 'OK', 1: 'Continue', 2: 'Confirm' };
const DEFAULT_SECONDARY: Record<number, string> = { 0: 'Close', 1: 'Cancel', 2: 'Cancel' };

/** The title a window shows: its own, or the type's default (`wired.ui.default.title.<type>`, the cutscene's own default). */
export const wiredUIShownTitle = (data: Pick<IWiredUIWindowData, 'type' | 'title'>): string => {
    if (data.title.length) return data.title;

    if (data.type === WIRED_UI_TYPE.CUTSCENE) return localizeWithFallback('wired.ui.cutscene.default_title', 'Choose an option:');

    return localizeWithFallback(`wired.ui.default.title.${data.type}`, DEFAULT_TITLES[data.type] ?? '');
};

export const wiredUIDefaultPrimary = (type: number): string => localizeWithFallback(`wired.ui.default.primary.${type}`, DEFAULT_PRIMARY[type] ?? 'OK');

export const wiredUIDefaultSecondary = (type: number): string =>
    localizeWithFallback(`wired.ui.default.secondary.${type}`, DEFAULT_SECONDARY[type] ?? 'Cancel');

/** The text of a dialog button: its label, or the type's default. */
export const wiredUIButtonText = (type: number, label: string, secondary: boolean): string =>
    label.length ? label : secondary ? wiredUIDefaultSecondary(type) : wiredUIDefaultPrimary(type);

/** AIR SimpleWiredUIView: window colour, title colour, the primary button's colour and text colour, per dialog type. */
export interface IWiredUIDialogLook {
    color: string;
    titleColor: string;
    buttonColor: string;
    buttonTextColor: string;
    boldButton: boolean;
    icon: 'information' | 'warning' | 'confirmation';
}

export const WIRED_UI_DIALOG_LOOKS: Record<number, IWiredUIDialogLook> = {
    0: { color: '#72c681', titleColor: '#ffffff', buttonColor: '#ffffff', buttonTextColor: '#000000', boldButton: false, icon: 'information' },
    1: { color: '#ffcc48', titleColor: '#000000', buttonColor: '#ffcc48', buttonTextColor: '#000000', boldButton: true, icon: 'warning' },
    2: { color: '#4da7d1', titleColor: '#ffffff', buttonColor: '#4da7d1', buttonTextColor: '#ffffff', boldButton: true, icon: 'confirmation' }
};

/** AIR: anything but notification and warning falls into the blue `default` branch. */
export const wiredUIDialogLook = (type: number): IWiredUIDialogLook => WIRED_UI_DIALOG_LOOKS[type] ?? WIRED_UI_DIALOG_LOOKS[2];

/** The cutscene options window: all options on one page up to 5, else 4 per page. */
export const WIRED_UI_CUTSCENE_SINGLE_PAGE_MAX = 5;
export const WIRED_UI_CUTSCENE_PAGE_SIZE = 4;

export interface IWiredUICutscenePage {
    paged: boolean;
    page: number;
    pageCount: number;
    start: number;
    end: number;
    /** Blank tiles that pad a short last page, so the window keeps its height. */
    padding: number;
}

export const wiredUICutscenePage = (optionCount: number, page: number): IWiredUICutscenePage => {
    if (optionCount <= WIRED_UI_CUTSCENE_SINGLE_PAGE_MAX) return { paged: false, page: 0, pageCount: 1, start: 0, end: optionCount, padding: 0 };

    const pageCount = Math.ceil(optionCount / WIRED_UI_CUTSCENE_PAGE_SIZE);
    const current = Math.min(Math.max(0, Math.floor(page) || 0), pageCount - 1);
    const start = current * WIRED_UI_CUTSCENE_PAGE_SIZE;
    const end = Math.min(optionCount, start + WIRED_UI_CUTSCENE_PAGE_SIZE);

    return { paged: true, page: current, pageCount, start, end, padding: WIRED_UI_CUTSCENE_PAGE_SIZE - (end - start) };
};

/** The keyboard keys that sort after the ordinary ones in the input picker, in this order (AIR compareKeyboardInputs). */
const SPECIAL_KEYBOARD_INPUTS = ['key_left', 'key_right', 'key_up', 'key_down', 'key_space', 'key_enter'];

const compareKeyboardInputs = (left: string, right: string): number => {
    const leftSpecial = SPECIAL_KEYBOARD_INPUTS.indexOf(left);
    const rightSpecial = SPECIAL_KEYBOARD_INPUTS.indexOf(right);

    if (leftSpecial >= 0 && rightSpecial >= 0) return leftSpecial - rightSpecial;
    if (leftSpecial >= 0) return 1;
    if (rightSpecial >= 0) return -1;

    return left.localeCompare(right);
};

/**
 * The wf_trg_ui_input picker (AIR WiredUIInputRowPreset): every full identifier split on `.` into a tree whose leaf
 * value is the identifier; the children of the top-level `keyboard` node are sorted with the arrows, space and enter last.
 */
export const buildWiredUIInputOptions = (identifiers: readonly string[]): IHierarchicalDropdownOption[] => {
    const roots: IHierarchicalDropdownOption[] = [];

    for (const identifier of identifiers) {
        if (!identifier) continue;

        const parts = identifier.split('.');
        let level = roots;

        parts.forEach((part, index) => {
            const isLeaf = index === parts.length - 1;

            if (isLeaf) {
                if (!level.some((option) => option.value === identifier)) level.push({ label: part, value: identifier });

                return;
            }

            let branch = level.find((option) => option.value === undefined && option.label === part);

            if (!branch) {
                branch = { label: part, children: [] };
                level.push(branch);
            }

            level = branch.children;
        });
    }

    const keyboard = roots.find((option) => option.label === 'keyboard' && option.children);

    keyboard?.children.sort((left, right) => compareKeyboardInputs(left.label, right.label));

    return roots;
};

/** How the picker names a chosen identifier: its parts joined with " > " (`cutscene > question1 > yes`). */
export const wiredUIInputLabel = (identifier: string): string => identifier.split('.').join(' > ');

/** The stored trigger string: the picked identifiers joined with a tab. */
export const WIRED_UI_INPUT_DELIMITER = '\t';

export const parseWiredUIInputSelection = (stringParam: string | null | undefined): string[] => {
    const entries = (stringParam ?? '').split(WIRED_UI_INPUT_DELIMITER);

    return entries.slice(0, WIRED_UI_LIMITS.MAX_INPUTS);
};

export const joinWiredUIInputSelection = (entries: readonly string[]): string => entries.join(WIRED_UI_INPUT_DELIMITER);

/**
 * AIR WiredUIInputListPreset.validationError: an empty selection passes (the server refuses it with
 * wiredfurni.error.ui.inputs_invalid); otherwise every row needs a choice and no choice may repeat.
 */
export const isValidWiredUIInputSelection = (entries: readonly string[]): boolean => {
    if (!joinWiredUIInputSelection(entries).length) return true;
    if (entries.length > WIRED_UI_LIMITS.MAX_INPUTS) return false;
    if (entries.some((entry) => !entry.length)) return false;

    return new Set(entries).size === entries.length;
};
