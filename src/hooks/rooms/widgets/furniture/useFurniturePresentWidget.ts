import {
    GetRoomEngine,
    GetSessionDataManager,
    type IFurnitureData,
    type IGetImageListener,
    PetFigureData,
    RoomEngineTriggerWidgetEvent,
    RoomObjectCategory,
    RoomObjectVariable,
    RoomSessionPresentEvent,
    Vector3d
} from '@octane/renderer';
import { useRef, useState } from 'react';
import { IsOwnerOfFurniture, LocalizeText, ProductTypeEnum } from '../../../../api';
import { getPresentCurrencyName } from '../../../../api/inventory/PresentCurrency';
import packageCardFloor from '../../../../assets/images/room-widgets/present-widget/packagecard-icon-floor.png';
import packageCardClub from '../../../../assets/images/room-widgets/present-widget/packagecard-icon-hc.png';
import packageCardLandscape from '../../../../assets/images/room-widgets/present-widget/packagecard-icon-landscape.png';
import packageCardWallpaper from '../../../../assets/images/room-widgets/present-widget/packagecard-icon-wallpaper.png';
import { useOctaneEvent } from '../../../events';
import { useFurniRemovedEvent } from '../../engine';
import { useRoom } from '../../useRoom';

const FLOOR: string = 'floor';
const WALLPAPER: string = 'wallpaper';
const LANDSCAPE: string = 'landscape';
const POSTER: string = 'poster';
/** AIR `PresentFurniWidget.showCustomIcon`: a floor, wallpaper or landscape has no furni picture of its own. */
const SPACES_ICONS: Record<string, string> = { [FLOOR]: packageCardFloor, [WALLPAPER]: packageCardWallpaper, [LANDSCAPE]: packageCardLandscape };

const OPEN_RETRY_MS = 10_000;

const useFurniturePresentWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [classId, setClassId] = useState(-1);
    const [itemType, setItemType] = useState<string>(null);
    const [text, setText] = useState<string>(null);
    const [isOwnerOfFurniture, setIsOwnerOfFurniture] = useState(false);
    const [senderName, setSenderName] = useState<string>(null);
    const [senderFigure, setSenderFigure] = useState<string>(null);
    // AIR `furniture_trusted_sender`: staff or the hotel sent the gift. Any other gift gets the scam warning.
    const [trustedSender, setTrustedSender] = useState(false);
    const [placedItemId, setPlacedItemId] = useState(-1);
    const [placedItemType, setPlacedItemType] = useState<string>(null);
    const [placedInRoom, setPlacedInRoom] = useState(false);
    const [imageUrl, setImageUrl] = useState<string>(null);
    const [isSpaces, setIsSpaces] = useState(false);
    const { roomSession = null } = useRoom('roomSession');
    // Official `PresentFurniWidget` only shows the contents of the present it is opening itself, so the
    // `PresentOpened` answer to an Ecotron box (the same packet) stays with the Ecotron card.
    const openingRef = useRef(false);
    const openedAtRef = useRef(0);
    // The present whose image is awaited: an image for an earlier present that arrives late is dropped.
    const imageRequestRef = useRef(0);

    const onClose = () => {
        openingRef.current = false;
        imageRequestRef.current++;
        setObjectId(-1);
        setClassId(-1);
        setItemType(null);
        setText(null);
        setIsOwnerOfFurniture(false);
        setSenderName(null);
        setSenderFigure(null);
        setTrustedSender(false);
        setPlacedItemId(-1);
        setPlacedItemType(null);
        setPlacedInRoom(false);
        setImageUrl(null);
        setIsSpaces(false);
    };

    const openPresent = () => {
        if (objectId === -1 || (openingRef.current && Date.now() - openedAtRef.current < OPEN_RETRY_MS)) return;

        openingRef.current = true;
        openedAtRef.current = Date.now();
        roomSession.openGift(objectId);

        GetRoomEngine().changeObjectModelData(
            GetRoomEngine().activeRoomId,
            objectId,
            RoomObjectCategory.FLOOR,
            RoomObjectVariable.FURNITURE_DISABLE_PICKING_ANIMATION,
            1
        );
    };

    // One listener per present: it keeps the request it was made for, so an image that arrives after the next
    // present was opened (its asset still downloading) is dropped instead of replacing that present's picture.
    const createImageListener = (request: number): IGetImageListener => ({
        imageReady: (result) => {
            void (async () => {
                const image = await result.getImage();

                if (image && request === imageRequestRef.current) setImageUrl(image.src);
            })();
        },
        imageFailed: () => {
            // no-op
        }
    });

    useOctaneEvent<RoomSessionPresentEvent>(RoomSessionPresentEvent.RSPE_PRESENT_OPENED, (event) => {
        if (!openingRef.current) return;

        openingRef.current = false;
        const imageRequest = ++imageRequestRef.current;
        const imageListener = createImageListener(imageRequest);

        let furniData: IFurnitureData = null;

        if (event.itemType === ProductTypeEnum.FLOOR) {
            furniData = GetSessionDataManager().getFloorItemData(event.classId);
        } else if (event.itemType === ProductTypeEnum.WALL) {
            furniData = GetSessionDataManager().getWallItemData(event.classId);
        }

        let isOwnerOfFurni = false;

        if (event.placedInRoom) {
            const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, event.placedItemId, RoomObjectCategory.FLOOR);

            if (roomObject) isOwnerOfFurni = IsOwnerOfFurniture(roomObject);
        }

        switch (event.itemType) {
            case ProductTypeEnum.WALL: {
                if (furniData) {
                    switch (furniData.className) {
                        case FLOOR:
                        case LANDSCAPE:
                        case WALLPAPER: {
                            let message = null;

                            if (furniData.className === FLOOR) {
                                message = LocalizeText('inventory.furni.item.floor.name');
                            } else if (furniData.className === LANDSCAPE) {
                                message = LocalizeText('inventory.furni.item.landscape.name');
                            } else {
                                message = LocalizeText('inventory.furni.item.wallpaper.name');
                            }

                            setText(message);
                            setImageUrl(SPACES_ICONS[furniData.className]);
                            break;
                        }
                        case POSTER: {
                            const productCode = event.productCode;

                            let extras: string = null;

                            if (productCode.indexOf('poster') === 0) extras = productCode.replace('poster', '');

                            const productData = GetSessionDataManager().getProductData(productCode);

                            let name: string = null;

                            if (productData) name = productData.name;
                            else if (furniData) name = furniData.name;

                            setText(name);
                            setImageUrl(GetRoomEngine().getFurnitureWallIconUrl(event.classId, extras));

                            break;
                        }
                        default: {
                            setText(furniData?.name || null);
                            setImageUrl(GetRoomEngine().getFurnitureWallIconUrl(event.classId));
                            break;
                        }
                    }
                }

                break;
            }
            case ProductTypeEnum.CURRENCY:
                // Credits or duckets went straight to the purse; the view draws the currency's icon by its type.
                setText(getPresentCurrencyName(event.productCode, event.classId, event.amount));
                break;
            case ProductTypeEnum.HABBO_CLUB:
                setText(LocalizeText('widget.furni.present.hc'));
                setImageUrl(packageCardClub);
                break;
            default: {
                if (event.placedItemType === ProductTypeEnum.PET) {
                    const petfigureString = event.petFigureString;

                    if (petfigureString?.length) {
                        const petFigureData = new PetFigureData(petfigureString);

                        void (async () => {
                            const petImage = GetRoomEngine().getRoomObjectPetImage(
                                petFigureData.typeId,
                                petFigureData.paletteId,
                                petFigureData.color,
                                new Vector3d(90),
                                64,
                                imageListener,
                                true,
                                0,
                                petFigureData.customParts
                            );

                            // getImage can resolve null; it threw here before the widget was reset.
                            const image = petImage ? await petImage.getImage() : null;
                            if (image && imageRequest === imageRequestRef.current) setImageUrl(image.src);
                        })();
                    }
                } else {
                    void (async () => {
                        const furniImage = GetRoomEngine().getFurnitureFloorImage(event.classId, new Vector3d(90), 64, imageListener);

                        const image = furniImage ? await furniImage.getImage() : null;
                        if (image && imageRequest === imageRequestRef.current) setImageUrl(image.src);
                    })();
                }

                const productData = GetSessionDataManager().getProductData(event.productCode);

                // A class missing from the furnidata (a known state after bulk imports) threw and left the widget open.
                setText(productData?.name || furniData?.name || null);
                break;
            }
        }

        setObjectId(0);
        setIsSpaces(event.itemType === ProductTypeEnum.WALL && !!furniData?.className && furniData.className in SPACES_ICONS);
        setClassId(event.classId);
        setItemType(event.itemType);
        setIsOwnerOfFurniture(isOwnerOfFurni);
        setPlacedItemId(event.placedItemId);
        setPlacedItemType(event.placedItemType);
        setPlacedInRoom(event.placedInRoom);
    });

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_PRESENT, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return null;

        onClose();

        setObjectId(event.objectId);
        setClassId(-1);
        setText(roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_DATA) || '');
        setIsOwnerOfFurniture(IsOwnerOfFurniture(roomObject));
        setSenderName(roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_PURCHASER_NAME) || null);
        setSenderFigure(roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_PURCHASER_FIGURE) || null);
        setTrustedSender(roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_TRUSTED_SENDER) === 1);
    });

    useFurniRemovedEvent(objectId !== -1, (event) => {
        if (event.id === objectId) {
            // The server may remove the opened present before its `PresentOpened` arrives; keep waiting for it.
            const wasOpening = openingRef.current;

            onClose();
            openingRef.current = wasOpening;
        }

        if (event.id === placedItemId) {
            if (placedInRoom) setPlacedInRoom(false);
        }
    });

    return {
        objectId,
        classId,
        itemType,
        text,
        isOwnerOfFurniture,
        senderName,
        senderFigure,
        trustedSender,
        placedItemId,
        placedItemType,
        placedInRoom,
        imageUrl,
        isSpaces,
        openPresent,
        onClose
    };
};

export const useFurniturePresentWidget = useFurniturePresentWidgetState;
