import { type FC, type MutableRefObject, type ReactNode, useState } from 'react';
import { GetConfigurationValue, LocalizeText } from '../../../api';
import { LayoutCurrencyIcon, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { Checkbox } from '../../../common/Checkbox';
import { InlineDialog } from '../../../common/InlineDialog';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldOfferConfirmView } from './handheld/HandheldShopConfirmViews';
import type { HandheldShopPricePart } from './handheld/HandheldShopDialogParts';

interface CatalogOfferConfirmViewProps {
    uniqueKey: string;
    title: string;
    name: string;
    preview: ReactNode;
    quantity?: number;
    /** Text lines under the name: the average price, how many are for sale. */
    lines?: string[];
    price?: HandheldShopPricePart[];
    className?: string;
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * The purchase confirmation of something that is no catalogue offer: a marketplace offer (AIR
 * MarketplaceConfirmationDialog), the targeted offer (AIR TargetedOfferPurchaseConfirmationView) or a collectible, in the frame of the
 * catalogue's own confirmation.
 */
export const CatalogOfferConfirmView: FC<CatalogOfferConfirmViewProps> = (props) => {
    const { uniqueKey, title, name, preview, quantity = 1, lines = [], price = [], className = '', onConfirm, onCancel } = props;
    const hasDisclaimer = GetConfigurationValue<boolean>('disclaimer.credit_spending.enabled', false) === true;
    const [accepted, setAccepted] = useState(!hasDisclaimer);
    const isHandheld = useIsHandheld();

    if (isHandheld)
        return (
            <HandheldOfferConfirmView
                disclaimer={hasDisclaimer ? { accepted, onChange: setAccepted } : null}
                lines={lines}
                name={name}
                preview={preview}
                price={price}
                quantity={quantity}
                title={title}
                uniqueKey={uniqueKey}
                onCancel={onCancel}
                onConfirm={onConfirm}
            />
        );

    return (
        <NativeTextTree>
            <InlineDialog
                aria-label={title}
                aria-modal="true"
                modal="trap-focus"
                render={({ ref, ...popupProps }) => (
                    <OctaneCardView
                        {...popupProps}
                        innerRef={ref as MutableRefObject<HTMLDivElement>}
                        classNames={['octane-catalog-purchase-confirm', className].filter(Boolean)}
                        frameStyle={3}
                        isResizable={false}
                        theme="primary-slim"
                    />
                )}
                onClose={onCancel}
            >
                <OctaneCardHeaderView headerText={title} onCloseClick={onCancel} />
                <OctaneCardContentView
                    classNames={['octane-catalog-purchase-confirm-content', hasDisclaimer ? 'has-disclaimer' : '', lines.length ? 'has-lines' : ''].filter(
                        Boolean
                    )}
                    overflow="hidden"
                >
                    <div className="octane-catalog-purchase-confirm-preview">{preview}</div>
                    <div className="octane-catalog-purchase-confirm-properties">
                        <strong className="octane-catalog-purchase-confirm-product">{name}</strong>
                        {quantity > 1 && <strong className="octane-catalog-purchase-confirm-quantity">X {quantity}</strong>}
                        {lines.map((line) => (
                            <span key={line} className="octane-catalog-purchase-confirm-line">
                                {line}
                            </span>
                        ))}
                        {price.length > 0 && (
                            <div className="octane-catalog-purchase-confirm-summary">
                                <span>{LocalizeText('catalog.purchase.confirmation.dialog.cost')}</span>
                                <span className="octane-catalog-purchase-confirm-cost">
                                    {price.map((part, index) => (
                                        <span key={part.type} className="octane-catalog-purchase-confirm-price" data-currency-type={part.type}>
                                            <strong>{index > 0 ? `+ ${part.amount}` : String(part.amount)}</strong>
                                            {part.icon ? <img alt="" draggable={false} src={part.icon} /> : <LayoutCurrencyIcon type={part.type} />}
                                        </span>
                                    ))}
                                </span>
                            </div>
                        )}
                    </div>
                    {hasDisclaimer && (
                        <label className="octane-catalog-purchase-confirm-disclaimer">
                            <Checkbox checked={accepted} onCheckedChange={(checked) => setAccepted(checked)} />
                            <span>{LocalizeText('disclaimer.credit_spending')}</span>
                        </label>
                    )}
                    <div className="octane-catalog-purchase-confirm-actions">
                        <BaseButton className="octane-catalog-purchase-confirm-button is-cancel" type="button" onClick={onCancel}>
                            {LocalizeText('catalog.purchase_confirmation.cancel')}
                        </BaseButton>
                        <BaseButton className="octane-catalog-purchase-confirm-button is-buy" disabled={!accepted} type="button" onClick={onConfirm}>
                            {LocalizeText('catalog.purchase_confirmation.buy')}
                        </BaseButton>
                    </div>
                </OctaneCardContentView>
            </InlineDialog>
        </NativeTextTree>
    );
};
