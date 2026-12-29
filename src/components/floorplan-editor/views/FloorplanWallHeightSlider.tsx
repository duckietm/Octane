import type { CSSProperties, FC } from 'react';
import { localizeWithFallback } from '../../../api';
import { Slider } from '../../../common/Slider';
import { MAX_WALL_HEIGHT, MIN_FIXED_WALL_HEIGHT } from '../state/constants';

type Props = {
    value: number;
    onChange: (next: number) => void;
    disabled?: boolean;
};

export const FloorplanWallHeightSlider: FC<Props> = ({ value, onChange, disabled = false }) => {
    const count = MAX_WALL_HEIGHT - MIN_FIXED_WALL_HEIGHT + 1;
    const clamped = Math.max(MIN_FIXED_WALL_HEIGHT, Math.min(MAX_WALL_HEIGHT, value));

    return (
        // AIR wall_height_controls: a horizontal slider beside the wall height number.
        <Slider
            bare
            className="fp-hslider is-ladder"
            style={{ '--fp-count': count } as CSSProperties}
            disabled={disabled}
            min={MIN_FIXED_WALL_HEIGHT}
            max={MAX_WALL_HEIGHT}
            step={1}
            value={clamped}
            thumbAriaLabel={localizeWithFallback('octane.floorplan_editor.wall_height', 'Wall height')}
            title={localizeWithFallback('octane.floorplan_editor.wall_height_clamped', 'Wall height %clamped%', ['clamped'], [String(clamped)])}
            trackClassName="fp-hslider-track"
            thumbClassName="fp-hslider-thumb"
            trackStyle={{ '--fp-rung': `${(100 / count).toFixed(4)}%` } as CSSProperties}
            trackTestId="wall-height-track"
            renderThumbContent={() => <span data-testid="wall-height-thumb" data-value={clamped} hidden />}
            onChange={(next: number) => onChange(next)}
        />
    );
};
