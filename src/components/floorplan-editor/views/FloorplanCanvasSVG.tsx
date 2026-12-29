import {
    type Dispatch,
    type FC,
    type ReactElement,
    type PointerEvent as ReactPointerEvent,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type WheelEvent
} from 'react';
import { FaCrosshairs, FaExpand, FaMinus, FaPlus, FaSyncAlt } from 'react-icons/fa';
import { localizeWithFallback } from '../../../api';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Hint } from '../../../common/Tooltip';
import { useHandheldStore } from '../../../state/handheldStore';
import { tileToScreen, usePointerToTile } from '../hooks/usePointerToTile';
import { type StrokeEvents, useTool } from '../hooks/useTool';
import { MAX_NUM_TILE_PER_AXIS, TILE_SIZE } from '../state/constants';
import { movePinch, type PinchAnchor, type PinchPoint, startPinch, TOUCH_DRAW_DELAY_MS, TOUCH_DRAW_SLOP } from '../state/pinch';
import type { FloorplanAction, FloorplanState } from '../state/types';
import { FloorplanTile, HEIGHT_LIFT } from './FloorplanTile';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    panMode?: boolean;
    stroke?: StrokeEvents;
};

/** The drawable plan in SVG units: every tile of the largest room fits in it. */
const WORLD_W = 2048;
const WORLD_H = (MAX_NUM_TILE_PER_AXIS * TILE_SIZE) / 2;

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 6;
const ZOOM_STEP = 0.2;
const FIT_PADDING = TILE_SIZE;
/** The strip under the round buttons, which lie over the top of the plan on the desktop: the room is fitted below it. */
const BUTTON_STRIP = 42;

/** Screen pixels per SVG unit at zoom 1: the whole plan across the original 340 px wide view. */
const BASE_SCALE = 340 / WORLD_W;
/** The view before it has been measured (and in tests, where nothing is laid out). */
const FALLBACK_VIEW = { w: 340, h: Math.round((340 * WORLD_H) / WORLD_W) };

const clampZoom = (z: number): number => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));

const computeRoomBounds = (tiles: FloorplanState['tiles']): { x: number; y: number; w: number; h: number } | null => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let found = false;

    for (let r = 0; r < tiles.length; r++) {
        const row = tiles[r];

        if (!row) continue;

        for (let c = 0; c < row.length; c++) {
            const tile = row[c];

            if (!tile || tile.blocked) continue;

            const [x, y] = tileToScreen(r, c);
            const tileLeft = x - TILE_SIZE / 2;
            const tileRight = x + TILE_SIZE / 2;
            const tileTop = y - TILE_SIZE / 4 - tile.h * HEIGHT_LIFT;
            const tileBottom = y + TILE_SIZE / 4;

            if (tileLeft < minX) minX = tileLeft;
            if (tileRight > maxX) maxX = tileRight;
            if (tileTop < minY) minY = tileTop;
            if (tileBottom > maxY) maxY = tileBottom;
            found = true;
        }
    }

    if (!found) return null;

    return {
        x: minX - FIT_PADDING,
        y: minY - FIT_PADDING,
        w: maxX - minX + FIT_PADDING * 2,
        h: maxY - minY + FIT_PADDING * 2
    };
};

