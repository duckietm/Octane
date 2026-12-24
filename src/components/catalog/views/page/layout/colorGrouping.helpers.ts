import type { IPurchasableOffer } from '../../../../../api';
import { swatchColor } from './buildersBlocks.helpers';

export interface ColorGroups {
    /** One tile per furni in page order; a furni sold in several colours is shown by its lowest one. */
    offers: IPurchasableOffer[];
    /** The colours a furni is sold in, by class name, at their colour index. */
    colorableItems: Map<string, number[]>;
}

export const groupColorOffers = (pageOffers: IPurchasableOffer[]): ColorGroups => {
    const offers: IPurchasableOffer[] = [];
    const colorableItems = new Map<string, number[]>();
    const tileIndexes = new Map<string, number>();

    for (const offer of pageOffers) {
        if (!offer?.product) continue;

        const furniData = offer.product.furnitureData;

        if (!furniData?.hasIndexedColor) {
            offers.push(offer);
            continue;
        }

        const { className, colorIndex } = furniData;
        const tileIndex = tileIndexes.get(className);

        if (tileIndex === undefined) {
            tileIndexes.set(className, offers.length);
            colorableItems.set(className, []);
            offers.push(offer);
        } else if (colorIndex < offers[tileIndex].product.furnitureData.colorIndex) {
            offers[tileIndex] = offer;
        }

        colorableItems.get(className)[colorIndex] = swatchColor(offer);
    }

    return { offers, colorableItems };
};
