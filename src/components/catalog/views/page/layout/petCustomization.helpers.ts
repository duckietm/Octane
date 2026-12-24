import { GetRoomEngine, type IFurnitureData } from '@octane/renderer';
import { FurniCategory } from '../../../../../api';

const parseNumberList = (value: string | undefined): number[] | null => {
    if (!value?.length) return null;

    const values = value.split(',').map((entry) => Number.parseInt(entry, 10));

    return values.length && values.every(Number.isInteger) ? values : null;
};

/** AIR PetPreviewCatalogWidget.init: a white horse (type 15, palette 2) stands in the preview until a product is picked. */
export const PET_CUSTOMIZATION_DEFAULT_FIGURE = [15, 2, 0xffffff, 0].join(' ');

const HORSE = 15;
const HAIR_LAYER = 2;
const TAIL_LAYER = 3;

/** The pet palettes by colour tag, and the palette a layer takes by default (AIR IRoomEngine.getPetColorsByTag / getPetDefaultPalette). */
export interface PetPaletteLookup {
    byTag: (petType: number, tag: string) => { id: string; breed: number }[];
    defaultFor?: (petType: number, layerTag: string) => { id: string } | null;
}

const roomPetPalettes: PetPaletteLookup = {
    byTag: (petType, tag) => GetRoomEngine().getPetColorResultsForTag(petType, tag),
    defaultFor: (petType, layerTag) => GetRoomEngine().getPetDefaultPalette?.(petType, layerTag) ?? null
};

/** AIR: dye is shown on the pet itself, in the colour's palette of the plain breed; a horse keeps its mane and tail. */
const buildShampooFigure = (petType: number, colorTag: string, palettes: PetPaletteLookup): string => {
    const palette = palettes.byTag(petType, colorTag).find((result) => result.breed === 1);
    const paletteId = palette ? Number.parseInt(palette.id, 10) : 0;
    const parts: number[] = [];

    if (petType === HORSE) {
        for (const [layer, tag] of [
            [HAIR_LAYER, 'hair'],
            [TAIL_LAYER, 'tail']
        ] as const) {
            const layerPalette = palettes.defaultFor?.(petType, tag);

            parts.push(layer, -1, layerPalette ? Number.parseInt(layerPalette.id, 10) : -1);
        }
    }

    return [petType, paletteId, 0xffffff, parts.length / 3, ...parts].join(' ');
};

export const buildPetCustomizationPreviewFigure = (
    furnitureData: IFurnitureData | null | undefined,
    palettes: PetPaletteLookup = roomPetPalettes
): string | null => {
    if (!furnitureData?.customParams?.length) return null;

    const params = furnitureData.customParams.trim().split(/\s+/);
    const petType = Number.parseInt(params[0], 10);

    if (!Number.isInteger(petType) || petType < 0) return null;

    const parts: Array<[number, number, number]> = [];

    switch (furnitureData.specialType) {
        case FurniCategory.PET_SHAMPOO:
            return params.length < 2 ? null : buildShampooFigure(petType, params[1], palettes);
        case FurniCategory.PET_CUSTOM_PART:
        case FurniCategory.PET_SADDLE: {
            if (params.length < 4) return null;

            const layers = parseNumberList(params[1]);
            const partIds = parseNumberList(params[2]);
            const paletteIds = parseNumberList(params[3]);

            if (!layers || !partIds || !paletteIds || layers.length !== partIds.length || layers.length !== paletteIds.length) return null;

            layers.forEach((layerId, index) => {
                parts.push([layerId, partIds[index], paletteIds[index]]);
            });
            break;
        }
        case FurniCategory.PET_CUSTOM_PART_SHAMPOO: {
            if (params.length < 3) return null;

            const layers = parseNumberList(params[1]);
            const paletteIds = parseNumberList(params[2]);

            if (!layers || !paletteIds || layers.length !== paletteIds.length) return null;

            layers.forEach((layerId, index) => {
                parts.push([layerId, -1, paletteIds[index]]);
            });
            break;
        }
        default:
            return null;
    }

    return [petType, 2, 0xffffff, parts.length, ...parts.flat()].join(' ');
};
