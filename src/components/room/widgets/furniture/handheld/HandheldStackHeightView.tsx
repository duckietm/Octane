import type { FC } from 'react';
import { FaCaretDown, FaCaretUp } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { NumberInput } from '../../../../../common/NumberInput';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { HandheldFurniButton, HandheldFurniCheckRow, HandheldFurniSlider, HandheldFurniToolPanel } from './HandheldFurniWidgetParts';

export interface HandheldStackHeightViewProps {
    title: string;
    text: string;
    height: number;
    maxHeight: number;
    /** How far the slider goes; a higher tile is typed. */
    sliderMax: number;
    /** What the field shows while it is typed in (the desktop's own draft). */
    fieldValue: string;
    isWalkTile: boolean;
    multiWalk: boolean;
    onHeight: (value: number) => void;
    onField: (value: string) => void;
    /** To the next stack height below (true) or above (false), as the desktop's arrows. */
    onMoveAdjacent: (down: boolean) => void;
    onAboveStack: () => void;
    onFloorLevel: () => void;
    onMultiWalk: (enabled: boolean) => void;
    onClose: () => void;
}

/**
 * The stack height helper on a phone, in the look of the build height panel: a low glass panel over the toolbar strip
 * (at the right edge on its side). Move down, the height typed at 16 px and move up as one row of finger-sized keys, the
 * slider with a big knob under it, the multi-walk row for a walk tile, and "above stack" / "floor level" pinned below.
 */
export const HandheldStackHeightView: FC<HandheldStackHeightViewProps> = ({
    title,
    text,
    height,
    maxHeight,
    sliderMax,
    fieldValue,
    isWalkTile,
    multiWalk,
    onHeight,
    onField,
    onMoveAdjacent,
    onAboveStack,
    onFloorLevel,
    onMultiWalk,
    onClose
}) => {
    const moveDown = localizeWithFallback('widget.custom.height.move_down', 'Move down');
    const moveUp = localizeWithFallback('widget.custom.height.move_up', 'Move up');

    return (
        <NativeTextTree>
            <HandheldFurniToolPanel
                actions={
                    <>
                        <HandheldFurniButton onClick={onAboveStack}>{LocalizeText('furniture.above.stack')}</HandheldFurniButton>
                        <HandheldFurniButton onClick={onFloorLevel}>{LocalizeText('furniture.floor.level')}</HandheldFurniButton>
                    </>
                }
                picture={<span aria-hidden="true" className="octane-handheld-fw__stack" />}
                subtitle={text}
                title={title}
                tool="stack-height"
                onClose={onClose}
            >
                <div className="octane-handheld-fw__stepper">
                    <BaseButton aria-label={moveDown} className="octane-handheld-fw__key" onClick={() => onMoveAdjacent(true)}>
                        <FaCaretDown aria-hidden="true" />
                    </BaseButton>
                    <NumberInput
                        aria-label={title}
                        className="octane-handheld-fw__field"
                        max={maxHeight}
                        min={0}
                        steppers={false}
                        value={fieldValue}
                        onChange={(event) => onField(event.target.value)}
                    />
                    <BaseButton aria-label={moveUp} className="octane-handheld-fw__key" data-step="up" onClick={() => onMoveAdjacent(false)}>
                        <FaCaretUp aria-hidden="true" />
                    </BaseButton>
                </div>
                <HandheldFurniSlider
                    label={localizeWithFallback('octane.handheld.furni_widgets.height', 'Height')}
                    max={sliderMax}
                    min={0}
                    step={0.01}
                    value={Math.min(height, sliderMax)}
                    valueText={String(height)}
                    onChange={onHeight}
                />
                {isWalkTile && (
                    <HandheldFurniCheckRow
                        checked={multiWalk}
                        label={localizeWithFallback('widget.custom.multiwalk_mode.text', 'Allow multiple users on this spot')}
                        onChange={onMultiWalk}
                    />
                )}
            </HandheldFurniToolPanel>
        </NativeTextTree>
    );
};
