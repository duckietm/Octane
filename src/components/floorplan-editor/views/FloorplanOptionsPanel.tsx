import type { Dispatch, FC } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../api';
import { Base, LayoutAvatarImageView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Select } from '../../../common/Select';
import { useUserDataSnapshot } from '../../../hooks/session/useSessionSnapshots';
import { localizeOr } from '../state/localize';
import type { EntryDir, FloorplanAction, FloorplanState, ThicknessLevel } from '../state/types';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
};

/** AIR's order, the thinnest first: a level is its place in the list. */
const THICKNESS_NAMES = ['thinnest', 'thin', 'normal', 'thick'] as const;

/** Shown when the session has no figure yet. */
const GHOST_FIGURE = 'hd-180-1.ch-210-66.lg-270-82.sh-290-80';

const rotateDir = (dir: EntryDir, step: 1 | -1): EntryDir => ((dir + step + 8) & 7) as EntryDir;

/**
 * Which way a player faces on the door (AIR enterdirection_container): left turns the avatar one step up (entryPointDir++), right one
 * step back; the avatar in the middle faces the door direction.
 */
export const FloorplanEntryDirection: FC<Props> = ({ state, dispatch }) => {
    const userData = useUserDataSnapshot();
    const figure = userData?.figure ?? '';
    const gender = userData?.gender ?? '';
    const setDir = (next: EntryDir) => dispatch({ type: 'SET_DOOR_DIR', dir: next, source: 'local' });

    return (
        <NativeTextTree>
            <div className="fp-control-group is-centered" data-testid="floorplan-orientation">
                <div className="fp-group-label">{LocalizeText('floor.plan.editor.enter.direction')}</div>
                <div className="fp-orientation">
                    <Base
                        component={BaseButton}
                        type="button"
                        data-testid="entry-dir-prev"
                        pointer
                        title={localizeWithFallback('octane.floorplan_editor.rotate_left', 'Rotate left')}
                        className="fp-orientation-step"
                        onClick={() => setDir(rotateDir(state.door.dir, 1))}
                    >
                        <FaChevronLeft size={11} />
                    </Base>
                    <Base
                        component={BaseButton}
                        type="button"
                        data-testid="entry-dir"
                        data-dir={state.door.dir}
                        pointer
                        title={localizeWithFallback(
                            'octane.floorplan_editor.direction_dir_7_click_to_rotate',
                            'Direction %dir%/7 (click to rotate)',
                            ['dir'],
                            [String(state.door.dir)]
                        )}
                        className="fp-orientation-avatar"
                        onClick={() => setDir(rotateDir(state.door.dir, 1))}
                    >
                        <LayoutAvatarImageView figure={figure || GHOST_FIGURE} gender={gender || 'M'} direction={state.door.dir} fit small />
                    </Base>
                    <Base
                        component={BaseButton}
                        type="button"
                        data-testid="entry-dir-next"
                        pointer
                        title={localizeWithFallback('octane.floorplan_editor.rotate_right', 'Rotate right')}
                        className="fp-orientation-step"
                        onClick={() => setDir(rotateDir(state.door.dir, -1))}
                    >
                        <FaChevronRight size={11} />
                    </Base>
                </div>
            </div>
        </NativeTextTree>
    );
};

/** The wall or floor thickness as AIR's drop-down menu. */
export const FloorplanThicknessSelect: FC<Props & { part: 'wall' | 'floor' }> = ({ state, dispatch, part }) => (
    <Select
        aria-label={
            part === 'wall'
                ? localizeWithFallback('octane.floorplan_editor.wall_thickness', 'Wall thickness')
                : localizeWithFallback('octane.floorplan_editor.floor_thickness', 'Floor thickness')
        }
        className="fp-select"
        data-testid={`${part}-thickness`}
        value={state.thickness[part]}
        onChange={(event) => {
            const level = Number(event.target.value) as ThicknessLevel;

            dispatch(part === 'wall' ? { type: 'SET_THICKNESS', wall: level, source: 'local' } : { type: 'SET_THICKNESS', floor: level, source: 'local' });
        }}
    >
        {THICKNESS_NAMES.map((name, level) => (
            <option key={name} value={level}>
                {LocalizeText(`navigator.roomsettings.${part}_thickness.${name}`)}
            </option>
        ))}
    </Select>
);

export const FloorplanOptionsPanel: FC<Props> = ({ state, dispatch }) => (
    <NativeTextTree>
        <FloorplanEntryDirection state={state} dispatch={dispatch} />
        <div className="fp-control-group is-centered is-right" data-testid="floorplan-appearance">
            <div className="fp-group-label">{localizeOr('floor.plan.editor.room.options', localizeOr('floor.plan.editor.appearance', 'Appearance'))}</div>
            <FloorplanThicknessSelect dispatch={dispatch} part="wall" state={state} />
            <FloorplanThicknessSelect dispatch={dispatch} part="floor" state={state} />
        </div>
    </NativeTextTree>
);
