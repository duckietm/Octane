import { describe, expect, it } from 'vitest';
import { furniEditorFlaggedLabel, furniEditorIdLabel, furniEditorSpriteLabel, furniEditorTotalLabel, furniEditorTypeLabel } from './FurniEditorSearchTexts';

describe('furni editor search texts', () => {
    it('fall back to English with their values filled in', () => {
        expect(['', 's', 'i'].map(furniEditorTypeLabel)).toEqual(['All', 'Floor', 'Wall']);
        expect(furniEditorFlaggedLabel(3)).toBe('3 to check on this page');
        expect(furniEditorTotalLabel(12)).toBe('12 items');
        expect(furniEditorIdLabel(7)).toBe('ID 7');
        expect(furniEditorSpriteLabel(9)).toBe('Sprite 9');
    });
});
