import { CreateLinkEvent, GetEventDispatcher, GetRenderer, GetRoomEngine, RoomObjectMouseEvent, RoomObjectTileMouseEvent, RoomSession } from '@octane/renderer';
import { AnimatePresence, motion } from 'framer-motion';
import { type FC, useEffect, useRef } from 'react';
import { DispatchHandheldTouchEvent, DispatchMouseEvent, DispatchTouchEvent } from '../../api';
import { WidgetErrorBoundary } from '../../common';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { usePetCommandNames, useRoom, useRoomKeyboardMovement, useRoomWheelZoom } from '../../hooks';
import { openFurniAreaMenuAt } from '../../hooks/rooms/widgets/furniAreaMenuStore';
import { isHandheldActive } from '../../state/handheldStore';
import { RoomSpectatorView } from './spectator/RoomSpectatorView';
import { RoomWidgetsView } from './widgets/RoomWidgetsView';
import { RoomStatsView } from './widgets/room-stats/RoomStatsView';
import { WiredCinematicEventsView } from './widgets/wired-cinematic/WiredCinematicEventsView';
import { WiredVariableFxView } from './widgets/wired-fx/WiredVariableFxView';
import { WiredLabelOverlayView } from './widgets/wired-label/WiredLabelOverlayView';
import { WiredLeaderboardOverlayView } from './widgets/wired-leaderboard/WiredLeaderboardOverlayView';

/** One wheel step per this many ms: a trackpad sends dozens of wheel events per swipe. */
const ROOM_WHEEL_STEP_MS = 120;

