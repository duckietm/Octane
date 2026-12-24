import type { TargetedOfferData } from '@octane/renderer';
import { GetConfigurationValue } from '../octane';
import { LocalizeText } from '../utils';

/** OfferView.getLocalization: a title or description may be a text key, and may name what is left to buy. */
export const getTargetedOfferText = (offer: Pick<TargetedOfferData, 'purchaseLimit'>, text: string): string =>
    text ? LocalizeText(text).split('%itemsleft%').join(String(offer.purchaseLimit)) : '';

const imageUrl = (path: string, fallback: string) => GetConfigurationValue<string>('image.library.url', '') + (path || fallback);

export const getTargetedOfferImage = (offer: Pick<TargetedOfferData, 'imageUrl'>): string => imageUrl(offer.imageUrl, 'targetedoffers/offer_default.png');

export const getTargetedOfferIcon = (offer: Pick<TargetedOfferData, 'iconImageUrl'>): string =>
    imageUrl(offer.iconImageUrl, 'targetedoffers/offer_default_icon.png');
