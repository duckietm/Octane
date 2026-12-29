import { type Dispatch, useCallback, useMemo, useRef, useState } from 'react';
import { serializeTilemap } from '../state/encoding';
import { initialState, reducer } from '../state/reducer';
import type { EntryDir, FloorplanAction, FloorplanState, ThicknessLevel } from '../state/types';

export type ServerFloorSettings = {
    tilemap: string;
    entryPoint: [number, number];
    entryPointDir: number;
    thicknessWall: ThicknessLevel;
    thicknessFloor: ThicknessLevel;
    wallHeight: number;
};

type Api = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    loadFromServer: (s: ServerFloorSettings) => void;
    /** Everything drawn between the two is one step for undo. */
    beginStroke: () => void;
    endStroke: () => void;
    undo: () => void;
    redo: () => void;
    canUndo: boolean;
    canRedo: boolean;
};

const isRemoteAction = (action: FloorplanAction): boolean => {
    if (action.type === 'APPLY_REMOTE_DIFF' || action.type === 'APPLY_REMOTE_SNAPSHOT' || action.type === 'SET_OCCUPIED_TILES') return true;
    return 'source' in action && action.source === 'remote';
};

/** Whether the plan itself differs: the tool in hand, a selection or the furni marks are nothing to undo. */
const isPlanChanged = (a: FloorplanState, b: FloorplanState): boolean =>
    a.door !== b.door ||
    a.thickness !== b.thickness ||
    a.wallHeight !== b.wallHeight ||
    (a.tiles !== b.tiles && serializeTilemap(a.tiles) !== serializeTilemap(b.tiles));

const HISTORY_LIMIT = 100;

export const useFloorplanReducer = (): Api => {
    const [state, setState] = useState<FloorplanState>(initialState);

    const pastRef = useRef<FloorplanState[]>([]);
    const futureRef = useRef<FloorplanState[]>([]);
    const strokeRef = useRef<{ stepped: boolean } | null>(null);
    /** A drag of the wall height slider is one step too, though it has no stroke of its own. */
    const lastStepRef = useRef<FloorplanAction['type'] | null>(null);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    /** Always the newest state, also for several actions between two renders. */
    const stateRef = useRef<FloorplanState>(state);

    const refreshCanFlags = useCallback(() => {
        setCanUndo(pastRef.current.length > 0);
        setCanRedo(futureRef.current.length > 0);
    }, []);

    const apply = useCallback((action: FloorplanAction) => {
        stateRef.current = reducer(stateRef.current, action);
        setState(stateRef.current);
    }, []);

    const dispatch = useCallback<Dispatch<FloorplanAction>>(
        (action) => {
            const previous = stateRef.current;

            apply(action);

            if (isRemoteAction(action) || !isPlanChanged(previous, stateRef.current)) return;

            const stroke = strokeRef.current;
            const continues = stroke ? stroke.stepped : action.type === 'SET_WALL_HEIGHT' && lastStepRef.current === 'SET_WALL_HEIGHT';

            if (stroke) stroke.stepped = true;

            lastStepRef.current = action.type;
            futureRef.current = [];

            if (!continues) {
                pastRef.current.push(previous);

                if (pastRef.current.length > HISTORY_LIMIT) pastRef.current.shift();
            }

            refreshCanFlags();
        },
        [apply, refreshCanFlags]
    );

    const beginStroke = useCallback(() => {
        strokeRef.current = { stepped: false };
    }, []);

    const endStroke = useCallback(() => {
        strokeRef.current = null;
    }, []);

    const loadFromServer = useCallback(
        (s: ServerFloorSettings) => {
            pastRef.current = [];
            futureRef.current = [];
            lastStepRef.current = null;
            apply({
                type: 'IMPORT_STRING',
                raw: s.tilemap,
                door: { x: s.entryPoint[0], y: s.entryPoint[1], dir: ((s.entryPointDir | 0) & 7) as EntryDir },
                thickness: { wall: s.thicknessWall, floor: s.thicknessFloor },
                wallHeight: s.wallHeight,
                source: 'remote'
            });
            refreshCanFlags();
        },
        [apply, refreshCanFlags]
    );

    const step = useCallback(
        (from: FloorplanState[], to: FloorplanState[]) => {
            const target = from.pop();

            if (!target) return;

            to.push(stateRef.current);
            lastStepRef.current = null;
            apply({
                type: 'APPLY_REMOTE_SNAPSHOT',
                raw: serializeTilemap(target.tiles),
                door: target.door,
                thickness: target.thickness,
                wallHeight: target.wallHeight,
                seq: target.seq
            });
            refreshCanFlags();
        },
        [apply, refreshCanFlags]
    );

    const undo = useCallback(() => step(pastRef.current, futureRef.current), [step]);
    const redo = useCallback(() => step(futureRef.current, pastRef.current), [step]);

    return useMemo(
        () => ({ state, dispatch, loadFromServer, beginStroke, endStroke, undo, redo, canUndo, canRedo }),
        [state, dispatch, loadFromServer, beginStroke, endStroke, undo, redo, canUndo, canRedo]
    );
};
