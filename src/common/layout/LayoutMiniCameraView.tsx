import { GetRoomEngine, type OctaneRectangle, type OctaneTexture } from '@octane/renderer';
import { type FC, useEffect, useRef, useState } from 'react';
import { blitRoomCanvasToViewfinder, getViewfinderRoomFrame, LocalizeText, PlaySound, SoundNames } from '../../api';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { BaseButton } from '../BaseButton';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../card';
import { HandheldMiniCameraView } from './HandheldMiniCameraView';

interface LayoutMiniCameraViewProps {
    roomId: number;
    // The frame is the viewfinder rectangle the picture was taken from (the AIR scene is captured from it).
    textureReceiver: (texture: OctaneTexture, frame?: InstanceType<typeof OctaneRectangle>) => Promise<void>;
    onClose: () => void;
    isSaving?: boolean;
}

export const LayoutMiniCameraView: FC<LayoutMiniCameraViewProps> = (props) => {
    const { roomId = -1, textureReceiver = null, onClose = null, isSaving = false } = props;
    const elementRef = useRef<HTMLCanvasElement>(null);
    const [isCapturing, setIsCapturing] = useState(false);
    const isHandheld = useIsHandheld();

    useEffect(() => {
        if (isHandheld) return;

        let frame = 0;
        const tick = (now: number) => {
            blitRoomCanvasToViewfinder(elementRef.current, 110, 110, 1000 / 24, now);
            frame = window.requestAnimationFrame(tick);
        };

        frame = window.requestAnimationFrame(tick);

        return () => window.cancelAnimationFrame(frame);
    }, [isHandheld]);

    const takePicture = async () => {
        if (isCapturing || isSaving) return;

        const frame = getViewfinderRoomFrame(elementRef.current, 110, 110);

        if (!frame) return;

        setIsCapturing(true);
        PlaySound(SoundNames.CAMERA_SHUTTER);

        try {
            await textureReceiver(GetRoomEngine().createTextureFromRoom(roomId, 1, frame), frame);
        } finally {
            setIsCapturing(false);
        }
    };

    const isBusy = isCapturing || isSaving;

    if (isHandheld) return <HandheldMiniCameraView isBusy={isBusy} viewfinderRef={elementRef} onClose={onClose} onShutter={takePicture} />;

    return (
        <OctaneCardView
            className="octane-room-thumbnail-camera"
            role="dialog"
            aria-label={LocalizeText('navigator.thumbnail.camera.title')}
            frameStyle={3}
            isResizable={false}
        >
            <OctaneCardHeaderView headerText={LocalizeText('navigator.thumbnail.camera.title')} onCloseClick={() => !isBusy && onClose()} />
            <OctaneCardContentView className="octane-room-thumbnail-camera__content" aria-busy={isBusy}>
                <div className="octane-room-thumbnail-camera__viewfinder">
                    <canvas ref={elementRef} className="octane-camera-viewfinder" width={110} height={110} />
                </div>
                <div className="octane-room-thumbnail-camera__buttons">
                    <BaseButton type="button" disabled={isBusy} onClick={onClose}>
                        {LocalizeText('navigator.thumbnail.camera.title.cancel')}
                    </BaseButton>
                    <BaseButton type="button" disabled={isBusy} onClick={takePicture}>
                        {LocalizeText('navigator.thumbnail.camera.title.capture')}
                    </BaseButton>
                </div>
            </OctaneCardContentView>
        </OctaneCardView>
    );
};
