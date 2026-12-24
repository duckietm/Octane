import {
    AddLinkEventTracker,
    ExtendRentOrBuyoutFurniMessageComposer,
    ExtendRentOrBuyoutStripItemMessageComposer,
    FurniRentOrBuyoutOfferMessageEvent,
    GetRentOrBuyoutOfferMessageComposer,
    GetRoomEngine,
    GetSessionDataManager,
    type ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomObjectCategory
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useRef, useState } from 'react';
import { LocalizeText, localizeWithFallback, NotificationAlertType, SendMessageComposer } from '../../../../api';
import { Button, Column, LayoutCurrencyIcon, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { useMessageEvent, useNotificationActions, usePurse, useRoom } from '../../../../hooks';
import '../../../../css/room/FurniWindowsBAir.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useFurniWindowLifetime } from '../../../../hooks/rooms/widgets/furniture/useFurniWindowLifetime';

interface RentRequest {
    /** The furni in the room, or -1 for one in the inventory. */
    objectId: number;
    /** The furni in the inventory, or -1 for one in the room. */
    stripId: number;
    isWall: boolean;
    buyout: boolean;
    typeName: string;
    name: string;
}

interface RentOffer extends RentRequest {
    credits: number;
    points: number;
    pointsType: number;
}

/**
 * Opened by `rent-furni/extend|buyout/<objectId>/<category>` from the furni infostand and by
 * `rent-furni/extend|buyout/<itemId>/<S|I>/<type>` from the inventory.
 */
export const FurniRentConfirmView: FC = () => {
    const [offer, setOffer] = useState<RentOffer>(null);
    const pendingRef = useRef<RentRequest>(null);
    const { roomSession = null } = useRoom('roomSession');
    const { getCurrencyAmount = null } = usePurse('getCurrencyAmount');
    const { simpleAlert = null } = useNotificationActions();
    // A rental that ends while the confirm is open takes its furni out of the room; the server then ignores the
    // extension, so the window goes with the furni (and with the room).
    const closeOffer = useCallback(() => setOffer(null), []);
    useFurniWindowLifetime(offer?.objectId ?? -1, offer?.isWall ? RoomObjectCategory.WALL : RoomObjectCategory.FLOOR, closeOffer);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const [, mode, objectIdText, categoryText, typeText] = url.split('/');
                const objectId = parseInt(objectIdText, 10);
                const category = parseInt(categoryText, 10);

                if ((mode !== 'extend' && mode !== 'buyout') || !(objectId > 0)) return;

                if (categoryText === 'S' || categoryText === 'I') {
                    const isWallItem = categoryText === 'I';
                    const type = parseInt(typeText, 10);
                    const data = isWallItem ? GetSessionDataManager().getWallItemData(type) : GetSessionDataManager().getFloorItemData(type);

                    if (!data) return;

                    pendingRef.current = {
                        objectId: -1,
                        stripId: objectId,
                        isWall: isWallItem,
                        buyout: mode === 'buyout',
                        typeName: data.className,
                        name: data.name
                    };
                    SendMessageComposer(new GetRentOrBuyoutOfferMessageComposer(isWallItem, data.className, mode === 'buyout'));

                    return;
                }

                if (!roomSession) return;

                const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, objectId, category);

                if (!roomObject) return;

                const isWall = category === RoomObjectCategory.WALL;
                const furniData = isWall
                    ? GetSessionDataManager().getWallItemDataByName(roomObject.type)
                    : GetSessionDataManager().getFloorItemDataByName(roomObject.type);

                pendingRef.current = {
                    objectId,
                    stripId: -1,
                    isWall,
                    buyout: mode === 'buyout',
                    typeName: roomObject.type,
                    name: furniData?.name ?? roomObject.type
                };
                SendMessageComposer(new GetRentOrBuyoutOfferMessageComposer(isWall, roomObject.type, mode === 'buyout'));
            },
            eventUrlPrefix: 'rent-furni/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [roomSession]);

    useMessageEvent<FurniRentOrBuyoutOfferMessageEvent>(FurniRentOrBuyoutOfferMessageEvent, (event) => {
        const parser = event.getParser();
        const pending = pendingRef.current;

        if (!parser || !pending || parser.furniTypeName !== pending.typeName || parser.buyout !== pending.buyout) return;

        pendingRef.current = null;
        setOffer({ ...pending, credits: parser.priceInCredits, points: parser.priceInActivityPoints, pointsType: parser.activityPointType });
    });

    if (!offer) return null;

    const confirm = () => {
        const notEnoughCredits = offer.credits > 0 && getCurrencyAmount(-1) < offer.credits;
        const notEnoughPoints = offer.points > 0 && getCurrencyAmount(offer.pointsType) < offer.points;

        if (notEnoughCredits || notEnoughPoints) {
            simpleAlert(
                LocalizeText(
                    notEnoughCredits ? 'catalog.alert.notenough.credits.description' : `catalog.alert.notenough.activitypoints.description.${offer.pointsType}`
                ),
                NotificationAlertType.DEFAULT,
                null,
                null,
                LocalizeText('catalog.alert.notenough.title')
            );

            return;
        }

        if (offer.stripId > 0) SendMessageComposer(new ExtendRentOrBuyoutStripItemMessageComposer(offer.stripId, offer.buyout));
        else SendMessageComposer(new ExtendRentOrBuyoutFurniMessageComposer(offer.isWall, offer.objectId, offer.buyout));
        setOffer(null);
    };

    const title = offer.buyout
        ? localizeWithFallback('rent.confirmation.title.buyout', 'Confirm purchase')
        : localizeWithFallback('rent.confirmation.title.extend', 'Confirm Rentable extension');

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-widget-rent-confirm octane-furni-rent-confirm" theme="primary-slim">
                <OctaneCardHeaderView headerText={title} onCloseClick={() => setOffer(null)} />
                <OctaneCardContentView gap={2}>
                    <Text bold className="octane-furni-rent-confirm__name">
                        {offer.name}
                    </Text>
                    {!offer.buyout && (
                        <Text className="octane-furni-rent-confirm__description">
                            {localizeWithFallback('rent.confirmation.rental.description', 'You are about to rent the selected piece of furni for 7 more days:')}
                        </Text>
                    )}
                    <Column gap={1}>
                        {offer.credits > 0 && (
                            <div className="flex items-center gap-1">
                                <Text className="octane-furni-rent-confirm__price">{offer.credits}</Text>
                                <LayoutCurrencyIcon type={-1} />
                            </div>
                        )}
                        {offer.points > 0 && (
                            <div className="flex items-center gap-1">
                                <Text className="octane-furni-rent-confirm__price">{offer.points}</Text>
                                <LayoutCurrencyIcon type={offer.pointsType} />
                            </div>
                        )}
                    </Column>
                    <div className="flex gap-1 justify-end mt-auto">
                        <Button className="octane-furni-rent-confirm__cancel" variant="secondary" onClick={() => setOffer(null)}>
                            {localizeWithFallback('generic.cancel', 'Cancel')}
                        </Button>
                        <Button className="octane-furni-rent-confirm__ok" variant="success" onClick={confirm}>
                            {offer.buyout
                                ? localizeWithFallback('infostand.button.buyout', 'Buy-out')
                                : localizeWithFallback('infostand.button.extend', 'Extend')}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
