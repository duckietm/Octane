import { FC } from 'react';
import { getActivityPointName, LocalizeText, localizeWithFallback, OpenUrl } from '../../../../api';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { useFurnitureExchangeWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsBAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldExchangeCreditView } from './handheld/HandheldFurniCardViews';

/** The value sentence for a furni that pays a currency other than credits, named as the quests name it. */
const currencyExchangeText = (value: number, currency: number): string =>
    localizeWithFallback(
        'widgets.furniture.credit.redeem.value.currency',
        'This Furni is worth %value% %currency%, you can exchange it now by clicking Exchange',
        ['value', 'currency'],
        [value.toString(), getActivityPointName(currency)]
    );

/**
 * The official credit_redeem text: one sentence with the value, and for an emerald furni the
 * description followed by the prompt.
 */
export const exchangeText = (isNft: boolean, value: number, currency = -1): string => {
    if (isNft)
        return `${localizeWithFallback('nft.creditfurni.redeem.description', `This item contains ${value} emeralds.`, ['value'], [value.toString()])} ${localizeWithFallback('nft.creditfurni.redeem.prompt', 'Do you want to redeem it for emeralds?')}`;

    // A furni that pays duckets, diamonds or seasonal points names that currency instead of credits.
    if (currency !== -1) return currencyExchangeText(value, currency);

    return localizeWithFallback(
        'widgets.furniture.credit.redeem.value',
        LocalizeText('creditfurni.description', ['credits'], [value.toString()]),
        ['value'],
        [value.toString()]
    );
};

/** The official window links to `widget.furni.info.url` only when it is a web address. */
export const exchangeReadMoreUrl = (url: string): string | null => (url && url.startsWith('http') ? url : null);

export const FurnitureExchangeCreditView: FC<{}> = (props) => {
    const { objectId = -1, value = 0, currency = -1, isNft = false, onClose = null, redeem = null } = useFurnitureExchangeWidget();

    const isHandheld = useIsHandheld();

    if (objectId === -1) return null;

    const readMoreUrl = exchangeReadMoreUrl(LocalizeText('widget.furni.info.url'));

    if (isHandheld)
        return (
            <HandheldExchangeCreditView
                description={
                    isNft
                        ? localizeWithFallback('nft.creditfurni.redeem.description', `This item contains ${value} emeralds.`, ['value'], [value.toString()])
                        : currency !== -1
                          ? currencyExchangeText(value, currency)
                          : LocalizeText('creditfurni.description', ['credits'], [value.toString()])
                }
                prompt={
                    isNft
                        ? localizeWithFallback('nft.creditfurni.redeem.prompt', 'Do you want to redeem it for emeralds?')
                        : currency !== -1
                          ? ''
                          : LocalizeText('creditfurni.prompt')
                }
                title={LocalizeText('catalog.redeem.dialog.title')}
                onClose={onClose}
                onRedeem={redeem}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                className="octane-widget-exchange-credit octane-furni-exchange-credit"
                isResizable={false}
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={LocalizeText('catalog.redeem.dialog.title')} onCloseClick={onClose} />
                <OctaneCardContentView classNames={['octane-exchange-credit-content']} overflow="hidden">
                    <span className="octane-exchange-credit-text">{exchangeText(isNft, value, currency)}</span>
                    {!isNft && readMoreUrl && (
                        <BaseButton className="octane-exchange-credit-readmore" onClick={() => OpenUrl(readMoreUrl)}>
                            {localizeWithFallback('catelog.redeem.dialog.readmore.description', 'Read more >>')}
                        </BaseButton>
                    )}
                    <Button classNames={['octane-exchange-credit-cancel']} size="md" variant="secondary" onClick={onClose}>
                        {LocalizeText('generic.cancel')}
                    </Button>
                    <Button classNames={['octane-exchange-credit-exchange']} size="md" variant="success" onClick={redeem}>
                        {LocalizeText('catalog.redeem.dialog.button.exchange')}
                    </Button>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
