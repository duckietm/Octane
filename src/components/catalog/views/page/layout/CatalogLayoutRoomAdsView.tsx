import {
    GetRoomAdPurchaseInfoComposer,
    GetUserEventCatsMessageComposer,
    PurchaseRoomAdMessageComposer,
    RoomAdErrorEvent,
    RoomAdPurchaseInfoEvent,
    type RoomEntryData
} from '@octane/renderer';
import { type FC, useEffect, useId, useState } from 'react';
import {
    GetRoomSession,
    LocalizeText,
    localizeWithFallback,
    NotificationAlertType,
    ROOM_EVENT_DESCRIPTION_MAX_LENGTH,
    ROOM_EVENT_NAME_MAX_LENGTH,
    SendMessageComposer
} from '../../../../../api';
import { Button } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../../common/Select';
import { useCatalogUiState, useMessageEvent, useNavigatorData, useNotificationActions, useRoomPromote } from '../../../../../hooks';
import { OctaneInput } from '../../../../../layout';
import { CatalogConfirmedPurchaseView } from '../../CatalogConfirmedPurchaseView';
import { CatalogPriceDisplayWidgetView } from '../widgets/CatalogPriceDisplayWidgetView';
import type { CatalogLayoutProps } from './CatalogLayout.types';

/** AIR RoomAdsCatalogWidget: a shorter event name is refused. */
const MIN_NAME_LENGTH = 5;

const REFUSAL_FALLBACKS = {
    'roomad.alert.no.available.room': 'You have no rooms without an event.',
    'roomad.alert.name.empty': 'Give your event a name of at least 5 characters.'
};

