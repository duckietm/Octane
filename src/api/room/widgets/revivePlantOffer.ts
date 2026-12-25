import { CreateLinkEvent, GetSessionDataManager } from '@octane/renderer';

/** The furnidata kind of the pet products, and the pet type (monster plant) the revive product names first. */
const PET_PRODUCT_TYPE = 20;
const MONSTER_PLANT = 16;

/** AIR OwnPetMenuView "revive": opens the shop at the product that brings a dead monster plant back. */
export const openReviveOffer = (): void => {
    const product = GetSessionDataManager()
        .getAllFurnitureData()
        .find((item) => item.specialType === PET_PRODUCT_TYPE && item.purchaseOfferId > 0 && parseInt(item.customParams ?? '', 10) === MONSTER_PLANT);

    if (product) CreateLinkEvent(`catalog/open/offerId/${product.purchaseOfferId}`);
};
