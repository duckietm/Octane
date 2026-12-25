import { CreateLinkEvent, GetExtendedProfileByNameMessageComposer, GetRoomEngine, RoomObjectCategory, RoomObjectOperationType } from '@octane/renderer';
import type { FC } from 'react';
import { attemptItemPlacement, CatalogPageName, LocalizeText, localizeWithFallback, ProductTypeEnum, SendMessageComposer } from '../../../../api';
import { getPresentOpenedMessage, isAccountRewardPresent } from '../../../../api/inventory/PresentCurrency';
import {
    Button,
    Column,
    LayoutCurrencyIcon,
    LayoutGiftTagView,
    LayoutImage,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardView,
    Text
} from '../../../../common';
import { useCatalogUiState, useFurniturePresentWidget, useInventoryFurni } from '../../../../hooks';
import '../../../../css/room/FurniWindowsBAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldGiftOpeningView } from './handheld/HandheldGiftOpeningView';

export const FurnitureGiftOpeningView: FC = () => {
    const {
        objectId = -1,
        classId = -1,
        itemType = null,
        text = null,
        isOwnerOfFurniture = false,
        senderName = null,
        senderFigure = null,
        trustedSender = false,
        placedItemId = -1,
        placedItemType = null,
        placedInRoom = false,
        imageUrl = null,
        isSpaces = false,
        openPresent = null,
        onClose = null
    } = useFurniturePresentWidget();
    const { groupItems = [] } = useInventoryFurni('groupItems');
    const { setGiftReceiver = null } = useCatalogUiState();
    const isHandheld = useIsHandheld();

    if (objectId === -1) return null;

    const place = (itemId: number) => {
        // The server names the item by its positive id; furni that came out of a gift is listed in the
        // inventory under the negated id (as AIR does), so either sign is the same item.
        const groupItem = groupItems.find((group) => group.getItemById(itemId) || group.getItemById(-itemId));

        if (groupItem) attemptItemPlacement(groupItem);

        onClose();
    };

    // AIR PresentFurniWidget: a present whose contents were put in the room can pick them up again.
    const putInInventory = () => {
        const category = placedItemType === ProductTypeEnum.WALL ? RoomObjectCategory.WALL : RoomObjectCategory.FLOOR;

        GetRoomEngine().processRoomObjectOperation(placedItemId, category, RoomObjectOperationType.OBJECT_PICKUP);
        onClose();
    };

    const giveGiftBack = () => {
        setGiftReceiver?.(senderName);
        CreateLinkEvent(`catalog/open/${CatalogPageName.GIFT_SHOP}`);
    };

    /** AIR: the sender's picture and name open the profile, asked for by name. */
    const openSenderProfile = senderName ? () => SendMessageComposer(new GetExtendedProfileByNameMessageComposer(senderName)) : null;
    const opened = getPresentOpenedMessage(itemType, text, isSpaces);
    const title = LocalizeText(senderName ? 'widget.furni.present.window.title_from' : 'widget.furni.present.window.title', ['name'], [senderName]);

    /** Club days and currency went straight to the account, a floor or wallpaper to the inventory: nothing to place. */
    const nothingToPlace = isAccountRewardPresent(itemType) || isSpaces;
    const currencyIcon = itemType === ProductTypeEnum.CURRENCY ? <LayoutCurrencyIcon className="octane-gift-currency-icon" type={classId} /> : null;

    if (isHandheld) {
        return (
            <HandheldGiftOpeningView
                nothingToPlace={nothingToPlace}
                icon={currencyIcon}
                imageUrl={imageUrl}
                isOwnerOfFurniture={isOwnerOfFurniture}
                opened={placedItemId > -1}
                placedInRoom={placedInRoom}
                senderFigure={senderFigure}
                senderName={senderName}
                openedMessage={opened.message}
                text={placedItemId > -1 ? opened.name : text}
                title={title}
                trustedSender={trustedSender}
                onClose={onClose}
                onGiveBack={giveGiftBack}
                onKeepInInventory={putInInventory}
                onOpen={openPresent}
                onPlace={() => place(placedItemId)}
                onSender={openSenderProfile}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                className="octane-gift-opening octane-furni-gift-opening"
                theme="primary-slim"
            >
                <OctaneCardHeaderView
                    headerText={LocalizeText(
                        senderName ? 'widget.furni.present.window.title_from' : 'widget.furni.present.window.title',
                        ['name'],
                        [senderName]
                    )}
                    onCloseClick={onClose}
                />
                <OctaneCardContentView>
                    {placedItemId === -1 && (
                        <Column overflow="hidden">
                            {/* AIR packagecard_new `warning`: staff gifts say so; any other gift warns about links in its message. */}
                            <div className={`octane-gift-banner ${trustedSender ? 'is-trusted' : 'is-untrusted'}`}>
                                {!trustedSender && <span className="octane-gift-banner__icon" />}
                                <span className="octane-gift-banner__text">
                                    {trustedSender
                                        ? localizeWithFallback('gift.trusted.banner.text', 'This gift was sent to you by a staff member.')
                                        : localizeWithFallback(
                                              'gift.untrusted.banner.text',
                                              'NEVER visit websites linked from gift messages. They are almost always scam sites that steal your account.'
                                          )}
                                </span>
                            </div>
                            <div className="flex justify-center items-center overflow-auto">
                                <LayoutGiftTagView figure={senderFigure} message={text} userName={senderName} onSenderClick={openSenderProfile} />
                            </div>
                            {isOwnerOfFurniture && (
                                <div className="flex gap-1">
                                    {senderName && (
                                        <Button fullWidth onClick={giveGiftBack}>
                                            {LocalizeText('widget.furni.present.give_gift', ['name'], [senderName])}
                                        </Button>
                                    )}
                                    <Button fullWidth variant="success" onClick={openPresent}>
                                        {LocalizeText('widget.furni.present.open_gift')}
                                    </Button>
                                </div>
                            )}
                        </Column>
                    )}
                    {placedItemId > -1 && (
                        <div className="flex gap-2 overflow-hidden">
                            <Column center className="p-2">
                                {currencyIcon ?? <LayoutImage imageUrl={imageUrl} />}
                            </Column>
                            <Column grow>
                                <Column center gap={1}>
                                    <Text wrap className="octane-furni-gift-opening__message">
                                        {opened.message}
                                    </Text>
                                    {opened.name && (
                                        <Text bold className="octane-furni-gift-opening__name">
                                            {opened.name}
                                        </Text>
                                    )}
                                </Column>
                                <Column grow gap={1}>
                                    {!nothingToPlace && (
                                        <div className="flex gap-1">
                                            {placedInRoom && (
                                                <Button fullWidth onClick={putInInventory}>
                                                    {LocalizeText('widget.furni.present.put_in_inventory')}
                                                </Button>
                                            )}
                                            <Button fullWidth variant="success" onClick={() => place(placedItemId)}>
                                                {LocalizeText(placedInRoom ? 'widget.furni.present.keep_in_room' : 'widget.furni.present.place_in_room')}
                                            </Button>
                                        </div>
                                    )}
                                    {!!senderName?.length && (
                                        <Button fullWidth onClick={giveGiftBack}>
                                            {LocalizeText('widget.furni.present.give_gift', ['name'], [senderName])}
                                        </Button>
                                    )}
                                </Column>
                            </Column>
                        </div>
                    )}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
