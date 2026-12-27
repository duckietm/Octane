import type { IAvatarEditorCategory } from './IAvatarEditorCategory';
import type { IAvatarEditorCategoryPartItem } from './IAvatarEditorCategoryPartItem';

/** AIR shows at most two palettes; a colour a part has beyond them is kept but never filled in. */
const FILLED_COLOR_LAYERS = 2;

/** The part of a category that is worn, or null when it is not one the editor lists. */
const getWornPart = (category: IAvatarEditorCategory | null, partId: number | undefined): IAvatarEditorCategoryPartItem | null =>
    category?.partItems.find((item) => !item.isClear && item.id === partId) ?? null;

/**
 * How many palettes a category shows: one per colour the worn part takes, or per colour the look has for a part the
 * editor does not list (AIR counts the look's colours when a category opens and the part's layers when one is picked).
 */
export const getCategoryPaletteCount = (category: IAvatarEditorCategory | null, partId: number | undefined, colorCount: number): number => {
    const wornPart = getWornPart(category, partId);
    const wanted = wornPart ? (wornPart.maxPaletteCount ?? 0) : partId ? colorCount : 1;

    return Math.min(Math.max(wanted, 1), Math.max(category?.colorItems.length ?? 1, 1));
};

/**
 * The colours of a set after another part is chosen: AIR keeps one per colour layer, so a two-colour part's second
 * colour does not stay behind in the look, and gives a layer without a colour the first one the player may use.
 */
export const fitPartColors = (colors: ReadonlyArray<number>, layerCount: number, defaultColor: number): number[] => {
    const next = colors.slice(0, Math.max(layerCount, 1));

    if (defaultColor < 0) return next;

    for (let layer = 0; layer < Math.min(layerCount, FILLED_COLOR_LAYERS); layer++) next[layer] = next[layer] || defaultColor;

    return next;
};

/** Whether there is nothing to choose or take off in a category (AIR then says so instead of an empty grid). */
export const isEmptyAvatarCategory = (category: IAvatarEditorCategory | null, partId: number | undefined): boolean =>
    !partId && !category?.partItems.some((item) => !item.isClear);

/** `avatareditor.show.clubitems.dimmed`: false leaves out what is above the player's club level instead of showing it locked. */
export const isWithinClubLevel = (entry: { clubLevel: number }, clubLevel: number, showDimmed: boolean): boolean => showDimmed || entry.clubLevel <= clubLevel;
