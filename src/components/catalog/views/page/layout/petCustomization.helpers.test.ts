/* @vitest-environment jsdom */
import type { IFurnitureData } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { FurniCategory } from '../../../../../api';
import { buildPetCustomizationPreviewFigure, PET_CUSTOMIZATION_DEFAULT_FIGURE } from './petCustomization.helpers';

describe('standard pet customization catalog preview', () => {
    it('builds a complete default-pet figure for saddle custom parts', () => {
        const furniture = {
            specialType: FurniCategory.PET_SADDLE,
            customParams: '15 1,2 3,4 5,6'
        } as unknown as IFurnitureData;

        expect(buildPetCustomizationPreviewFigure(furniture)).toBe('15 2 16777215 2 1 3 5 2 4 6');
    });

    const palettes = {
        byTag: () => [
            { id: '7', breed: 3 },
            { id: '9', breed: 1 }
        ],
        defaultFor: (_petType: number, layerTag: string) => ({ id: layerTag === 'hair' ? '61' : '62' })
    };

    it('shows dye on the pet itself, in the plain breed of the colour', () => {
        const furniture = { specialType: FurniCategory.PET_SHAMPOO, customParams: '3 Pink' } as unknown as IFurnitureData;

        expect(buildPetCustomizationPreviewFigure(furniture, palettes)).toBe('3 9 16777215 0');
    });

    it('keeps the mane and tail of a dyed horse', () => {
        const furniture = { specialType: FurniCategory.PET_SHAMPOO, customParams: '15 Pink' } as unknown as IFurnitureData;

        expect(buildPetCustomizationPreviewFigure(furniture, palettes)).toBe('15 9 16777215 2 2 -1 61 3 -1 62');
        expect(buildPetCustomizationPreviewFigure(furniture, { byTag: () => [] })).toBe('15 0 16777215 2 2 -1 -1 3 -1 -1');
    });

    it('rejects malformed customization parameters instead of rendering a broken pet', () => {
        expect(buildPetCustomizationPreviewFigure({ specialType: FurniCategory.PET_SADDLE, customParams: '15 1,2' } as unknown as IFurnitureData)).toBeNull();
    });

    it('starts with a white horse', () => {
        expect(PET_CUSTOMIZATION_DEFAULT_FIGURE).toBe('15 2 16777215 0');
    });
});
