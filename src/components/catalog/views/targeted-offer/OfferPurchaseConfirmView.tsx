import type { TargetedOfferData } from '@octane/renderer';
import type { FC } from 'react';
import { LocalizeText } from '../../../../api';
import { getTargetedOfferIcon, getTargetedOfferText } from '../../../../api/catalog/TargetedOfferText';
import { CatalogOfferConfirmView } from '../CatalogOfferConfirmView';

interface OfferPurchaseConfirmViewProps {
    offer: TargetedOfferData;
    quantity: number;
    onConfirm: () => void;
    onCancel: () => void;
}

/** AIR TargetedOfferPurchaseConfirmationView: what is bought, how many and what it costs, before anything is paid. */
export const OfferPurchaseConfirmView: FC<OfferPurchaseConfirmViewProps> = ({ offer, quantity, onConfirm, onCancel }) => (
    <CatalogOfferConfirmView
        name={getTargetedOfferText(offer, offer.title)}
        preview={<img alt="" src={getTargetedOfferIcon(offer)} />}
        price={[
            ...(offer.priceInCredits > 0 ? [{ amount: offer.priceInCredits * quantity, type: -1 }] : []),
            ...(offer.priceInActivityPoints > 0 ? [{ amount: offer.priceInActivityPoints * quantity, type: offer.activityPointType }] : [])
        ]}
        quantity={quantity}
        title={LocalizeText('catalog.purchase_confirmation.title')}
        uniqueKey="targeted-offer-confirm"
        onCancel={onCancel}
        onConfirm={onConfirm}
    />
);
