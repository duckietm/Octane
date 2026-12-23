import { DeleteItemMessageComposer } from '@octane/renderer';
import { type FC, useRef, useState } from 'react';
import { FaCaretLeft, FaCaretRight } from 'react-icons/fa';
import { type FurnitureItem, getDeletableAmount, LocalizeText, localizeWithFallback, ProductTypeEnum, SendMessageComposer } from '../../../../api';
import { LayoutFurniImageView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { DeleteItemConfirmEvent } from '../../../../events';
import { useNotificationActions, useUiEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { OctaneButton, OctaneInput } from '../../../../layout';
import { HandheldInventoryFurnitureDeleteView } from './HandheldInventoryFurnitureDeleteView';

export const InventoryFurnitureDeleteView: FC = () => {
    const [item, setItem] = useState<FurnitureItem>(null);
    const [amount, setAmount] = useState(1);
    const [maxAmount, setMaxAmount] = useState(1);
    const [confirming, setConfirming] = useState(false);
    // A second click on Delete used to stack a second confirm, and confirming both deleted the amount twice.
    const confirmOpenRef = useRef(false);
    const { showConfirm = null } = useNotificationActions();
    const isHandheld = useIsHandheld();

    const releaseConfirm = () => {
        confirmOpenRef.current = false;
        setConfirming(false);
    };

    const onClose = () => {
        releaseConfirm();
        setItem(null);
        setAmount(1);
        setMaxAmount(1);
    };

    const updateAmount = (value: string) => {
        let newValue = parseInt(value, 10);

        if (Number.isNaN(newValue)) newValue = 1;

        newValue = Math.max(newValue, 1);
        newValue = Math.min(newValue, maxAmount);

        setAmount(newValue);
    };

    const deleteItem = () => {
        if (!item || confirmOpenRef.current) return;

        confirmOpenRef.current = true;
        setConfirming(true);

        const furniTitle = LocalizeText(item.isWallItem ? `wallItem.name.${item.type}` : `roomItem.name.${item.type}`);

        showConfirm(
            localizeWithFallback(
                'inventory.delete.confirm_delete.info',
                `Delete ${amount} × ${furniTitle}?`,
                ['furniname', 'amount'],
                [furniTitle, amount.toString()]
            ),
            () => {
                SendMessageComposer(new DeleteItemMessageComposer(item.id, amount));
                onClose();
            },
            () => onClose(),
            null,
            null,
            localizeWithFallback('inventory.delete.confirm_delete.title', 'Delete furniture')
        );
    };

    useUiEvent<DeleteItemConfirmEvent>(DeleteItemConfirmEvent.DELETE_ITEM_CONFIRM, (event) => {
        setItem(event.item);
        // A stack over 1000 used to offer an amount the emulator refuses, while the window closed as if it was deleted.
        setMaxAmount(getDeletableAmount(event.amount));
        setAmount(1);
    });

    if (!item) return null;

    const furniTitle = LocalizeText(item.isWallItem ? `wallItem.name.${item.type}` : `roomItem.name.${item.type}`);

    // A phone gets a centred card with the same amount rule, confirm and packet.
    if (isHandheld)
        return (
            <HandheldInventoryFurnitureDeleteView
                amount={amount}
                confirming={confirming}
                extraData={item.extra.toString()}
                furniTitle={furniTitle}
                isWallItem={item.isWallItem}
                maxAmount={maxAmount}
                productClassId={item.type}
                title={localizeWithFallback('inventory.delete.confirm_delete.title', 'Delete furniture')}
                onAmountChange={updateAmount}
                onClose={onClose}
                onDelete={deleteItem}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView className="min-w-0 w-[min(340px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]" uniqueKey="inventory-delete">
                <OctaneCardHeaderView headerText={localizeWithFallback('inventory.delete.confirm_delete.title', 'Delete furniture')} onCloseClick={onClose} />
                <div className="bg-[#DFDFDF] p-2">
                    <div className="flex items-center gap-2">
                        <div className="shrink-0 w-16 h-16 bg-white rounded flex items-center justify-center">
                            <LayoutFurniImageView
                                extraData={item.extra.toString()}
                                productClassId={item.type}
                                productType={item.isWallItem ? ProductTypeEnum.WALL : ProductTypeEnum.FLOOR}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                            <span className="font-bold text-sm truncate">{furniTitle}</span>
                            <div className="flex items-center gap-1">
                                <FaCaretLeft className="cursor-pointer text-black fa-icon shrink-0" onClick={() => updateAmount((amount - 1).toString())} />
                                <OctaneInput
                                    className="w-12.25 text-center py-0.5!"
                                    type="number"
                                    min={1}
                                    max={maxAmount}
                                    value={amount}
                                    onChange={(event) => updateAmount(event.target.value)}
                                />
                                <FaCaretRight className="cursor-pointer text-black fa-icon shrink-0" onClick={() => updateAmount((amount + 1).toString())} />
                                <OctaneButton className="text-xs py-0.5 px-1 shrink-0" onClick={() => updateAmount(maxAmount.toString())}>
                                    {localizeWithFallback('inventory.delete.max_amount.button', 'Maximum')}
                                </OctaneButton>
                            </div>
                            <OctaneButton className="bg-danger! hover:bg-danger/80! w-full" disabled={confirming || amount > maxAmount} onClick={deleteItem}>
                                {localizeWithFallback('inventory.delete.confirm_delete.button', 'Delete')}
                            </OctaneButton>
                        </div>
                    </div>
                </div>
            </OctaneCardView>
        </NativeTextTree>
    );
};
