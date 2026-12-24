import type { FC } from 'react';
import { collectiblesMarketplaceText, getMarketplaceOfferText, localizeWithFallback, type MarketplaceOfferData } from '../../../../../../api';
import { CatalogOfferConfirmView } from '../../../CatalogOfferConfirmView';
import { MarketplaceOfferImageView } from './CatalogLayoutMarketplaceItemView';

interface MarketplacePurchaseConfirmViewProps {
    offerData: MarketplaceOfferData;
    /** The days the average price covers; 0 when the server did not say. */
    averageDays: number;
    /** Somebody else was first: the next offer costs more. */
    raised: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

/** AIR MarketplaceConfirmationDialog: the furni, its price, the average price and how many are for sale. */
export const MarketplacePurchaseConfirmView: FC<MarketplacePurchaseConfirmViewProps> = (props) => {
    const { offerData, averageDays, raised, onConfirm, onCancel } = props;
    const price = String(offerData.price);
    const average = offerData.averagePrice > 0 ? String(offerData.averagePrice) : ' - ';
    const averageKey = 'catalog.marketplace.offer_details.average_price';
    const averageParameters = ['days', 'average'];
    const averageValues = [String(averageDays), average];

    const lines = [
        raised
            ? localizeWithFallback('catalog.marketplace.confirm_higher_header', 'Somebody was faster than you. The next offer costs more.')
            : localizeWithFallback('catalog.marketplace.confirm_header', 'Confirm your purchase'),
        offerData.isNft
            ? collectiblesMarketplaceText('catalog.marketplace.confirm_price.emeralds', ['price'], [price])
            : localizeWithFallback('catalog.marketplace.confirm_price', 'Price: %price% Credits', ['price'], [price]),
        ...(averageDays > 0
            ? [
                  offerData.isNft
                      ? collectiblesMarketplaceText(`${averageKey}.emeralds`, averageParameters, averageValues)
                      : localizeWithFallback(averageKey, 'Average price in last %days% days: %average% Credits', averageParameters, averageValues)
              ]
            : []),
        ...(offerData.offerCount > 0
            ? [localizeWithFallback('catalog.marketplace.offer_details.offer_count', 'Offers: %count%', ['count'], [String(offerData.offerCount)])]
            : [])
    ];

    return (
        <CatalogOfferConfirmView
            lines={lines}
            name={getMarketplaceOfferText(offerData, 'name')}
            preview={<MarketplaceOfferImageView offerData={offerData} />}
            title={
                raised
                    ? localizeWithFallback('catalog.marketplace.confirm_higher_title', 'Price changed')
                    : localizeWithFallback('catalog.marketplace.confirm_title', 'Confirm')
            }
            uniqueKey="marketplace-purchase-confirm"
            onCancel={onCancel}
            onConfirm={onConfirm}
        />
    );
};
