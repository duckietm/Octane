import { FC } from 'react';
import { LocalizeText, localizeWithFallback, OpenUrl } from '../../../../api';
import { Button, Column, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { useFurnitureExchangeWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsBAir.css';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { BaseButton } from '../../../../common/BaseButton';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldExchangeCreditView } from './handheld/HandheldFurniCardViews';

/**
 * The official credit_redeem text: one sentence with the value, and for an emerald furni the
 * description followed by the prompt.
 */
export const exchangeText = (isNft: boolean, value: number): string => {
    if (isNft)
        return `${localizeWithFallback('nft.creditfurni.redeem.description', `This item contains ${value} emeralds.`, ['value'], [value.toString()])} ${localizeWithFallback('nft.creditfurni.redeem.prompt', 'Do you want to redeem it for emeralds?')}`;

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
    const { objectId = -1, value = 0, isNft = false, onClose = null, redeem = null } = useFurnitureExchangeWidget();

    const isHandheld = useIsHandheld();

    if (objectId === -1) return null;

    const readMoreUrl = exchangeReadMoreUrl(LocalizeText('widget.furni.info.url'));

    if (isHandheld)
        return (
            <HandheldExchangeCreditView
                description={
                    isNft
                        ? localizeWithFallback('nft.creditfurni.redeem.description', `This item contains ${value} emeralds.`, ['value'], [value.toString()])
                        : LocalizeText('creditfurni.description', ['credits'], [value.toString()])
                }
                prompt={isNft ? localizeWithFallback('nft.creditfurni.redeem.prompt', 'Do you want to redeem it for emeralds?') : LocalizeText('creditfurni.prompt')}
                title={LocalizeText('catalog.redeem.dialog.title')}
                onClose={onClose}
                onRedeem={redeem}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE} className="octane-widget-exchange-credit octane-furni-exchange-credit" theme="primary-slim">
                <OctaneCardHeaderView headerText={LocalizeText('catalog.redeem.dialog.title')} onCloseClick={onClose} />
                <OctaneCardContentView center>
                    <div className="flex gap-2 overflow-hidden">
                        <div className="flex flex-col items-center justify-conent-center">
                            <div className="exchange-image" />
                        </div>
                        <div className="flex flex-col justify-between overflow-hidden grow!">
                            <Column gap={1} overflow="auto">
                                <Text fontWeight="bold">{exchangeText(isNft, value)}</Text>
                                {!isNft && readMoreUrl && (
                                    <BaseButton className="octane-exchange-credit-readmore" onClick={() => OpenUrl(readMoreUrl)}>
                                        {localizeWithFallback('catelog.redeem.dialog.readmore.description', 'Read more >>')}
                                    </BaseButton>
                                )}
                            </Column>
                            <div className="flex items-center justify-between gap-2">
                                <Button variant="secondary" onClick={onClose}>
                                    {LocalizeText('generic.cancel')}
                                </Button>
                                <Button variant="success" onClick={redeem}>
                                    {LocalizeText('catalog.redeem.dialog.button.exchange')}
                                </Button>
                            </div>
                        </div>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
