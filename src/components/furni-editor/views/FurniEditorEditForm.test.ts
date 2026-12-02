// @vitest-environment jsdom
import { GetLocalizationManager } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { editableForm, FIELD_GROUP, formatPrice, formatValue, GROUPS, validateForm } from './FurniEditorEditForm';

beforeEach(() => {
    vi.mocked(GetLocalizationManager).mockReturnValue({ getValueWithParameters: (key: string) => key } as never);
});

describe('the furni editor form', () => {
    it('starts from the item with a 1x1 size and empty texts where it has none', () => {
        const form = editableForm({ width: 0, length: 2, allowSit: 1, interactionType: null } as never);

        expect(form).toMatchObject({ width: 1, length: 2, allowSit: true, allowWalk: false, interactionType: '', multiheight: '' });
    });

    it('refuses sizes, heights and texts out of range', () => {
        const form = { ...editableForm({} as never), width: 65, stackHeight: 100, effectIdMale: -1, multiheight: 'x'.repeat(51) };

        expect(validateForm(form)).toEqual({ width: '1 to 64', stackHeight: '0 to 99.99', effectIdMale: 'Min 0', multiheight: 'Max 50 chars' });
        expect(validateForm(editableForm({} as never))).toEqual({});
    });

    it('shows switches, empty texts and prices in words', () => {
        expect(formatValue(true)).toBe('on');
        expect(formatValue('')).toBe('(empty)');
        expect(formatValue(3)).toBe('3');
        expect(formatPrice({ costCredits: 5, costPoints: 2, pointsType: 5 } as never)).toBe('5 credits + 2 points (type 5)');
        expect(formatPrice({ costCredits: 0, costPoints: 0 } as never)).toBe('free');
    });

    it('puts every editable field in one of the groups', () => {
        const groups = new Set(GROUPS.map((group) => group.id));

        for (const field of Object.keys(editableForm({} as never))) expect(groups.has(FIELD_GROUP[field])).toBe(true);
    });
});
