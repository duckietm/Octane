import { GetRoomEngine } from '@octane/renderer';
import { type FC, useEffect, useRef } from 'react';
import { GetRoomObjectBounds } from '../../../../api';
import { cinematicDarknessFrame, cinematicDarknessInnerRatio, cinematicDarknessRadiusPx, type ICinematicDarkness } from '../../../../api/wired/WiredCinematic';
import { useWiredCinematicStore } from '../../../../hooks/wired/wiredCinematicStore';

const ROOM_CANVAS_ID = 1;

/** The room's tile scale and zoom, for the light's radius in pixels. */
const roomScales = (roomId: number): { tileScale: number; canvasScale: number } => {
    try {
        const engine = GetRoomEngine();

        return {
            tileScale: engine?.getRoomInstanceGeometry(roomId, ROOM_CANVAS_ID)?.scale || 64,
            canvasScale: Math.abs(engine?.getRoomInstanceRenderingCanvasScale(roomId, ROOM_CANVAS_ID) || 1)
        };
    } catch {
        return { tileScale: 64, canvasScale: 1 };
    }
};

const endObjectLight = (litRoom: { current: number | null }): void => {
    const roomId = litRoom.current;

    if (roomId === null) return;

    litRoom.current = null;

    try {
        GetRoomEngine()?.setRoomObjectLight?.(roomId, -1, 0, null);
    } catch {
        return;
    }
};

/**
 * Op 79 (AIR CinematicCameraView.onRenderDarkness): the room darkened at the given opacity, with a light round the
 * spot target (circle, or isometric: an ellipse half as high) whose edge is hard, soft or very soft. No target, or
 * one that left, keeps the whole room dark. Opacity and radius tween over the transition. Shapes 2 and 3 light the
 * target itself, or every object by its distance from it, along its own outline: the room engine draws those inside the
 * room canvas (`setRoomObjectLight`), and while it cannot this view draws the plain isometric light instead.
 */
export const WiredCinematicDarknessView: FC<{ roomId: number; darkness: ICinematicDarkness }> = ({ roomId, darkness }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    /** The room this view has asked the engine to light objects in. */
    const litRoomRef = useRef<number | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext?.('2d');

        if (!canvas || !context) return;

        let frame = 0;
        let cleared = false;
        const innerRatio = cinematicDarknessInnerRatio(darkness.edge);
        const lightsObjects = darkness.shape >= 2 && darkness.targetId >= 0;

        const lightObjects = (opacity: number, tiles: number): boolean => {
            if (!lightsObjects) {
                endObjectLight(litRoomRef);

                return false;
            }

            const scales = roomScales(roomId);

            litRoomRef.current = roomId;

            try {
                return !!GetRoomEngine()?.setRoomObjectLight?.(roomId, darkness.targetId, darkness.targetCategory, {
                    opacity,
                    radius: cinematicDarknessRadiusPx(tiles, scales.tileScale, scales.canvasScale),
                    innerRatio,
                    allObjects: darkness.shape === 3
                });
            } catch {
                return false;
            }
        };

        const drawPlain = (state: { opacity: number; radius: number }) => {
            const width = window.innerWidth;
            const height = window.innerHeight;

            if (canvas.width !== width) canvas.width = width;
            if (canvas.height !== height) canvas.height = height;

            context.globalCompositeOperation = 'source-over';
            context.clearRect(0, 0, width, height);
            context.fillStyle = `rgba(0, 0, 0, ${state.opacity.toFixed(3)})`;
            context.fillRect(0, 0, width, height);

            const bounds = darkness.targetId >= 0 ? GetRoomObjectBounds(roomId, darkness.targetId, darkness.targetCategory) : null;

            if (bounds && state.radius > 0) {
                const scales = roomScales(roomId);
                const radius = cinematicDarknessRadiusPx(state.radius, scales.tileScale, scales.canvasScale);
                const centreX = bounds.x + bounds.width / 2;
                const centreY = darkness.shape === 0 ? bounds.y + bounds.height / 2 : bounds.y + bounds.height;
                const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);

                gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
                gradient.addColorStop(innerRatio, 'rgba(0, 0, 0, 1)');
                gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

                context.save();
                context.globalCompositeOperation = 'destination-out';
                context.translate(centreX, centreY);
                if (darkness.shape !== 0) context.scale(1, 0.5);
                context.fillStyle = gradient;
                context.beginPath();
                context.arc(0, 0, radius, 0, Math.PI * 2);
                context.fill();
                context.restore();
            }
        };

        const draw = () => {
            const now = Date.now();
            const state = cinematicDarknessFrame(darkness, now);

            if (!lightObjects(state.opacity, state.radius)) {
                drawPlain(state);
                cleared = false;
            } else if (!cleared) {
                context.clearRect(0, 0, canvas.width, canvas.height);
                cleared = true;
            }

            if (state.done) {
                useWiredCinematicStore.getState().prune(now);
                return;
            }

            frame = window.requestAnimationFrame(draw);
        };

        frame = window.requestAnimationFrame(draw);

        return () => window.cancelAnimationFrame(frame);
    }, [roomId, darkness]);

    useEffect(() => () => endObjectLight(litRoomRef), [roomId]);

    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas takes no focus without a tabindex; the rule counts the tag as focusable
    return <canvas ref={canvasRef} aria-hidden="true" className="octane-wired-cinematic__darkness" data-testid="wired-cinematic-darkness" />;
};
