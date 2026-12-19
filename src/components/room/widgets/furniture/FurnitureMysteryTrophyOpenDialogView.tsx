import { OpenMysteryTrophyMessageComposer } from '@octane/renderer';
import { type FC, useState } from 'react';
import { LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import '../../../../css/room/FurniWindowsBAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldMysteryTrophyView } from './handheld/HandheldFurniConfirmViews';

interface FurnitureMysteryTrophyOpenDialogViewProps {
    objectId: number;
    onClose: () => void;
}

export const FurnitureMysteryTrophyOpenDialogView: FC<FurnitureMysteryTrophyOpenDialogViewProps> = (props) => {
    const { objectId = -1, onClose = null } = props;
    const [description, setDescription] = useState<string>('');
    const isHandheld = useIsHandheld();

    const onConfirm = () => {
        SendMessageComposer(new OpenMysteryTrophyMessageComposer(objectId, description));
        onClose();
    };

    if (objectId === -1) return null;

    if (isHandheld) {
        return (
            <HandheldMysteryTrophyView
                description={description}
                headline={LocalizeText('mysterytrophy.header.title')}
                text={LocalizeText('mysterytrophy.header.description')}
                title={localizeWithFallback('mysterytrophy.name.title', LocalizeText('mysterytrophy.header.title'))}
                onCancel={() => onClose()}
                onConfirm={onConfirm}
                onDescription={setDescription}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                isResizable={false}
                className="octane-mysterytrophy-dialog octane-furni-mysterytrophy min-w-0 w-[min(400px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]"
                theme="primary-slim"
            >
                <OctaneCardHeaderView
                    center
                    headerText={localizeWithFallback('mysterytrophy.name.title', LocalizeText('mysterytrophy.header.title'))}
                    onCloseClick={onClose}
                />
                <OctaneCardContentView>
                    <div className="flex mysterytrophy-dialog-top p-3">
                        <div className="mysterytrophy-image shrink-0"></div>
                        <div className="m-2 flex flex-col">
                            <Text className="mysterytrophy-text-big" variant="white">
                                {LocalizeText('mysterytrophy.header.title')}
                            </Text>
                            <Text className="octane-furni-mysterytrophy__description" variant="white">
                                {LocalizeText('mysterytrophy.header.description')}
                            </Text>
                        </div>
                    </div>
                    <div className="flex mysterytrophy-dialog-bottom p-2">
                        <div className="flex flex-col gap-1">
                            <div className="flex items-center bg-white rounded py-1 px-2 input-mysterytrophy-dialog">
                                <textarea
                                    className="min-h-[calc(1.5em+ .5rem+2px)] px-2 py-1 rounded-[.2rem] form-control-sm input-mysterytrophy"
                                    maxLength={200}
                                    value={description}
                                    onChange={(event) => setDescription(event.target.value)}
                                />
                                <div className="mysterytrophy-pencil-image shrink-0 small fa-icon"></div>
                            </div>
                            <div className="flex items-center mt-2 gap-5 justify-center">
                                <Text component={BaseButton} type="button" pointer className="text-decoration" onClick={() => onClose()}>
                                    {LocalizeText('cancel')}
                                </Text>
                                <Button variant="success" onClick={() => onConfirm()}>
                                    {LocalizeText('generic.ok')}
                                </Button>
                            </div>
                        </div>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
