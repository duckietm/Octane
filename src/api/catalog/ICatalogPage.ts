import type { IPageLocalization } from './IPageLocalization';
import type { IPurchasableOffer } from './IPurchasableOffer';

export interface ICatalogPage {
    readonly pageId: number;
    readonly layoutCode: string;
    readonly localization: IPageLocalization;
    readonly offers: IPurchasableOffer[];
    readonly acceptSeasonCurrencyAsCredits: boolean;
    readonly mode: number;
}
