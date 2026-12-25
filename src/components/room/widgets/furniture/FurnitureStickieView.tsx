import { type CSSProperties, type FC, useEffect, useState } from 'react';
import { ColorUtils } from '../../../../api';
import { DraggableWindow, DraggableWindowPosition } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { useFurnitureStickieWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsAAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { getStickieMaxLength } from '../../../../api/room/stickieText';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldStickieView } from './handheld/HandheldStickieView';

// Must match PostItColor on the gameserver — YELLOW is the server-side default.
const STICKIE_COLORS = ['FF9C9C', 'FFC69C', 'FFFF33', '9CFF9C', '9CFFE8', '9CCEFF', 'C69CFF', 'FF9CFF'];
const DEFAULT_STICKIE_COLOR = 'FFFF33';

const STICKIE_TYPES = ['post_it_shakesp', 'post_it_dreams', 'post_it_xmas', 'post_it_vd', 'post.it.vd', 'post_it_juninas'];
const STICKIE_TYPE_NAMES = ['shakesp', 'dreams', 'christmas', 'heart', 'heart', 'juninas'];

const isThemedStickie = (type: string) => STICKIE_TYPES.indexOf(type) > -1;

const getStickieColor = (color: string) => {
    if (STICKIE_COLORS.indexOf(color) === -1) color = DEFAULT_STICKIE_COLOR;

    return ColorUtils.makeColorHex(color);
};

const getStickieTypeName = (type: string) => STICKIE_TYPE_NAMES[STICKIE_TYPES.indexOf(type)];

export const FurnitureStickieView: FC = () => {
    const {
        objectId = -1,
        color = '0',
        text = '',
        type = '',
        canModify = false,
        canWrite = false,
        updateColor = null,
        updateText = null,
        trash = null,
        onClose = null
    } = useFurnitureStickieWidget();
    const [isEditing, setIsEditing] = useState(false);
    const isHandheld = useIsHandheld();

    useEffect(() => {
        setIsEditing(false);
    }, [objectId, color, text, type]);

    if (objectId === -1) return null;

    const isThemed = isThemedStickie(type);

    if (isHandheld) {
        return (
            <HandheldStickieView
                key={`${objectId}-${color}-${text}-${type}`}
                canModify={canModify}
                canWrite={canWrite}
                color={getStickieColor(color)}
                colors={isThemed ? [] : STICKIE_COLORS}
                mode="commit"
                text={text}
                themeName={isThemed ? getStickieTypeName(type) : null}
                onClose={onClose}
                onColor={updateColor}
                onText={updateText}
                onTrash={trash}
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
                <div
                    className={`octane-stickie ${isThemed ? `octane-stickie-image stickie-${getStickieTypeName(type)}` : 'stickie-plain'}`}
                    style={isThemed ? undefined : ({ '--stickie-color': getStickieColor(color) } as CSSProperties)}
                >
                    <div className="flex items-center stickie-header drag-handler">
                        <div className="flex items-center grow! h-full">
                            {canModify && (
                                <>
                                    <BaseButton type="button" className="octane-stickie-image stickie-trash header-trash" onClick={trash}></BaseButton>
                                    {!isThemed &&
                                        STICKIE_COLORS.map((stickieColor) => {
                                            return (
                                                <BaseButton
                                                    type="button"
                                                    key={stickieColor}
                                                    className="stickie-color ms-1"
                                                    style={{ backgroundColor: ColorUtils.makeColorHex(stickieColor) }}
                                                    onClick={() => updateColor(stickieColor)}
                                                />
                                            );
                                        })}
                                </>
                            )}
                        </div>
                        <BaseButton type="button" className="flex items-center octane-stickie-image stickie-close header-close" onClick={onClose}></BaseButton>
                    </div>
                    <div className="stickie-context">
                        {!isEditing || !canWrite ? (
                            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a click on the note's text turns it into the text field; the note has no other control to put it on
                            <div className="context-text" onClick={() => canWrite && setIsEditing(true)}>
                                {text}
                            </div>
                        ) : (
                            <textarea
                                autoFocus
                                className="context-text"
                                defaultValue={text}
                                maxLength={getStickieMaxLength()}
                                tabIndex={0}
                                onBlur={(event) => updateText(event.target.value)}
                            ></textarea>
                        )}
                    </div>
                </div>
            </DraggableWindow>
        </NativeTextTree>
    );
};
