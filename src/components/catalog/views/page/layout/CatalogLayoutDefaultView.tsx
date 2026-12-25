import type { FC } from 'react';
import { CatalogType, GetConfigurationValue, LocalizeText, ProductTypeEnum } from '../../../../../api';
import { findActiveCatalogNode, isCatalogHeadingPage } from '../../../../../api/catalog/CatalogCategoryIndex';
import { LayoutChatStyleImageView, Text } from '../../../../../common';
import { HtmlContent } from '../../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { getCatalogGridMetrics, useCatalogActions, useCatalogData, useCatalogDisplayPreferences, useCatalogUiState } from '../../../../../hooks';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { useCatalogAdmin } from '../../../CatalogAdminContext';
import { CatalogHeaderView } from '../../catalog-header/CatalogHeaderView';
import { CatalogAddOnBadgeWidgetView } from '../widgets/CatalogAddOnBadgeWidgetView';
import { CatalogAddOnChatStyleWidgetView } from '../widgets/CatalogAddOnChatStyleWidgetView';
import { CatalogItemGridWidgetView } from '../widgets/CatalogItemGridWidgetView';
import { CatalogLimitedItemWidgetView } from '../widgets/CatalogLimitedItemWidgetView';
import { CatalogPreviewControls } from '../widgets/CatalogPreviewControls';
import { CatalogProductDetailsView } from '../widgets/CatalogProductDetailsView';
import { CatalogPurchaseSelectionPrompt } from '../widgets/CatalogPurchaseSelectionPrompt';
import { CatalogPurchaseWidgetView } from '../widgets/CatalogPurchaseWidgetView';
import { CatalogSpinnerWidgetView } from '../widgets/CatalogSpinnerWidgetView';
import { CatalogTotalPriceWidget } from '../widgets/CatalogTotalPriceWidget';
import { CatalogViewProductWidgetView } from '../widgets/CatalogViewProductWidgetView';
import type { CatalogLayoutProps } from './CatalogLayout.types';
import { CatalogLayoutCategoryIndexView } from './CatalogLayoutCategoryIndexView';
import { HandheldCatalogLayoutDefaultView } from './HandheldCatalogLayoutDefaultView';

