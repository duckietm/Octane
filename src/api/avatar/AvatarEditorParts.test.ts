import type { IPartColor } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { AvatarEditorPartSorter } from './AvatarEditorPartSorter';
import { fitPartColors, getCategoryPaletteCount, isEmptyAvatarCategory, isWithinClubLevel } from './AvatarEditorParts';
import type { IAvatarEditorCategory } from './IAvatarEditorCategory';

const category = (parts: IAvatarEditorCategory['partItems']): IAvatarEditorCategory => ({
    setType: 'ch',
    partItems: parts,
    colorItems: [[], []] as IPartColor[][]
});

describe('getCategoryPaletteCount', () => {
    const shirts = category([
        { id: -1, isClear: true },
        { id: 1, maxPaletteCount: 0 },
        { id: 2, maxPaletteCount: 2 },
        { id: 3, maxPaletteCount: 3 }
    ]);

    it('follows the worn part of the category, not the part picked last', () => {
        expect(getCategoryPaletteCount(shirts, 1, 2)).toBe(1);
        expect(getCategoryPaletteCount(shirts, 2, 1)).toBe(2);
        expect(getCategoryPaletteCount(shirts, 3, 3)).toBe(2);
    });

    it('counts the look its colours for a part the editor does not list', () => {
        expect(getCategoryPaletteCount(shirts, 99, 2)).toBe(2);
        expect(getCategoryPaletteCount(shirts, undefined, 2)).toBe(1);
        expect(getCategoryPaletteCount(null, undefined, 0)).toBe(1);
    });
});

describe('fitPartColors', () => {
    it('drops a colour the new part has no layer for', () => {
        expect(fitPartColors([66, 70], 1, 5)).toEqual([66]);
        expect(fitPartColors([66, 70], 0, 5)).toEqual([66]);
    });

    it('gives a second layer the first colour the player may use', () => {
        expect(fitPartColors([66], 2, 5)).toEqual([66, 5]);
        expect(fitPartColors([], 2, 5)).toEqual([5, 5]);
        expect(fitPartColors([66], 2, -1)).toEqual([66]);
        expect(fitPartColors([66, 70, 71], 3, 5)).toEqual([66, 70, 71]);
    });
});

describe('what a category lists', () => {
    it('is empty when only the remove tile is left and nothing is worn', () => {
        expect(isEmptyAvatarCategory(category([{ id: -1, isClear: true }]), undefined)).toBe(true);
        expect(isEmptyAvatarCategory(category([{ id: -1, isClear: true }]), 7)).toBe(false);
        expect(isEmptyAvatarCategory(category([{ id: 1 }]), undefined)).toBe(false);
    });

    it('keeps club clothing dimmed unless the hotel hides it', () => {
        expect(isWithinClubLevel({ clubLevel: 2 }, 0, true)).toBe(true);
        expect(isWithinClubLevel({ clubLevel: 2 }, 0, false)).toBe(false);
        expect(isWithinClubLevel({ clubLevel: 2 }, 2, false)).toBe(true);
    });

    it('sorts club clothing first or last, the remove tile always first', () => {
        const item = (id: number, clubLevel: number) => ({ id, usesColor: true, partSet: { id, clubLevel, isSellable: false } as never });
        const clear = { id: -1, isClear: true, usesColor: false, partSet: undefined as never };
        const order = (hcFirst: boolean) => [item(1, 0), item(2, 2), clear].sort(AvatarEditorPartSorter(hcFirst)).map(({ id }) => id);

        expect(order(false)).toEqual([-1, 1, 2]);
        expect(order(true)).toEqual([-1, 2, 1]);
    });
});
