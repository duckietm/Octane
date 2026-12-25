import { CreateLinkEvent } from '../octane/CreateLinkEvent';
import { GetConfigurationValue } from '../octane/GetConfigurationValue';

/** The shop page behind "Get more": the stock catalogue's Clothing page. */
const CLOTHES_SHOP_PAGE = 'clothing';

/** AIR adds a "Get more" tile to the clothing grids of a hotel that sells clothing. */
export const isClothesShopOffered = (): boolean => GetConfigurationValue<boolean>('avatareditor.support.sellablefurni', true);

export const openClothesShop = (): void =>
    CreateLinkEvent(`catalog/open/${GetConfigurationValue<string>('catalog.clothes.page', CLOTHES_SHOP_PAGE) || CLOTHES_SHOP_PAGE}`);
