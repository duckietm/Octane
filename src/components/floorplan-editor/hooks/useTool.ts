import { type Dispatch, type PointerEvent, useCallback, useMemo, useRef } from 'react';
import { MAX_NUM_TILE_PER_AXIS } from '../state/constants';
import { isOnPlan } from '../state/reducer';
import type { FloorplanAction, FloorplanState } from '../state/types';
import type { PointerProjection } from './usePointerToTile';

type Handlers = {
    onPointerDown: (e: PointerEvent<Element>) => void;
    onPointerMove: (e: PointerEvent<Element>) => void;
    onPointerUp: (e: PointerEvent<Element>) => void;
};

export type StrokeEvents = {
    /** The pointer went down / up: what is drawn between the two belongs together. */
    onBegin?: () => void;
    onEnd?: () => void;
    /** A tile was drawn past the largest plan there can be. */
    onLimit?: () => void;
};

type TilePoint = { row: number; col: number };
type Gesture = { kind: 'draw' | 'door'; last: TilePoint | null } | { kind: 'rect'; start: TilePoint };

const isPastLimit = ({ row, col }: TilePoint): boolean => row >= MAX_NUM_TILE_PER_AXIS || col >= MAX_NUM_TILE_PER_AXIS;

/** The tiles on the straight line from one tile to another, the first one left out: a fast drag reports only a few of them. */
export const tilesBetween = (from: TilePoint, to: TilePoint): TilePoint[] => {
    const rows = to.row - from.row;
    const cols = to.col - from.col;
    const steps = Math.max(Math.abs(rows), Math.abs(cols));

    return Array.from({ length: steps }, (_, index) => ({
        row: from.row + Math.round((rows * (index + 1)) / steps),
        col: from.col + Math.round((cols * (index + 1)) / steps)
    }));
};

const dispatchForBrush = (brush: FloorplanState['brush'], { row, col }: TilePoint, dispatch: Dispatch<FloorplanAction>): void => {
    switch (brush.action) {
        case 'SET':
            dispatch({ type: 'PAINT_TILE', row, col, h: brush.h, source: 'local' });
            return;
        case 'UNSET':
            dispatch({ type: 'ERASE_TILE', row, col, source: 'local' });
            return;
        case 'UP':
            dispatch({ type: 'ADJUST_HEIGHT', row, col, delta: 1, source: 'local' });
            return;
        case 'DOWN':
            dispatch({ type: 'ADJUST_HEIGHT', row, col, delta: -1, source: 'local' });
            return;
        case 'DOOR':
            dispatch({ type: 'SET_DOOR', x: col, y: row, source: 'local' });
            return;
    }
};

/**
 * The drawing tool as in AIR: a drag draws every tile it passes, a drag with Shift (or with the rectangle tool on) draws the whole
 * rectangle when the pointer goes up, and the door follows the pointer over the tiles. Outside the plan nothing is drawn.
 */
export const useTool = (state: FloorplanState, dispatch: Dispatch<FloorplanAction>, projection: PointerProjection, stroke?: StrokeEvents): Handlers => {
    const gestureRef = useRef<Gesture | null>(null);
    const { brush, squareSelect } = state;

    const draw = useCallback(
        (gesture: Extract<Gesture, { kind: 'draw' | 'door' }>, hit: TilePoint) => {
            if (gesture.last && gesture.last.row === hit.row && gesture.last.col === hit.col) return;

            const points = gesture.kind === 'draw' && gesture.last ? tilesBetween(gesture.last, hit) : [hit];

            gesture.last = hit;

            for (const point of points) {
                if (isOnPlan(point.row, point.col)) {
                    dispatchForBrush(brush, point, dispatch);
                    continue;
                }

                if (brush.action !== 'SET' || !isPastLimit(point)) continue;

                /** AIR stops the drag there, so the message does not come up over a line that goes on. */
                gestureRef.current = null;
                stroke?.onLimit?.();
                stroke?.onEnd?.();
                return;
            }
        },
        [brush, dispatch, stroke]
    );

    const onPointerDown = useCallback(
        (e: PointerEvent<Element>) => {
            try {
                e.currentTarget.setPointerCapture?.(e.pointerId);
            } catch {
                // The pointer may already be gone: the gesture goes on without capture.
            }

            const hit = projection.fromClient(e.clientX, e.clientY);

            stroke?.onBegin?.();

            if (brush.action !== 'DOOR' && (squareSelect || e.shiftKey)) {
                if (!hit || !isOnPlan(hit.row, hit.col)) return;

                gestureRef.current = { kind: 'rect', start: hit };
                dispatch({ type: 'SELECT_RECT', from: [hit.row, hit.col], to: [hit.row, hit.col] });
                return;
            }

            const gesture: Gesture = { kind: brush.action === 'DOOR' ? 'door' : 'draw', last: null };

            gestureRef.current = gesture;

            if (hit) draw(gesture, hit);
        },
        [brush.action, squareSelect, projection, dispatch, draw, stroke]
    );

    const onPointerMove = useCallback(
        (e: PointerEvent<Element>) => {
            const gesture = gestureRef.current;

            if (!gesture) return;

            const hit = projection.fromClient(e.clientX, e.clientY);

            if (!hit) return;

            if (gesture.kind !== 'rect') {
                draw(gesture, hit);
                return;
            }

            if (brush.action === 'SET' && isPastLimit(hit)) stroke?.onLimit?.();

            dispatch({ type: 'SELECT_RECT', from: [gesture.start.row, gesture.start.col], to: [hit.row, hit.col] });
        },
        [brush.action, projection, dispatch, draw, stroke]
    );

    const onPointerUp = useCallback(
        (e: PointerEvent<Element>) => {
            const gesture = gestureRef.current;

            gestureRef.current = null;

            try {
                e.currentTarget.releasePointerCapture?.(e.pointerId);
            } catch {
                // The capture may already be released.
            }

            if (gesture?.kind === 'rect') dispatch({ type: 'APPLY_BRUSH_TO_SELECTION', source: 'local' });

            stroke?.onEnd?.();
        },
        [dispatch, stroke]
    );

    return useMemo(() => ({ onPointerDown, onPointerMove, onPointerUp }), [onPointerDown, onPointerMove, onPointerUp]);
};
