import type { FC } from 'react';
import { LocalizeText } from '../../../../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../../api/handheld/handheldWindowFit';
import { Button, Column, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useRoom } from '../../../../../hooks';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { HandheldEffectBoxConfirmView } from '../handheld/HandheldFurniConfirmViews';

interface EffectBoxConfirmViewProps {
    objectId: number;
    onClose: () => void;
}

export const EffectBoxConfirmView: FC<EffectBoxConfirmViewProps> = (props) => {
    const { objectId = -1, onClose = null } = props;
    const { roomSession = null } = useRoom('roomSession');
    const isHandheld = useIsHandheld();

    const confirmUse = () => {
        roomSession.activateMultistateItem(objectId);

        onClose();
    };

    if (isHandheld) {
        return (
            <HandheldEffectBoxConfirmView
                cancelLabel={LocalizeText('generic.cancel')}
                confirmLabel={LocalizeText('generic.ok')}
                text={LocalizeText('effectbox.header.description')}
                title={LocalizeText('effectbox.header.title')}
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
                <OctaneCardHeaderView headerText={LocalizeText('effectbox.header.title')} onCloseClick={onClose} />
                <OctaneCardContentView center>
                    <div className="flex gap-2">
                        <Column justifyContent="between">
                            <Text>{LocalizeText('effectbox.header.description')}</Text>
                            <div className="flex items-center justify-between">
                                <Button variant="danger" onClick={onClose}>
                                    {LocalizeText('generic.cancel')}
                                </Button>
                                <Button variant="success" onClick={confirmUse}>
                                    {LocalizeText('generic.ok')}
                                </Button>
                            </div>
                        </Column>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
