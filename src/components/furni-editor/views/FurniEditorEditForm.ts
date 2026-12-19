import { localizeWithFallback } from '../../../api';
import type { CatalogRef, FurniDetail } from '../../../hooks/furni-editor';

/** The furni editor's form: the editable fields of an item, their labels, tips and groups, validation and how values and prices are shown. */

export const FIELD_TIPS: Record<string, string> = {
    stackHeight: 'Visual height when items are stacked on top of this furniture',
    interactionType: 'Defines behavior when user interacts (e.g. default, gate, teleport, vendingmachine)',
    customparams: 'Extra parameters for the interaction type (format depends on interaction)',
    interactionModesCount: 'Number of visual states/animations this furniture has',
    vendingIds: 'Handitem ids a vending machine hands out, comma separated',
    multiheight: 'Comma separated stack heights, one per state, for adjustable-height furniture',
    effectIdMale: 'Avatar effect applied to male avatars on use (0 = none)',
    effectIdFemale: 'Avatar effect applied to female avatars on use (0 = none)',
    clothingOnWalk: 'Figure parts worn while walking on this furniture (clothing items)'
};

// The editable subset of items_base. Identity columns (id, classname, sprite,
// type) are deliberately absent: the server drops them from an update, so
// keeping them in the form would only make the dirty check lie.
export const editableForm = (item: FurniDetail) => ({
    width: item.width || 1,
    length: item.length || 1,
    stackHeight: item.stackHeight || 0,
    allowStack: !!item.allowStack,
    allowWalk: !!item.allowWalk,
    allowSit: !!item.allowSit,
    allowLay: !!item.allowLay,
    allowGift: !!item.allowGift,
    allowTrade: !!item.allowTrade,
    allowRecycle: !!item.allowRecycle,
    allowMarketplaceSell: !!item.allowMarketplaceSell,
    allowInventoryStack: !!item.allowInventoryStack,
    interactionType: item.interactionType || '',
    interactionModesCount: item.interactionModesCount || 0,
    customparams: item.customparams || '',
    vendingIds: item.vendingIds || '',
    multiheight: item.multiheight || '',
    effectIdMale: item.effectIdMale || 0,
    effectIdFemale: item.effectIdFemale || 0,
    clothingOnWalk: item.clothingOnWalk || ''
});

export type EditForm = ReturnType<typeof editableForm>;
export type EditField = keyof EditForm;

export const FIELD_LABELS: Record<EditField, string> = {
    width: 'Width',
    length: 'Length',
    stackHeight: 'Stack Height',
    allowStack: 'Stack',
    allowWalk: 'Walk',
    allowSit: 'Sit',
    allowLay: 'Lay',
    allowGift: 'Gift',
    allowTrade: 'Trade',
    allowRecycle: 'Recycle',
    allowMarketplaceSell: 'MarketplaceSell',
    allowInventoryStack: 'InventoryStack',
    interactionType: 'Interaction type',
    interactionModesCount: 'Modes',
    customparams: 'Custom Params',
    vendingIds: 'Vending IDs',
    multiheight: 'Multiheight',
    effectIdMale: 'Effect ID (male)',
    effectIdFemale: 'Effect ID (female)',
    clothingOnWalk: 'Clothing on walk'
};

export const JUMP_FIELD_LABELS = Object.values(FIELD_LABELS);

// Mirrors FurniEditorUpdatePayload.validateValue on the emulator: a value the
// server would reject is flagged here instead of failing silently after Save.
export const validateForm = (form: EditForm): Partial<Record<EditField, string>> => {
    const errors: Partial<Record<EditField, string>> = {};
    const maxLen = (field: EditField, max: number) => {
        if (String(form[field]).length > max)
            errors[field] = localizeWithFallback('octane.furni_editor.max_max_chars', 'Max %max% chars', ['max'], [String(max)]);
    };

    if (form.width < 1 || form.width > 64) errors.width = '1 to 64';
    if (form.length < 1 || form.length > 64) errors.length = '1 to 64';
    if (form.stackHeight < 0 || form.stackHeight > 99.99) errors.stackHeight = '0 to 99.99';
    if (form.interactionModesCount < 0 || form.interactionModesCount > 100) errors.interactionModesCount = '0 to 100';
    if (form.effectIdMale < 0) errors.effectIdMale = localizeWithFallback('octane.furni_editor.min_0', 'Min 0');
    if (form.effectIdFemale < 0) errors.effectIdFemale = localizeWithFallback('octane.furni_editor.min_0', 'Min 0');
    maxLen('interactionType', 500);
    maxLen('customparams', 256);
    maxLen('vendingIds', 255);
    maxLen('clothingOnWalk', 255);
    maxLen('multiheight', 50);

    return errors;
};

export const formatValue = (value: unknown) => {
    if (typeof value === 'boolean') return value ? 'on' : 'off';
    const text = String(value);
    return text === '' ? '(empty)' : text;
};

export const formatPrice = (ref: CatalogRef) => {
    const parts: string[] = [];
    if (ref.costCredits > 0) parts.push(`${ref.costCredits} credits`);
    if (ref.costPoints > 0) parts.push(`${ref.costPoints} points (type ${ref.pointsType})`);
    return parts.length ? parts.join(' + ') : 'free';
};

export const PERM_GROUPS: { label: string; keys: EditField[] }[] = [
    { label: 'Gameplay', keys: ['allowStack', 'allowWalk', 'allowSit', 'allowLay', 'allowInventoryStack'] },
    { label: 'Trading', keys: ['allowGift', 'allowTrade', 'allowRecycle', 'allowMarketplaceSell'] }
];

// The right-hand pane shows one group of fields at a time. Every editable field
// belongs to exactly one group so the chips can count unsaved changes per group.
export type GroupId = 'names' | 'behaviour' | 'placement' | 'catalogue' | 'data';

export const GROUPS: { id: GroupId; label: string }[] = [
    { id: 'names', label: 'Names' },
    { id: 'behaviour', label: 'Behaviour' },
    { id: 'placement', label: 'Placement' },
    { id: 'catalogue', label: 'Catalogue' },
    { id: 'data', label: 'Data' }
];

export const FIELD_GROUP: Record<EditField, GroupId> = {
    width: 'placement',
    length: 'placement',
    stackHeight: 'placement',
    allowStack: 'placement',
    allowWalk: 'placement',
    allowSit: 'placement',
    allowLay: 'placement',
    allowGift: 'placement',
    allowTrade: 'placement',
    allowRecycle: 'placement',
    allowMarketplaceSell: 'placement',
    allowInventoryStack: 'placement',
    interactionType: 'behaviour',
    interactionModesCount: 'behaviour',
    customparams: 'behaviour',
    vendingIds: 'behaviour',
    multiheight: 'behaviour',
    effectIdMale: 'behaviour',
    effectIdFemale: 'behaviour',
    clothingOnWalk: 'behaviour'
};