export const CatalogLayoutRoomAdsView: FC<CatalogLayoutProps> = (props) => {
    const uid = useId();
    const { page = null } = props;
    const { simpleAlert = null } = useNotificationActions();
    const [eventName, setEventName] = useState<string>('');
    const [eventDesc, setEventDesc] = useState<string>('');
    const [roomId, setRoomId] = useState<number>(-1);
    const [extended, setExtended] = useState<boolean>(false);
    const [categoryId, setCategoryId] = useState<number>(1);
    // The server only accepts one of its event categories (navigator.eventcategories). The menu listed the room
    // categories instead, whose ids are a different set, so a purchase could be refused without a word.
    const { categories: roomCategories, eventCategories = null, navigatorData = null } = useNavigatorData();
    const categories = eventCategories?.length ? eventCategories.filter((category) => category.visible) : roomCategories;
    const { setIsVisible = null } = useCatalogUiState();
    const { promoteInformation, isExtended, setIsExtended } = useRoomPromote('promoteInformation', 'isExtended', 'setIsExtended');
    const promoteData = promoteInformation?.data ?? null;

    const [availableRooms, setAvailableRooms] = useState<RoomEntryData[]>([]);

    const [isPurchasing, setIsPurchasing] = useState(false);
    const offer = page?.offers?.[0] ?? null;

    useMessageEvent<RoomAdPurchaseInfoEvent>(RoomAdPurchaseInfoEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const rooms = parser.rooms ?? [];
        const currentRoomId = GetRoomSession()?.roomId ?? -1;

        setAvailableRooms(rooms);

        if (!extended) setRoomId((rooms.find((room) => room.roomId === currentRoomId) ?? rooms[0])?.roomId ?? -1);
    });

    /** The event started with filtered texts: the buyer reads what became of them, as the page closes on the purchase. */
    useMessageEvent<RoomAdErrorEvent>(RoomAdErrorEvent, (event) => {
        const parser = event.getParser();

        if (!parser || !isPurchasing) return;

        simpleAlert?.(
            `${localizeWithFallback('roomad.error.0.description', 'Forbidden words were filtered!')} "${parser.filteredText}"`,
            NotificationAlertType.DEFAULT,
            null,
            null,
            localizeWithFallback('roomad.error.title', 'Error')
        );
    });

    useEffect(() => {
        SendMessageComposer(new GetRoomAdPurchaseInfoComposer());
    }, []);

    useEffect(() => {
        if (isExtended && promoteData) {
            setRoomId(promoteData.flatId);
            setEventName(promoteData.eventName);
            setEventDesc(promoteData.eventDescription);
            setCategoryId(promoteData.categoryId);
            setExtended(isExtended);
            setIsExtended(false);
        }
    }, [isExtended, promoteData, setIsExtended]);

    const resetData = () => {
        setRoomId(-1);
        setEventName('');
        setEventDesc('');
        setCategoryId(1);
        setIsExtended(false);
        setIsVisible(false);
    };

    const purchaseAd = () => {
        if (isPurchasing) return;

        const refusal =
            roomId === -1
                ? 'roomad.alert.no.available.room'
                : eventName.length < MIN_NAME_LENGTH || eventName.startsWith(' ')
                  ? 'roomad.alert.name.empty'
                  : null;

        if (refusal) {
            simpleAlert?.(
                localizeWithFallback(refusal, REFUSAL_FALLBACKS[refusal]),
                NotificationAlertType.DEFAULT,
                null,
                null,
                localizeWithFallback('roomad.error.title', 'Error')
            );

            return;
        }

        // Without an offer the server has nothing to sell and answers nothing: say so instead of going quiet.
        if (!offer) {
            simpleAlert?.(
                localizeWithFallback('octane.catalog.roomads.no_offer', 'This page has no room event offer yet. Ask the hotel staff to add one.'),
                NotificationAlertType.DEFAULT,
                null,
                null,
                localizeWithFallback('catalog.alert.purchaseerror.title', 'Purchase failed')
            );

            return;
        }

        setIsPurchasing(true);
    };

    useEffect(() => {
        SendMessageComposer(new GetUserEventCatsMessageComposer());
    }, []);

    // The menu always shows a category that can be chosen: the first one, when the current id is not on the list.
    useEffect(() => {
        if (!categories?.length || categories.some((category) => category.id === categoryId)) return;

        setCategoryId(categories[0].id);
    }, [categories, categoryId]);

    const extendedRoom = extended && roomId > -1 && !availableRooms.some((room) => room.roomId === roomId);
    const guestRoom = navigatorData?.enteredGuestRoom ?? null;
    const extendedRoomName = guestRoom?.roomId === roomId ? guestRoom.roomName : eventName;

    // AIR layout_roomads_xml, in AIR's order but stretched over the whole catalog page: the text (u_headline_small),
    // the category menu, the name box, the description box (takes the free height), the room menu, then the price
    // and the purchase button.
    return (
        <NativeTextTree>
            <div className="octane-catalog-air-roomads">
                <div className="octane-catalog-air-roomads__text">{LocalizeText('roomad.catalog_text', ['duration'], ['120'])}</div>
                <div className="octane-catalog-air-roomads__categories">
                    <Select
                        aria-label={LocalizeText('navigator.category')}
                        className="form-select form-select-sm"
                        disabled={extended}
                        value={categoryId}
                        onChange={(event) => setCategoryId(parseInt(event.target.value, 10))}
                    >
                        {categories?.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {localizeWithFallback(cat.name, cat.name)}
                            </option>
                        ))}
                    </Select>
                </div>
                <label className="octane-catalog-air-roomads__label is-name" htmlFor={`${uid}-octane-roomad-name`}>
                    {LocalizeText('roomad.catalog_name')}
                </label>
                <div className="octane-catalog-air-roomads__name">
                    <OctaneInput
                        id={`${uid}-octane-roomad-name`}
                        maxLength={ROOM_EVENT_NAME_MAX_LENGTH}
                        readOnly={extended}
                        value={eventName}
                        onChange={(event) => setEventName(event.target.value)}
                    />
                </div>
                <label className="octane-catalog-air-roomads__label is-description" htmlFor={`${uid}-octane-roomad-description`}>
                    {LocalizeText('roomad.catalog_description')}
                </label>
                <textarea
                    id={`${uid}-octane-roomad-description`}
                    className="octane-catalog-air-roomads__description"
                    maxLength={ROOM_EVENT_DESCRIPTION_MAX_LENGTH}
                    readOnly={extended}
                    value={eventDesc}
                    onChange={(event) => setEventDesc(event.target.value)}
                />
                <span className="octane-catalog-air-roomads__label is-room">{LocalizeText('roomad.catalog_roomname')}</span>
                <div className="octane-catalog-air-roomads__rooms">
                    <Select
                        aria-label={LocalizeText('roomad.catalog_roomname')}
                        className="form-select form-select-sm"
                        disabled={extended}
                        value={roomId}
                        onChange={(event) => setRoomId(parseInt(event.target.value, 10))}
                    >
                        <option disabled value={-1}>
                            {availableRooms.length || extended
                                ? LocalizeText('roomad.catalog_roomname')
                                : localizeWithFallback('roomad.no.available.room', 'No rooms available')}
                        </option>
                        {extendedRoom && <option value={roomId}>{extendedRoomName}</option>}
                        {availableRooms?.map((room) => (
                            <option key={room.roomId} value={room.roomId}>
                                {room.roomName}
                            </option>
                        ))}
                    </Select>
                </div>
                {!!offer && (
                    <div className="octane-catalog-air-roomads__price">
                        <CatalogPriceDisplayWidgetView offer={offer} />
                    </div>
                )}
                <div className="octane-catalog-air-roomads__purchase">
                    <Button disabled={isPurchasing} variant="success" onClick={purchaseAd}>
                        {extended ? LocalizeText('roomad.extend.event') : LocalizeText('buy')}
                    </Button>
                </div>
                {isPurchasing && offer && (
                    <CatalogConfirmedPurchaseView
                        offer={offer}
                        onOutcome={(outcome) => {
                            setIsPurchasing(false);

                            if (outcome === 'bought') resetData();
                        }}
                        onSend={() =>
                            SendMessageComposer(
                                new PurchaseRoomAdMessageComposer(page.pageId, offer.offerId, roomId, eventName, extended, eventDesc, categoryId)
                            )
                        }
                    />
                )}
            </div>
        </NativeTextTree>
    );
};