export const CatalogLayoutDefaultView: FC<CatalogLayoutProps> = (props) => {
    const { page = null } = props;
    const { currentOffer = null, roomPreviewer = null } = useCatalogData();
    const { currentType = CatalogType.NORMAL, activeNodes = null } = useCatalogUiState();
    const { activateNode = null } = useCatalogActions();
    const adminMode = useCatalogAdmin()?.adminMode ?? false;
    const { density = 'standard', showTilePrices = true } = useCatalogDisplayPreferences('density', 'showTilePrices');
    const gridMetrics = getCatalogGridMetrics(density);
    const isHandheld = useIsHandheld();

    const teaserText = page?.localization.getText(0) ?? '';
    const hasTeaserText = !!teaserText.replace(/<[^>]*>/g, '').trim();
    const showBundlePurchase =
        !!currentOffer?.bundlePurchaseAllowed &&
        currentType !== CatalogType.BUILDER &&
        GetConfigurationValue<boolean>('catalog.multiple.purchase.enabled', true);

    // A heading page (no offers, only sub-pages) shows its sub-pages. Staff editing the catalogue keep the grid, so
    // an offer can still be added to the page.
    const headingNode = findActiveCatalogNode(activeNodes, page?.pageId ?? -1);

    if (!adminMode && page && isCatalogHeadingPage(page.offers?.length ?? 0, headingNode)) {
        return <CatalogLayoutCategoryIndexView node={headingNode} text={teaserText} onOpen={(node) => activateNode?.(node)} />;
    }

    // Phone layout: the grid with the product panel under it (beside it on a phone held on its side), in the phone's own look.
    if (isHandheld) return <HandheldCatalogLayoutDefaultView {...props} />;

    return (
        <NativeTextTree>
            <div className="octane-catalog-default-layout flex flex-col h-full gap-2">
                <div className="octane-catalog-product-view">
                    {currentOffer && (
                        <div className="octane-catalog-offer-panel flex gap-0">
                            <div
                                className={`octane-catalog-offer-preview relative flex items-center justify-center ${currentOffer.product.productType === ProductTypeEnum.BADGE ? 'is-badge' : ''} ${currentOffer.product.productType === ProductTypeEnum.CHAT_STYLE ? 'is-chat-style' : ''}`}
                                style={{ flex: '1 1 auto', minWidth: 0, width: '100%' }}
                            >
                                <div className="octane-catalog-preview-details">
                                    <CatalogProductDetailsView offer={currentOffer} />
                                </div>
                                <div className="octane-catalog-preview-limited">
                                    <CatalogLimitedItemWidgetView />
                                </div>
                                {currentOffer.product.productType !== ProductTypeEnum.BADGE &&
                                    currentOffer.product.productType !== ProductTypeEnum.CHAT_STYLE && (
                                        <>
                                            <CatalogPreviewControls productType={currentOffer.product.productType} roomPreviewer={roomPreviewer} />
                                            <CatalogViewProductWidgetView height={348} />
                                            <CatalogAddOnBadgeWidgetView className="bg-muted rounded bottom-1 right-1 absolute" />
                                            <CatalogAddOnChatStyleWidgetView className="bottom-1 right-1 absolute" />
                                        </>
                                    )}
                                {currentOffer.product.productType === ProductTypeEnum.BADGE && <CatalogAddOnBadgeWidgetView className="scale-200" />}
                                {currentOffer.product.productType === ProductTypeEnum.CHAT_STYLE && (
                                    <>
                                        <LayoutChatStyleImageView
                                            large
                                            className="octane-catalog-chat-style-preview"
                                            styleId={currentOffer.product.extraParam}
                                        />
                                        <CatalogAddOnBadgeWidgetView className="bg-muted rounded bottom-1 right-1 absolute" />
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {!currentOffer && (
                        <div className={`octane-catalog-welcome flex items-center gap-3 ${hasTeaserText ? '' : 'justify-center is-image-only'}`}>
                            {!!page?.localization.getImage(1) && (
                                <img alt="" className="w-17.5 h-17.5 object-contain rounded shrink-0" src={page.localization.getImage(1)} />
                            )}
                            {hasTeaserText && <HtmlContent html={teaserText} policy="hotel" render={<Text className="text-[11px]! text-muted" />} />}
                        </div>
                    )}
                </div>

                <div className="octane-catalog-grid-shell flex-1 overflow-auto min-h-0">
                    {GetConfigurationValue('catalog.headers') && <CatalogHeaderView imageUrl={page?.localization.getImage(0)} />}
                    <CatalogItemGridWidgetView
                        className={`octane-catalog-grid octane-catalog-grid-density-${density}`}
                        showPrices={showTilePrices}
                        {...gridMetrics}
                    />
                </div>

                {showBundlePurchase && (
                    <div className="octane-catalog-price-row flex items-center justify-between gap-2">
                        <div className="octane-catalog-spinner-slot">
                            <CatalogSpinnerWidgetView />
                        </div>
                        <div className="octane-catalog-total-price-slot">
                            <span className="octane-catalog-total-price-label">{LocalizeText('catalog.bundlewidget.price')}</span>
                            <CatalogTotalPriceWidget classNames={['octane-catalog-total-price-value']} />
                        </div>
                    </div>
                )}

                <div className="octane-catalog-purchase-row flex items-start justify-end">
                    {currentOffer ? (
                        <div className="octane-catalog-offer-actions flex gap-1.5">
                            <CatalogPurchaseWidgetView />
                        </div>
                    ) : (
                        <CatalogPurchaseSelectionPrompt />
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
