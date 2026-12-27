import type { FC, RefObject } from 'react';
import { LocalizeText } from '../../api';
import { BaseButton } from '../BaseButton';
import { DraggableWindow } from '../draggable-window';
import { NativeTextTree } from '../native-text/NativeTextTree';

interface HandheldMiniCameraViewProps {
    /** Marks the place of the picture: the room is captured from where it lies on screen. */
    viewfinderRef: RefObject<HTMLCanvasElement>;
    isBusy: boolean;
    onClose: () => void;
    onShutter: () => void;
}

/**
 * The room thumbnail camera on a phone: the layer of the phone camera (HandheldCamera.css) with a clear 110 px frame over
 * the room itself. The room is seen through it, not copied into it, and a finger dragged inside it moves the room.
 */
export const HandheldMiniCameraView: FC<HandheldMiniCameraViewProps> = ({ viewfinderRef, isBusy, onClose, onShutter }) => (
    <NativeTextTree>
        <DraggableWindow handheldSheet uniqueKey="room-thumbnail-camera">
            <div aria-busy={isBusy} aria-label={LocalizeText('navigator.thumbnail.camera.title')} className="octane-handheld-camera is-thumbnail" role="dialog">
                <header className="octane-handheld-camera__top">
                    <span aria-hidden="true" className="octane-handheld-camera__mark octane-icon icon-camera-small" />
                    <span className="octane-handheld-camera__title">{LocalizeText('navigator.thumbnail.camera.title')}</span>
                    <BaseButton
                        aria-label={LocalizeText('navigator.thumbnail.camera.title.cancel')}
                        className="octane-handheld-camera__round is-close"
                        disabled={isBusy}
                        onClick={onClose}
                    >
                        <svg aria-hidden="true" viewBox="0 0 16 16">
                            <path d="M4 4 L12 12 M12 4 L4 12" />
                        </svg>
                    </BaseButton>
                </header>
                <div className="octane-handheld-camera__stage">
                    <div aria-hidden="true" className="octane-handheld-camera__shade is-top" />
                    <div aria-hidden="true" className="octane-handheld-camera__shade is-left" />
                    <div className="octane-handheld-camera__frame">
                        {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas takes no focus without a tabindex; the rule counts the tag as focusable */}
                        <canvas ref={viewfinderRef} aria-hidden="true" className="octane-handheld-camera__place" height={110} width={110} />
                        <span aria-hidden="true" className="octane-handheld-camera__corners" />
                    </div>
                    <div aria-hidden="true" className="octane-handheld-camera__shade is-right" />
                    <div aria-hidden="true" className="octane-handheld-camera__shade is-bottom" />
                </div>
                <div className="octane-handheld-camera__actions">
                    <span className="octane-handheld-camera__side is-start" />
                    <BaseButton
                        aria-label={LocalizeText('navigator.thumbnail.camera.title.capture')}
                        className="octane-handheld-camera__shutter"
                        disabled={isBusy}
                        onClick={onShutter}
                    >
                        <span aria-hidden="true" className="octane-handheld-camera__shutter-core" />
                    </BaseButton>
                    <span className="octane-handheld-camera__side is-end" />
                </div>
            </div>
        </DraggableWindow>
    </NativeTextTree>
);
