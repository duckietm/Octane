import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const textareaOf = (file: string) => {
    const source = readFileSync(resolve(__dirname, file), 'utf8');
    const start = source.indexOf('<textarea');

    return source.slice(start, source.indexOf('/>', start));
};

// The mystery trophy takes the same inscription as a trophy bought in the shop: longer text was cut off on save.
describe('mystery trophy inscription', () => {
    it.each([
        'FurnitureMysteryTrophyOpenDialogView.tsx',
        'handheld/HandheldFurniConfirmViews.tsx',
        '../../../catalog/views/page/layout/CatalogLayoutTrophiesView.tsx'
    ])('%s takes as many characters as the shop', (file) => {
        expect(textareaOf(file)).toContain('maxLength={200}');
    });
});
