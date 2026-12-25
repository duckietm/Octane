import { ColorConverter } from '@octane/renderer';
import { type FC, useMemo, useState } from 'react';
import { FaFillDrip } from 'react-icons/fa';
import { CatalogType, type IPurchasableOffer } from '../../../../../api';
import { AutoGrid, BaseButton, Button, Column, LayoutGridItem, Text } from '../../../../../common';
import { HtmlContent } from '../../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useCatalogData, useCatalogUiState } from '../../../../../hooks';
import { CatalogGridOfferView } from '../common/CatalogGridOfferView';
import { CatalogAddOnBadgeWidgetView } from '../widgets/CatalogAddOnBadgeWidgetView';
import { CatalogLimitedItemWidgetView } from '../widgets/CatalogLimitedItemWidgetView';
import { CatalogPreviewControls } from '../widgets/CatalogPreviewControls';
import { CatalogPurchaseWidgetView } from '../widgets/CatalogPurchaseWidgetView';
import { CatalogSpinnerWidgetView } from '../widgets/CatalogSpinnerWidgetView';
import { CatalogTotalPriceWidget } from '../widgets/CatalogTotalPriceWidget';
import { CatalogViewProductWidgetView } from '../widgets/CatalogViewProductWidgetView';
import type { CatalogLayoutProps } from './CatalogLayout.types';
import { CatalogLayoutBuildersBlocksView } from './CatalogLayoutBuildersBlocksView';
import { groupColorOffers } from './colorGrouping.helpers';

export interface CatalogLayoutColorGroupViewProps extends CatalogLayoutProps {}

export const CatalogLayoutColorGroupingView: FC<CatalogLayoutColorGroupViewProps> = (props) => {
    const { currentType } = useCatalogData();

    if (currentType === CatalogType.BUILDER) return <CatalogLayoutBuildersBlocksView {...props} />;

    return <CatalogLayoutColorGroupingGridView {...props} />;
};

const CatalogLayoutColorGroupingGridView: FC<CatalogLayoutColorGroupViewProps> = (props) => {
    const { page = null } = props;
    const { currentOffer = null, roomPreviewer = null } = useCatalogData();
    const { setCurrentOffer = null } = useCatalogUiState();
    const [colorsShowing, setColorsShowing] = useState<boolean>(false);

    const selectOffer = (offer: IPurchasableOffer) => {
        offer.activate();
        setCurrentOffer(offer);
    };

    const selectColor = (colorIndex: number, productName: string) => {
        const fullName = `${productName}*${colorIndex}`;
        const index = page.offers.findIndex((offer) => offer.product?.furnitureData?.fullName === fullName);
        if (index > -1) {
            selectOffer(page.offers[index]);
        }
    };

    const { offers, colorableItems } = useMemo(() => groupColorOffers(page?.offers ?? []), [page?.offers]);
    const currentFurni = currentOffer?.product?.furnitureData ?? null;
    const currentColors = currentFurni ? colorableItems.get(currentFurni.className) : undefined;

    return (
        <NativeTextTree>
            <Column overflow="hidden">
                {/* Top: two visible rows of furni tiles. Tile is 70px tall
                   and the shell scrolls when there are more than two rows
                   worth of offers. */}
                <div className="octane-catalog-color-grid-shell shrink-0">
                    {(!colorsShowing || !currentColors) && (
                        <AutoGrid columnCount={7} columnMinHeight={70} columnMinWidth={45}>
                            {offers.map((offer) => (
                                <CatalogGridOfferView
                                    key={offer.offerId}
                                    itemActive={
                                        currentOffer &&
                                        (currentFurni?.hasIndexedColor
                                            ? currentFurni.className === offer.product.furnitureData?.className
                                            : currentOffer.offerId === offer.offerId)
                                    }
                                    offer={offer}
                                    selectOffer={selectOffer}
                                />
                            ))}
                        </AutoGrid>
                    )}
                    {colorsShowing && currentColors && (
                        <div className="octane-catalog-color-swatches flex flex-wrap gap-1 p-2 overflow-auto">
                            {currentColors.map((color, index) => (
                                <LayoutGridItem
                                    // biome-ignore lint/suspicious/noArrayIndexKey: the place of a swatch is the colour index of the furni.
                                    key={index}
                                    aria-label={ColorConverter.int2rgb(color)}
                                    aria-pressed={currentFurni.colorIndex === index}
                                    itemHighlight
                                    className="clear-bg"
                                    component={BaseButton}
                                    itemActive={currentFurni.colorIndex === index}
                                    itemColor={ColorConverter.int2rgb(color)}
                                    onClick={() => selectColor(index, currentFurni.className)}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Bottom: preview pane stacked under the grid. Mirrors the
                   default-3x3 split (preview on the left, offer info on the
                   right) so the rotate/state buttons and Buy/Gift actions
                   sit where the user expects. */}
                {!currentOffer && (
                    <Column center grow overflow="hidden">
                        {!!page.localization.getImage(1) && <img alt="" src={page.localization.getImage(1)} />}
                        <HtmlContent html={page.localization.getText(0)} policy="hotel" render={<Text center />} />
                    </Column>
                )}
                {currentOffer && (
                    <div className="octane-catalog-offer-panel flex flex-col items-center grow overflow-hidden gap-2">
                        <div className="octane-catalog-offer-preview relative flex items-center justify-center overflow-hidden">
                            <CatalogPreviewControls productType={currentOffer.product.productType} roomPreviewer={roomPreviewer} />
                            <CatalogViewProductWidgetView height={348} />
                            <CatalogAddOnBadgeWidgetView className="bg-muted rounded bottom-1 inset-e-1" position="absolute" />
                            {currentFurni?.hasIndexedColor && (
                                <Button className="bottom-1 inset-s-1" position="absolute" onClick={() => setColorsShowing((prev) => !prev)}>
                                    <FaFillDrip className="fa-icon" />
                                </Button>
                            )}
                        </div>
                        <div className="w-full max-w-90 flex flex-col gap-2 px-1">
                            <CatalogLimitedItemWidgetView />
                            <Text truncate>{currentOffer.localizationName}</Text>
                            <div className="flex justify-between items-center">
                                <CatalogSpinnerWidgetView />
                                <CatalogTotalPriceWidget alignItems="end" justifyContent="end" />
                            </div>
                            <CatalogPurchaseWidgetView />
                        </div>
                    </div>
                )}
            </Column>
        </NativeTextTree>
    );
};
