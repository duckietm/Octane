import type { CSSProperties, FC } from 'react';
import { ColorUtils } from '../../../../api';
import { DraggableWindow, DraggableWindowPosition } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { useFurnitureSpamWallPostItWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsAAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { getStickieMaxLength } from '../../../../api/room/stickieText';
import { localizeWithFallback } from '../../../../api/utils/localizeWithFallback';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldStickieView } from './handheld/HandheldStickieView';

// Must match PostItColor on the gameserver — YELLOW is the server-side default.
const STICKIE_COLORS = ['FF9C9C', 'FFC69C', 'FFFF33', '9CFF9C', '9CFFE8', '9CCEFF', 'C69CFF', 'FF9CFF'];
const DEFAULT_STICKIE_COLOR = 'FFFF33';

const getStickieColor = (color: string) => {
    if (STICKIE_COLORS.indexOf(color) === -1) color = DEFAULT_STICKIE_COLOR;

    return ColorUtils.makeColorHex(color);
};

export const FurnitureSpamWallPostItView: FC = () => {
    const {
        objectId = -1,
        color = '0',
        setColor = null,
        text = '',
        setText = null,
        canModify = false,
        onClose = null,
        discard = null
    } = useFurnitureSpamWallPostItWidget();
    const isHandheld = useIsHandheld();

    if (objectId === -1) return null;

    /** On a phone the note is a card; closing it posts the note and Delete throws it away, as on the desktop. */
    if (isHandheld) {
        return (
            <HandheldStickieView
                canModify={canModify}
                color={getStickieColor(color)}
                colors={STICKIE_COLORS}
                doneLabel={localizeWithFallback('octane.handheld.furni_dialogs.stickie.done', 'Stick it on')}
                mode="live"
                text={text}
                onClose={onClose}
                onColor={setColor}
                onText={setText}
                onTrash={discard}
            />
        );
    }

    return (
        <NativeTextTree>
            <DraggableWindow
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                handleSelector=".drag-handler"
                windowPosition={DraggableWindowPosition.TOP_LEFT}
            >
                <div className="octane-stickie stickie-plain" style={{ '--stickie-color': getStickieColor(color) } as CSSProperties}>
                    <div className="flex items-center stickie-header drag-handler">
                        <div className="flex items-center grow! h-full">
                            {canModify && (
                                <>
                                    <BaseButton type="button" className="octane-stickie-image stickie-trash header-trash" onClick={discard}></BaseButton>
                                    {STICKIE_COLORS.map((stickieColor) => {
                                        return (
                                            <BaseButton
                                                type="button"
                                                key={stickieColor}
                                                className="stickie-color ms-1"
                                                style={{ backgroundColor: ColorUtils.makeColorHex(stickieColor) }}
                                                onClick={() => setColor(stickieColor)}
                                            />
                                        );
                                    })}
                                </>
                            )}
                        </div>
                        <BaseButton type="button" className="flex items-center octane-stickie-image stickie-close header-close" onClick={onClose}></BaseButton>
                    </div>
                    <div className="stickie-context">
                        <textarea
                            autoFocus
                            className="context-text"
                            maxLength={getStickieMaxLength()}
                            tabIndex={0}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                        ></textarea>
                    </div>
                </div>
            </DraggableWindow>
        </NativeTextTree>
    );
};
