import { type Dispatch, type FC, useState } from 'react';
import { LocalizeText } from '../../../api';
import { Checkbox } from '../../../common/Checkbox';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { MIN_FIXED_WALL_HEIGHT, MIN_WALL_HEIGHT } from '../state/constants';
import type { FloorplanAction, FloorplanState } from '../state/types';
import { FloorplanWallHeightSlider } from './FloorplanWallHeightSlider';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
};

/**
 * AIR's wall height controls: with the box ticked the walls stand at a height of their own, 1 to 16; without it they follow the
 * floor. The number stays on show (dimmed) while the box is off, and ticking it takes that number.
 */
export const FloorplanWallHeightControl: FC<Props> = ({ state, dispatch }) => {
    const fixed = state.wallHeight >= MIN_FIXED_WALL_HEIGHT;
    const [lastFixed, setLastFixed] = useState(MIN_FIXED_WALL_HEIGHT);
    const shown = fixed ? state.wallHeight : lastFixed;
    const setHeight = (value: number) => dispatch({ type: 'SET_WALL_HEIGHT', value, source: 'local' });

    const toggle = (checked: boolean) => {
        if (!checked) setLastFixed(shown);

        setHeight(checked ? shown : MIN_WALL_HEIGHT);
    };

    return (
        <NativeTextTree>
            <div className="fp-wall-height" data-testid="wall-height" data-fixed={fixed}>
                <label className="fp-wall-height-check">
                    <Checkbox checked={fixed} data-testid="wall-height-fixed" onCheckedChange={toggle} />
                    <span className="fp-panel-title">{LocalizeText('floor.editor.wall.height')}</span>
                </label>
                <span className="fp-badge" data-testid="wall-height-badge">
                    {shown}
                </span>
                <FloorplanWallHeightSlider disabled={!fixed} value={shown} onChange={setHeight} />
            </div>
        </NativeTextTree>
    );
};
