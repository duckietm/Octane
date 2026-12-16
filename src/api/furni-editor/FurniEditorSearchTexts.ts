import { localizeWithFallback } from '../utils/localizeWithFallback';

/** "All" / "Floor" / "Wall" for a type filter key ('' / 's' / 'i'), the same on the desktop and the phone. */
export const furniEditorTypeLabel = (type: string): string => {
    if (type === 's') return localizeWithFallback('octane.furni_editor.type.floor', 'Floor');
    if (type === 'i') return localizeWithFallback('octane.furni_editor.type.wall', 'Wall');

    return localizeWithFallback('octane.furni_editor.type.all', 'All');
};

/** The flag chip: how many rows of this page need a look. */
export const furniEditorFlaggedLabel = (count: number): string =>
    localizeWithFallback('octane.furni_editor.flagged_on_page', '%count% to check on this page', ['count'], [String(count)]);

/** Why a row is flagged (the desktop shows it as the chip's hint, the phone under the chip). */
export const furniEditorFlaggedHint = (): string =>
    localizeWithFallback('octane.furni_editor.rows_whose_interaction_type_has_no', 'Rows whose interaction type has no class or does not match the classname');

export const furniEditorTotalLabel = (total: number): string =>
    localizeWithFallback('octane.furni_editor.total_items', '%total% items', ['total'], [total.toLocaleString()]);

export const furniEditorIdLabel = (id: number): string => localizeWithFallback('octane.furni_editor.row.id', 'ID %id%', ['id'], [String(id)]);

export const furniEditorSpriteLabel = (id: number): string => localizeWithFallback('octane.furni_editor.row.sprite', 'Sprite %id%', ['id'], [String(id)]);
