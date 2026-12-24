import { GetProductOfferComposer } from '@octane/renderer';
import { type FC, useEffect } from 'react';
import { Offer, SendMessageComposer } from '../../../../../api';
import { LayoutLimitedEditionCompletePlateView } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useCatalogData } from '../../../../../hooks';
import { useLimitedItemsLeft } from '../../../../../hooks/catalog/useCatalog';

/** AIR UniqueLimitedItemWidget.SUPPLY_REFRESH_PERIOD_MS. */
const SUPPLY_REFRESH_MS = 20000;

export const CatalogLimitedItemWidgetView: FC = () => {
    const { currentOffer = null } = useCatalogData();
    const itemsLeft = useLimitedItemsLeft(currentOffer);
    const isLimited = !!currentOffer && currentOffer.pricingModel === Offer.PRICING_MODEL_SINGLE && currentOffer.product.isUniqueLimitedItem;
    const offerId = isLimited ? currentOffer.offerId : -1;

    useEffect(() => {
        if (offerId < 0) return;

        const refresh = () => SendMessageComposer(new GetProductOfferComposer(offerId));

        refresh();

        const interval = setInterval(refresh, SUPPLY_REFRESH_MS);

        return () => clearInterval(interval);
    }, [offerId]);

    if (!isLimited) return null;

    return (
        <NativeTextTree>
            <LayoutLimitedEditionCompletePlateView
                uniqueLimitedItemsLeft={itemsLeft}
                uniqueLimitedSeriesSize={currentOffer.product.uniqueLimitedItemSeriesSize}
            />
        </NativeTextTree>
    );
};
