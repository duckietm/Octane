import type { IFigurePartSet } from '@octane/renderer';

export interface IAvatarEditorCategoryPartItem {
    id?: number;
    partSet?: IFigurePartSet;
    usesColor?: boolean;
    maxPaletteCount?: number;
    isClear?: boolean;
    /** The tile that opens the clothes shop. */
    isGetMore?: boolean;
    isSellableNotOwned?: boolean;
}
