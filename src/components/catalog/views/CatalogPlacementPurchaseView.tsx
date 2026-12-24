import { PurchaseFromCatalogComposer } from '@octane/renderer';
import type { FC } from 'react';
import { CatalogType, SendMessageComposer } from '../../../api';
import { useCatalogSkipPurchaseConfirmation } from '../../../hooks';
import { useCatalogStore } from '../../../hooks/catalog/catalogStore';
import { resolveOfferPageId } from '../../../hooks/catalog/useCatalog.helpers';
import { readCatalogIndex } from '../../../hooks/catalog/useCatalogQueries';
import { CatalogConfirmedPurchaseView, type CatalogPurchaseOutcome } from './CatalogConfirmedPurchaseView';

/**
 * AIR HabboCatalog.onObjectPlacedInRoom: a shop furni dropped into the room is shown see-through and its purchase is
 * asked for, while the catalogue itself is out of the way. Always mounted, since the page that started the placement
 * is not. Refused or cancelled, the see-through furni goes and the catalogue comes back.
 */
export const CatalogPlacementPurchaseView: FC = () => {
    const placed = useCatalogStore((state) => state.placementToBuy);
    const [catalogSkipPurchaseConfirmation] = useCatalogSkipPurchaseConfirmation();

    if (!placed) return null;

    const { offer } = placed;

    const send = () => {
        const pageId = resolveOfferPageId(offer, readCatalogIndex(CatalogType.NORMAL)?.offersToNodes);

        SendMessageComposer(new PurchaseFromCatalogComposer(pageId, offer.offerId, placed.extraParam, 1));
    };

    const onOutcome = (outcome: CatalogPurchaseOutcome) => {
        const state = useCatalogStore.getState();

        if (state.placementToBuy !== placed) return;

        useCatalogStore.setState({ placementToBuy: null });

        if (outcome !== 'bought') state.resetPlacedOfferData();
        else if (state.catalogPlaceMultipleObjects) state.requestOfferToMover(offer);
    };

    return (
        <CatalogConfirmedPurchaseView
            key={`${placed.roomId}-${placed.objectId}-${placed.x}-${placed.y}-${placed.wallLocation}`}
            flyToInventory={false}
            offer={offer}
            skipConfirmation={catalogSkipPurchaseConfirmation && !offer.product?.isUniqueLimitedItem}
            onOutcome={onOutcome}
            onSend={send}
        />
    );
};
