import type { FC } from 'react';
import type { IPurchasableOffer } from '../../../../../api';
import type { LayoutGridItemProps } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useCatalogActions, useCatalogUiState } from '../../../../../hooks';
import { CatalogOfferTileView } from './CatalogOfferTileView';

interface CatalogGridOfferViewProps extends LayoutGridItemProps {
    offer: IPurchasableOffer;
    selectOffer: (offer: IPurchasableOffer) => void;
    inventoryVisible: boolean;
    tintColor?: string;
    showTechnicalDetails?: boolean;
    showPrices?: boolean;
    pageUsesBaseTemplate?: boolean;
}

export const CatalogGridOfferView: FC<CatalogGridOfferViewProps> = (props) => {
    const { requestOfferToMover = null } = useCatalogActions();
    const { currentType } = useCatalogUiState();

    return (
        <NativeTextTree>
            <CatalogOfferTileView {...props} requestOfferToMover={requestOfferToMover} currentType={currentType} />
        </NativeTextTree>
    );
};