export const FloorplanCanvasSVG: FC<Props> = ({ state, dispatch, panMode, stroke }) => {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const [zoom, setZoom] = useState(1);
    // The view is a real scroll box (AIR's plan has both scrollbars): the plan is as big as it is drawn, the SVG
    // stays pinned over the visible part and draws exactly that part.
    const [viewport, setViewport] = useState(FALLBACK_VIEW);
    const [measured, setMeasured] = useState(false);
    const [scroll, setScroll] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const [flipped, setFlipped] = useState(false);
    const autoFitRef = useRef(true);
    const panStartRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
    // A point of the plan to bring to the middle of the view once the new zoom or size is laid out.
    const pendingCenterRef = useRef<{ x: number; y: number } | null>(null);
    const [centerTick, setCenterTick] = useState(0);

    const roomBounds = useMemo(() => computeRoomBounds(state.tiles), [state.tiles]);

    const scale = zoom * BASE_SCALE;
    const visW = viewport.w / scale;
    const visH = viewport.h / scale;
    /**
     * Half a view of room around the plan: every tile, the first row's included, can be brought to the middle, and the scroll position
     * is that middle, so it stays put when the view changes size.
     */
    const padX = visW / 2;
    const padY = visH / 2;
    const contentW = viewport.w + Math.round(WORLD_W * scale);
    const contentH = viewport.h + Math.round(WORLD_H * scale);
    const viewX = scroll.left / scale - padX;
    const viewY = scroll.top / scale - padY;
    const viewBox = `${viewX} ${viewY} ${visW} ${visH}`;

    useLayoutEffect(() => {
        const element = scrollRef.current;

        if (!element) return;

        const measure = () => {
            const w = element.clientWidth;
            const h = element.clientHeight;

            if (!(w > 0 && h > 0)) return;

            setViewport((previous) => (previous.w === w && previous.h === h ? previous : { w, h }));
            setMeasured(true);
        };

        measure();

        if (typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(measure);

        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    const centerOn = useCallback((x: number, y: number) => {
        pendingCenterRef.current = { x, y };
        setCenterTick((tick) => tick + 1);
    }, []);

    useLayoutEffect(() => {
        const element = scrollRef.current;
        const target = pendingCenterRef.current;

        if (!element || !target) return;

        pendingCenterRef.current = null;
        element.scrollLeft = Math.max(0, (target.x + padX) * scale - viewport.w / 2);
        element.scrollTop = Math.max(0, (target.y + padY) * scale - viewport.h / 2);
        setScroll({ left: element.scrollLeft, top: element.scrollTop });
    }, [centerTick, scale, padX, padY, viewport.w, viewport.h]);

    const handheld = useHandheldStore((store) => store.layout.active);
    const topStrip = handheld ? 0 : Math.min(BUTTON_STRIP, viewport.h / 4);

    const centerOnRoom = useCallback(
        (atScale: number) => {
            if (!roomBounds) return;

            centerOn(roomBounds.x + roomBounds.w / 2, roomBounds.y + roomBounds.h / 2 - topStrip / 2 / atScale);
        },
        [roomBounds, centerOn, topStrip]
    );

    const fitToRoom = useCallback(() => {
        if (!roomBounds) return;

        const zoomFitX = viewport.w / (roomBounds.w * BASE_SCALE);
        const zoomFitY = (viewport.h - topStrip) / (roomBounds.h * BASE_SCALE);
        const next = clampZoom(Math.min(zoomFitX, zoomFitY));

        setZoom(next);
        centerOnRoom(next * BASE_SCALE);
    }, [roomBounds, viewport.w, viewport.h, topStrip, centerOnRoom]);

    /** Fitted and centred until the plan is touched: a sheet still opening or a phone being turned changes the view's size. */
    useEffect(() => {
        if (!autoFitRef.current || !roomBounds || !measured) return;

        fitToRoom();
    }, [roomBounds, measured, fitToRoom]);

    /** Zooms around the middle of the view, so the part being looked at stays in place. */
    const zoomBy = useCallback(
        (step: number) => {
            autoFitRef.current = false;
            centerOn(viewX + visW / 2, viewY + visH / 2);
            setZoom((current) => clampZoom(current + step));
        },
        [centerOn, viewX, viewY, visW, visH]
    );

    const projection = usePointerToTile(svgRef, { width: visW, height: visH, x: viewX, y: viewY });
    const tool = useTool(state, dispatch, projection, stroke);

    // Phone layout: one finger draws (after a moment, in case a second one joins), two fingers pinch to zoom and pan the plan.
    const touchesRef = useRef(new Map<number, PinchPoint>());
    const pinchRef = useRef<PinchAnchor | null>(null);
    const pendingDrawRef = useRef<{ pointerId: number; x: number; y: number; timer: number } | null>(null);
    const drawingRef = useRef<number | null>(null);
    // After a pinch the finger left on the plan draws nothing until every finger is up.
    const touchSpentRef = useRef(false);

    const toolEvent = (pointerId: number, clientX: number, clientY: number) =>
        ({ pointerId, clientX, clientY, currentTarget: svgRef.current, target: svgRef.current }) as unknown as ReactPointerEvent<Element>;

    const viewPoint = (clientX: number, clientY: number): PinchPoint => {
        const rect = scrollRef.current?.getBoundingClientRect();

        return { x: clientX - (rect?.left ?? 0), y: clientY - (rect?.top ?? 0) };
    };

    const startPendingDraw = () => {
        const pending = pendingDrawRef.current;

        if (!pending) return;

        window.clearTimeout(pending.timer);
        pendingDrawRef.current = null;
        drawingRef.current = pending.pointerId;
        tool.onPointerDown(toolEvent(pending.pointerId, pending.x, pending.y));
    };

    const cancelPendingDraw = useCallback(() => {
        if (pendingDrawRef.current) window.clearTimeout(pendingDrawRef.current.timer);

        pendingDrawRef.current = null;
    }, []);

    useEffect(() => () => cancelPendingDraw(), [cancelPendingDraw]);

    /** True when the touch was taken by the phone gestures (the drawing tool and the mouse pan must not see it). */
    const touchDown = (e: ReactPointerEvent<SVGSVGElement>): boolean => {
        if (!handheld || e.pointerType !== 'touch') return false;

        const touches = touchesRef.current;

        touches.set(e.pointerId, viewPoint(e.clientX, e.clientY));
        e.preventDefault();

        if (touches.size === 2) {
            const [a, b] = [...touches.values()];

            cancelPendingDraw();

            if (drawingRef.current !== null) {
                tool.onPointerUp(toolEvent(drawingRef.current, e.clientX, e.clientY));
                drawingRef.current = null;
            }

            panStartRef.current = null;
            setIsPanning(false);
            touchSpentRef.current = true;
            pinchRef.current = startPinch(a, b, zoom, { viewX, viewY, scale, width: viewport.w, height: viewport.h, flipped });

            return true;
        }

        if (touches.size > 2 || touchSpentRef.current) return true;
        // The pan tool keeps its one-finger pan.
        if (panMode) return false;

        pendingDrawRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, timer: window.setTimeout(startPendingDraw, TOUCH_DRAW_DELAY_MS) };

        return true;
    };

    const touchMove = (e: ReactPointerEvent<SVGSVGElement>): boolean => {
        const touches = touchesRef.current;

        if (!handheld || e.pointerType !== 'touch' || !touches.has(e.pointerId)) return false;

        touches.set(e.pointerId, viewPoint(e.clientX, e.clientY));

        const anchor = pinchRef.current;

        if (anchor && touches.size >= 2) {
            const [a, b] = [...touches.values()];
            const next = movePinch(anchor, a, b, { width: viewport.w, height: viewport.h, flipped }, { min: ZOOM_MIN, max: ZOOM_MAX }, (z) => z * BASE_SCALE);

            setZoom(next.zoom);
            centerOn(next.centerX, next.centerY);

            return true;
        }

        const pending = pendingDrawRef.current;

        if (pending && pending.pointerId === e.pointerId && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > TOUCH_DRAW_SLOP) startPendingDraw();
        if (drawingRef.current === e.pointerId) tool.onPointerMove(e);

        return !panStartRef.current;
    };

    const touchUp = (e: ReactPointerEvent<SVGSVGElement>): boolean => {
        const touches = touchesRef.current;

        if (!handheld || e.pointerType !== 'touch' || !touches.has(e.pointerId)) return false;

        touches.delete(e.pointerId);

        if (touches.size < 2) pinchRef.current = null;
        // A quick tap draws one tile.
        if (pendingDrawRef.current?.pointerId === e.pointerId) startPendingDraw();
        if (drawingRef.current === e.pointerId) {
            tool.onPointerUp(e);
            drawingRef.current = null;
        }

        if (!touches.size) touchSpentRef.current = false;

        return !panStartRef.current;
    };

    const rows = useMemo(
        () =>
            state.tiles.map((row, r) => {
                const cells = row.map((tile, c) => {
                    const isDoor = state.door.x === c && state.door.y === r && !tile.blocked;
                    const selected = state.selection.has(`${r},${c}`);
                    const south = state.tiles[r]?.[c + 1];
                    const west = state.tiles[r + 1]?.[c];
                    const southH = south && !south.blocked ? south.h : 0;
                    const westH = west && !west.blocked ? west.h : 0;
                    // biome-ignore lint/suspicious/noArrayIndexKey: a tile is a cell of the floor grid, addressed by its row and column
                    return <FloorplanTile key={`${r}-${c}`} row={r} col={c} tile={tile} selected={selected} isDoor={isDoor} southH={southH} westH={westH} />;
                });
                // biome-ignore lint/suspicious/noArrayIndexKey: a group is one row of the floor grid, addressed by its row number
                return <g key={`row-${r}`}>{cells}</g>;
            }),
        [state.tiles, state.door.x, state.door.y, state.selection]
    );

    const outOfBoundsOverlay = useMemo(() => {
        if (state.selection.size === 0) return null;
        const half = TILE_SIZE / 2;
        const quarter = TILE_SIZE / 4;
        const tilesRows = state.tiles.length;
        const tilesCols = state.tiles[0]?.length ?? 0;
        const out: ReactElement[] = [];
        for (const key of state.selection) {
            const [rStr, cStr] = key.split(',');
            const row = parseInt(rStr, 10);
            const col = parseInt(cStr, 10);
            if (row < tilesRows && col < tilesCols) continue;
            const [cx, cy] = tileToScreen(row, col);
            const points = `${cx},${cy - quarter} ${cx + half},${cy} ${cx},${cy + quarter} ${cx - half},${cy}`;
            out.push(<polygon key={`oob-${key}`} points={points} fill="rgba(250, 204, 21, 0.45)" stroke="#facc15" strokeWidth={1.5} strokeDasharray="3 2" />);
        }
        return out.length ? <g data-testid="selection-overlay">{out}</g> : null;
    }, [state.selection, state.tiles]);

    const zoomIn = useCallback(() => zoomBy(ZOOM_STEP), [zoomBy]);
    const zoomOut = useCallback(() => zoomBy(-ZOOM_STEP), [zoomBy]);
    const resetView = useCallback(() => {
        fitToRoom();
    }, [fitToRoom]);

    // Ctrl + wheel zooms; a plain wheel scrolls the plan, as any scroll box does.
    const onWheel = useCallback(
        (e: WheelEvent<SVGSVGElement>) => {
            autoFitRef.current = false;

            if (!(e.ctrlKey || e.metaKey)) return;
            e.preventDefault();
            zoomBy(e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
        },
        [zoomBy]
    );

    useEffect(() => {
        const onMove = (e: PointerEvent) => {
            const start = panStartRef.current;
            const element = scrollRef.current;

            if (!start || !element) return;

            // The plan follows the pointer; seen from the other side, left and right are swapped.
            const dx = (e.clientX - start.x) * (flipped ? -1 : 1);

            element.scrollLeft = start.left - dx;
            element.scrollTop = start.top - (e.clientY - start.y);
        };
        const onUp = () => {
            panStartRef.current = null;
            setIsPanning(false);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [flipped]);

    const isPanGesture = (e: ReactPointerEvent): boolean => e.button === 1 || (e.button === 0 && Boolean(panMode));

    const cursorClass = isPanning ? 'cursor-grabbing' : panMode ? 'cursor-grab' : '';

    return (
        <NativeTextTree>
            <div className="fp-stage" data-testid="floorplan-2d">
                <div
                    ref={scrollRef}
                    className="fp-stage-scroll has-classic-scrollbar"
                    data-testid="floorplan-scroll"
                    onScroll={(event) => setScroll({ left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop })}
                >
                    <div className="fp-stage-content" style={{ width: contentW, height: contentH }}>
                        {/* biome-ignore lint/a11y/noSvgWithoutTitle: the drawing surface of the editor, painted and edited with the pointer; a title would show as a tooltip over the whole stage */}
                        <svg
                            ref={svgRef}
                            viewBox={viewBox}
                            preserveAspectRatio="none"
                            style={{ width: viewport.w, height: viewport.h, ...(flipped ? { transform: 'scaleX(-1)' } : null) }}
                            className={`fp-stage-svg select-none bg-black [shape-rendering:crispEdges] ${cursorClass}`}
                            onWheel={onWheel}
                            onPointerDown={(e) => {
                                autoFitRef.current = false;
                                if (touchDown(e)) return;
                                if (isPanGesture(e)) {
                                    e.preventDefault();
                                    panStartRef.current = {
                                        x: e.clientX,
                                        y: e.clientY,
                                        left: scrollRef.current?.scrollLeft ?? 0,
                                        top: scrollRef.current?.scrollTop ?? 0
                                    };
                                    setIsPanning(true);
                                    return;
                                }
                                tool.onPointerDown(e);
                            }}
                            onPointerMove={(e) => {
                                if (touchMove(e)) return;
                                if (panStartRef.current) return;
                                tool.onPointerMove(e);
                            }}
                            onPointerUp={(e) => {
                                if (touchUp(e)) return;
                                if (panStartRef.current) return;
                                tool.onPointerUp(e);
                            }}
                            onPointerCancel={(e) => {
                                if (!touchUp(e)) tool.onPointerUp(e);
                            }}
                        >
                            {rows}
                            {outOfBoundsOverlay}
                        </svg>
                    </div>
                </div>
                <div className="fp-stage-buttons">
                    <Hint content={localizeWithFallback('octane.floorplan_editor.fit_room_to_view', 'Fit room to view')}>
                        <BaseButton
                            aria-label={localizeWithFallback('octane.floorplan_editor.fit_room_to_view', 'Fit room to view')}
                            type="button"
                            data-testid="zoom-reset"
                            className="fp-round-btn is-small"
                            disabled={!roomBounds}
                            onClick={resetView}
                        >
                            <FaExpand size={10} />
                        </BaseButton>
                    </Hint>
                    <Hint content={localizeWithFallback('octane.floorplan_editor.recenter_on_room_keep_zoom', 'Recenter on room (keep zoom)')}>
                        <BaseButton
                            aria-label={localizeWithFallback('octane.floorplan_editor.recenter_on_room_keep_zoom', 'Recenter on room (keep zoom)')}
                            type="button"
                            data-testid="zoom-recenter"
                            className="fp-round-btn is-small"
                            disabled={!roomBounds}
                            onClick={() => centerOnRoom(scale)}
                        >
                            <FaCrosshairs size={10} />
                        </BaseButton>
                    </Hint>
                    <Hint
                        content={
                            flipped
                                ? localizeWithFallback('octane.floorplan_editor.original_view', 'Original view')
                                : localizeWithFallback('octane.floorplan_editor.view_from_the_other_side', 'View from the other side')
                        }
                    >
                        <BaseButton
                            aria-label={
                                flipped
                                    ? localizeWithFallback('octane.floorplan_editor.original_view', 'Original view')
                                    : localizeWithFallback('octane.floorplan_editor.view_from_the_other_side', 'View from the other side')
                            }
                            type="button"
                            data-testid="zoom-flip"
                            data-active={flipped ? 'true' : 'false'}
                            className={`fp-round-btn is-small ${flipped ? 'is-on' : ''}`}
                            onClick={() => setFlipped((v) => !v)}
                        >
                            <FaSyncAlt size={10} />
                        </BaseButton>
                    </Hint>
                    <Hint content={`Zoom in (Ctrl+wheel) · ${Math.round(zoom * 100)}%`}>
                        <BaseButton
                            aria-label={`Zoom in (Ctrl+wheel) · ${Math.round(zoom * 100)}%`}
                            type="button"
                            data-testid="zoom-in"
                            className="fp-round-btn"
                            disabled={zoom >= ZOOM_MAX - 1e-3}
                            onClick={zoomIn}
                        >
                            <FaPlus size={13} />
                        </BaseButton>
                    </Hint>
                    <Hint content={`Zoom out (Ctrl+wheel) · ${Math.round(zoom * 100)}%`}>
                        <BaseButton
                            aria-label={`Zoom out (Ctrl+wheel) · ${Math.round(zoom * 100)}%`}
                            type="button"
                            data-testid="zoom-out"
                            className="fp-round-btn"
                            disabled={zoom <= ZOOM_MIN + 1e-3}
                            onClick={zoomOut}
                        >
                            <FaMinus size={13} />
                        </BaseButton>
                    </Hint>
                </div>
            </div>
        </NativeTextTree>
    );
};
