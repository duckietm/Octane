import {
    AvatarFigurePartType,
    GetAvatarRenderManager,
    GetSessionDataManager,
    RedeemItemClothingComposer,
    RoomObjectCategory,
    UserFigureComposer
} from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { BuildPurchasableClothingFigure, GetFurnitureDataForRoomObject, LocalizeText, SendMessageComposer } from '../../../../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../../api/handheld/handheldWindowFit';
import { Button, Column, LayoutAvatarImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useAvatarEditor, useRoom } from '../../../../../hooks';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { HandheldPurchasableClothingConfirmView } from '../handheld/HandheldFurniConfirmViews';

interface PurchasableClothingConfirmViewProps {
    objectId: number;
    onClose: () => void;
}

const MODE_DEFAULT: number = -1;
const MODE_PURCHASABLE_CLOTHING: number = 0;
const NO_BOUND_FURNITURE: string[] = [];

export const PurchasableClothingConfirmView: FC<PurchasableClothingConfirmViewProps> = (props) => {
    const { objectId = -1, onClose = null } = props;
    const [mode, setMode] = useState(MODE_DEFAULT);
    const [gender, setGender] = useState<string>(AvatarFigurePartType.MALE);
    const [newFigure, setNewFigure] = useState<string>(null);
    const [furniName, setFurniName] = useState<string>(null);
    const { roomSession = null } = useRoom('roomSession');
    const { boundFurnitureNames = NO_BOUND_FURNITURE, wearClothingOnceBound = null } = useAvatarEditor('boundFurnitureNames', 'wearClothingOnceBound');
    const isHandheld = useIsHandheld();

    // As in the official client the look is saved only once the server confirms the furni is bound, so a failed
    // redeem never saves clothing the player does not own.
    const confirmUse = () => {
        SendMessageComposer(new RedeemItemClothingComposer(objectId));
        wearClothingOnceBound?.(furniName, newFigure, gender);

        onClose();
    };

    useEffect(() => {
        let mode = MODE_DEFAULT;

        const figure = GetSessionDataManager().figure;
        const gender = GetSessionDataManager().gender;
        const validSets: number[] = [];
        let className: string = null;

        if (roomSession && objectId >= 0) {
            const furniData = GetFurnitureDataForRoomObject(roomSession.roomId, objectId, RoomObjectCategory.FLOOR);

            className = furniData?.className ?? null;

            if (furniData?.customParams?.length) {
                const setIds = furniData.customParams
                    .split(',')
                    .map((part) => parseInt(part, 10))
                    .filter((id) => !Number.isNaN(id));

                for (const setId of setIds) {
                    if (GetAvatarRenderManager().isValidFigureSetForGender(setId, gender)) validSets.push(setId);
                }

                if (validSets.length) mode = MODE_PURCHASABLE_CLOTHING;
            }
        }

        if (mode === MODE_DEFAULT) {
            onClose();

            return;
        }

        const figureWithClothing = BuildPurchasableClothingFigure(figure, validSets);

        // Clothing the player already bound is simply put on, without the dialog.
        if (className && boundFurnitureNames.includes(className)) {
            SendMessageComposer(new UserFigureComposer(gender, figureWithClothing));
            onClose();

            return;
        }

        setGender(gender);
        setNewFigure(figureWithClothing);
        setFurniName(className);
        setMode(mode);
    }, [roomSession, objectId, onClose, boundFurnitureNames]);

    if (mode === MODE_DEFAULT) return null;

    if (isHandheld) {
        return (
            <HandheldPurchasableClothingConfirmView
                figure={newFigure}
                title={LocalizeText('useproduct.widget.title.bind_clothing')}
                onCancel={onClose}
                onConfirm={confirmUse}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                className="octane-use-product-confirmation"
            >
                <OctaneCardHeaderView headerText={LocalizeText('useproduct.widget.title.bind_clothing')} onCloseClick={onClose} />
                <OctaneCardContentView center>
                    <div className="octane-bind-clothing flex gap-2">
                        <div className="flex flex-col shrink-0">
                            <div className="mannequin-preview">
                                <LayoutAvatarImageView direction={2} figure={newFigure} />
                            </div>
                        </div>
                        {/* The texts wrap and the buttons go onto their own line when a language makes them wide: never a scrollbar. */}
                        <div className="octane-bind-clothing__body flex flex-col justify-between gap-2">
                            <Column gap={2}>
                                <Text>{LocalizeText('useproduct.widget.text.bind_clothing')}</Text>
                                <Text>{LocalizeText('useproduct.widget.info.bind_clothing')}</Text>
                            </Column>
                            <div className="octane-bind-clothing__actions flex items-center justify-between">
                                <Button variant="danger" onClick={onClose}>
                                    {LocalizeText('useproduct.widget.cancel')}
                                </Button>
                                <Button variant="success" onClick={confirmUse}>
                                    {LocalizeText('useproduct.widget.bind_clothing')}
                                </Button>
                            </div>
                        </div>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
