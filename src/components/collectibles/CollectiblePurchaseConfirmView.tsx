import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../api';
import { CatalogOfferConfirmView } from '../catalog/views/CatalogOfferConfirmView';

interface CollectiblePurchaseConfirmViewProps {
    uniqueKey: string;
    name: string;
    preview: ReactNode;
    amount: number;
    currencyType: number;
    currencyIcon: string;
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * AIR `PurchaseConfirmationDialog` for a `NftStorePurchaseOffer` or `MintTokenPurchaseOffer`: the catalogue's own
 * confirmation under a dark (0x2a2a2a) title bar, with the price in emeralds or silver.
 */
export const CollectiblePurchaseConfirmView: FC<CollectiblePurchaseConfirmViewProps> = (props) => {
    const { uniqueKey, name, preview, amount, currencyType, currencyIcon, onConfirm, onCancel } = props;

    return (
        <CatalogOfferConfirmView
            className="is-collectible"
            name={name}
            preview={preview}
            price={[{ amount, type: currencyType, icon: currencyIcon }]}
            title={LocalizeText('catalog.purchase_confirmation.title')}
            uniqueKey={uniqueKey}
            onCancel={onCancel}
            onConfirm={onConfirm}
        />
    );
};