export const RoomView: FC = () => {
    const { roomSession = null } = useRoom('roomSession');
    const elementRef = useRef<HTMLDivElement>(null);

    useRoomKeyboardMovement();
    usePetCommandNames(roomSession?.roomId ?? -1);

    // The wheel listener lives as long as the room: it reads the player's choice through a ref.
    const [roomWheelZoom] = useRoomWheelZoom();
    const roomWheelZoomRef = useRef(roomWheelZoom);

    useEffect(() => {
        roomWheelZoomRef.current = roomWheelZoom;
    }, [roomWheelZoom]);

    useEffect(() => {
        if (!roomSession) return;

        const canvas = GetRenderer().canvas;

        if (!canvas) return;

        canvas.onclick = (event) => DispatchMouseEvent(event);
        canvas.onmousemove = (event) => DispatchMouseEvent(event);
        canvas.onmousedown = (event) => DispatchMouseEvent(event);
        canvas.onmouseup = (event) => DispatchMouseEvent(event);
        // A right click on furni lists every furni under the cursor; elsewhere the browser's menu stays.
        canvas.oncontextmenu = (event) => {
            if (isHandheldActive() || roomSession.isSpectator) return;

            if (openFurniAreaMenuAt(event.clientX, event.clientY)) event.preventDefault();
        };

        // The phone layout reads the fingers as gestures (tap, drag to pan, hold, pinch); elsewhere touch stays as it was.
        const onTouch = (event: TouchEvent) => (isHandheldActive() ? DispatchHandheldTouchEvent(event) : DispatchTouchEvent(event));

        canvas.ontouchstart = onTouch;
        canvas.ontouchmove = onTouch;
        canvas.ontouchend = onTouch;
        canvas.ontouchcancel = onTouch;

        let touchStartX = 0;
        let touchStartY = 0;
        let touchMoved = false;
        let lastTileTap: { x: number; y: number; time: number } = null;

        const isMobileTouch = () => window.matchMedia('(pointer: coarse), (hover: none)').matches;

        const onTouchStart = (event: TouchEvent) => {
            const touch = event.touches[0];

            if (!touch || !isMobileTouch()) return;

            touchStartX = touch.clientX;
            touchStartY = touch.clientY;
            touchMoved = false;
        };

        const onTouchMove = (event: TouchEvent) => {
            const touch = event.touches[0];

            if (!touch || !isMobileTouch()) return;

            if (Math.abs(touch.clientX - touchStartX) > 8 || Math.abs(touch.clientY - touchStartY) > 8) touchMoved = true;
        };

        const onTouchEnd = (event: TouchEvent) => {
            const touch = event.changedTouches[0];

            if (!touch || touchMoved || !isMobileTouch()) return;

            lastTileTap = { x: touch.clientX, y: touch.clientY, time: Date.now() };
        };

        const showTouchFeedback = () => {
            if (!lastTileTap || Date.now() - lastTileTap.time > 250) return;

            const feedback = document.createElement('div');

            feedback.className = 'octane-room-touch-feedback';
            feedback.style.left = `${lastTileTap.x}px`;
            feedback.style.top = `${lastTileTap.y}px`;

            document.body.appendChild(feedback);
            window.setTimeout(() => feedback.remove(), 420);

            lastTileTap = null;
        };

        const onTileClick = (event: RoomObjectMouseEvent) => {
            if (event instanceof RoomObjectTileMouseEvent) window.setTimeout(showTouchFeedback, 0);
        };

        let lastWheelStep = 0;

        // As in the official client: the wheel turns furni being moved or placed, Ctrl + wheel zooms. With the
        // player's "Zoom the room with the mouse wheel" on, the plain wheel zooms too, unless it turned furni.
        const onWheel = (event: WheelEvent) => {
            if (!event.deltaY) return;

            const zoom = event.ctrlKey || event.metaKey;

            // Ctrl + wheel would otherwise zoom the whole page.
            if (zoom) event.preventDefault();

            const now = performance.now();

            if (now - lastWheelStep < ROOM_WHEEL_STEP_MS) return;

            if (zoom) {
                lastWheelStep = now;
                CreateLinkEvent(event.deltaY < 0 ? 'room-tools/zoom_in' : 'room-tools/zoom_out');
                return;
            }

            if (GetRoomEngine().rotateActiveObjectPreview(event.deltaY > 0)) {
                lastWheelStep = now;
                event.preventDefault();
                return;
            }

            if (roomWheelZoomRef.current) {
                lastWheelStep = now;
                event.preventDefault();
                CreateLinkEvent(event.deltaY < 0 ? 'room-tools/zoom_in' : 'room-tools/zoom_out');
            }
        };

        canvas.addEventListener('wheel', onWheel, { passive: false });
        canvas.addEventListener('touchstart', onTouchStart, { passive: true });
        canvas.addEventListener('touchmove', onTouchMove, { passive: true });
        canvas.addEventListener('touchend', onTouchEnd, { passive: true });
        GetEventDispatcher().addEventListener(RoomObjectMouseEvent.CLICK, onTileClick);

        const element = elementRef.current;

        if (!element) return;

        canvas.classList.add('bg-black');

        element.appendChild(canvas);

        return () => {
            canvas.removeEventListener('wheel', onWheel);
            canvas.removeEventListener('touchstart', onTouchStart);
            canvas.removeEventListener('touchmove', onTouchMove);
            canvas.removeEventListener('touchend', onTouchEnd);
            GetEventDispatcher().removeEventListener(RoomObjectMouseEvent.CLICK, onTileClick);
        };
    }, [roomSession]);

    return (
        <NativeTextTree>
            <AnimatePresence>
                {
                    <motion.div className="w-full h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <div ref={elementRef} className="w-full h-full">
                            <WiredLeaderboardOverlayView />
                            <WiredLabelOverlayView />
                            <WiredVariableFxView />
                            <WidgetErrorBoundary name="WiredCinematicEvents">
                                <WiredCinematicEventsView />
                            </WidgetErrorBoundary>
                            <RoomStatsView />
                            {roomSession instanceof RoomSession && (
                                <>
                                    <RoomWidgetsView />
                                    {roomSession.isSpectator && <RoomSpectatorView />}
                                </>
                            )}
                        </div>
                    </motion.div>
                }
            </AnimatePresence>
        </NativeTextTree>
    );
};
