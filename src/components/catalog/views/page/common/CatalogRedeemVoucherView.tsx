import { RedeemVoucherMessageComposer, VoucherRedeemErrorMessageEvent, VoucherRedeemOkMessageEvent } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../../api';
import { Button } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { CatalogPurchaseFailureEvent, CatalogPurchaseNotAllowedEvent, CatalogPurchaseSoldOutEvent } from '../../../../../events';
import { useMessageEvent, useNotificationActions, useUiEvent } from '../../../../../hooks';
import { OctaneInput } from '../../../../../layout';

// How long Redeem stays locked when the server answers with something other than a voucher reply.
const VOUCHER_REPLY_TIMEOUT = 8000;

export interface CatalogRedeemVoucherViewProps {
    text: string;
}

export const CatalogRedeemVoucherView: FC<CatalogRedeemVoucherViewProps> = (props) => {
    const { text = null } = props;
    const [voucher, setVoucher] = useState<string>('');
    const [isWaiting, setIsWaiting] = useState(false);
    const { simpleAlert = null } = useNotificationActions();

    const redeemVoucher = () => {
        if (isWaiting) return;

        // AIR RedeemItemCodeCatalogWidget: an empty field says so instead of doing nothing.
        if (!voucher?.trim().length) {
            simpleAlert(
                localizeWithFallback('catalog.voucher.empty.desc', 'You did not enter a voucher code.'),
                null,
                null,
                null,
                localizeWithFallback('catalog.voucher.empty.title', 'No code')
            );

            return;
        }

        SendMessageComposer(new RedeemVoucherMessageComposer(voucher));

        setIsWaiting(true);
    };

    useMessageEvent<VoucherRedeemOkMessageEvent>(VoucherRedeemOkMessageEvent, (event) => {
        const parser = event.getParser();

        let message = LocalizeText('catalog.alert.voucherredeem.ok.description');

        if (parser.productName)
            message = LocalizeText(
                'catalog.alert.voucherredeem.ok.description.furni',
                ['productName', 'productDescription'],
                [parser.productName, parser.productDescription]
            );

        simpleAlert(message, null, null, null, LocalizeText('catalog.alert.voucherredeem.ok.title'));

        setIsWaiting(false);
        setVoucher('');
    });

    useMessageEvent<VoucherRedeemErrorMessageEvent>(VoucherRedeemErrorMessageEvent, (event) => {
        const parser = event.getParser();

        simpleAlert(
            LocalizeText(`catalog.alert.voucherredeem.error.description.${parser.errorCode}`),
            null,
            null,
            null,
            LocalizeText('catalog.alert.voucherredeem.error.title')
        );

        setIsWaiting(false);
    });

    // A voucher whose item the shop refuses, a per-player limit or a closing hotel is answered without a voucher
    // reply (a purchase alert or a notice). Any of those, or no answer at all, must not keep Redeem locked.
    const stopWaiting = () => setIsWaiting(false);

    useUiEvent(CatalogPurchaseFailureEvent.PURCHASE_FAILED, stopWaiting);
    useUiEvent(CatalogPurchaseNotAllowedEvent.NOT_ALLOWED, stopWaiting);
    useUiEvent(CatalogPurchaseSoldOutEvent.SOLD_OUT, stopWaiting);

    useEffect(() => {
        if (!isWaiting) return;

        const timer = setTimeout(() => setIsWaiting(false), VOUCHER_REPLY_TIMEOUT);

        return () => clearTimeout(timer);
    }, [isWaiting]);

    return (
        <NativeTextTree>
            <div className="flex gap-1">
                <OctaneInput
                    placeholder={text}
                    value={voucher}
                    onChange={(event) => setVoucher(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') redeemVoucher();
                    }}
                />
                <Button classNames={['octane-catalog-redeem-button']} disabled={isWaiting} onClick={redeemVoucher}>
                    {LocalizeText('redeem')}
                </Button>
            </div>
        </NativeTextTree>
    );
};
