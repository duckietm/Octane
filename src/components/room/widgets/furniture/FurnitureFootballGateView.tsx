import { AvatarFigurePartType, CreateLinkEvent } from '@octane/renderer';
import { FC } from 'react';
import { LocalizeText } from '../../../../api';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { useFurnitureFootballGateWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsCAir.css';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldFootballGateView } from './handheld/HandheldFurniConfirmViews';
import femaleIcon from '../../../../assets/images/avatareditor/female-icon.png';
import maleIcon from '../../../../assets/images/avatareditor/male-icon.png';

export const FurnitureFootballGateView: FC<{}> = (props) => {
    const { objectId = -1, setObjectId = null, onClose = null } = useFurnitureFootballGateWidget();
    const isHandheld = useIsHandheld();

    const onGender = (gender: string) => {
        CreateLinkEvent(`avatar-editor/show/${gender}/${objectId}`);
        setObjectId(-1);
    };

    if (objectId === -1) return null;

    if (isHandheld) {
        return (
            <HandheldFootballGateView
                info={LocalizeText('widget.furni.clothingchange.gender.info')}
                options={[
                    { id: AvatarFigurePartType.MALE, label: LocalizeText('widget.furni.clothingchange.gender.male'), icon: maleIcon },
                    { id: AvatarFigurePartType.FEMALE, label: LocalizeText('widget.furni.clothingchange.gender.female'), icon: femaleIcon }
                ]}
                title={LocalizeText('widget.furni.clothingchange.gender.title')}
                onClose={onClose}
                onPick={onGender}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE} className="octane-football-gate w-[300px]" theme="primary-slim" uniqueKey="football-gate">
                <OctaneCardHeaderView headerText={LocalizeText('widget.furni.clothingchange.gender.title')} onCloseClick={onClose} />
                <OctaneCardContentView>
                    <div className="flex justify-center w-full">
                        <Text>{LocalizeText('widget.furni.clothingchange.gender.info')}</Text>
                    </div>
                    <div className="flex justify-between gap-2 px-2 mt-4">
                        <Button onClick={(event) => onGender(AvatarFigurePartType.MALE)}>
                            {LocalizeText('widget.furni.clothingchange.gender.male')}
                        </Button>
                        <Button onClick={(event) => onGender(AvatarFigurePartType.FEMALE)}>
                            {LocalizeText('widget.furni.clothingchange.gender.female')}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
