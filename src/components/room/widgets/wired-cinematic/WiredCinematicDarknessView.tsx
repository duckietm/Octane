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

/**
 * Op 79 (AIR CinematicCameraView.onRenderDarkness): the room darkened at the given opacity, with a light round the
 * spot target (circle, or isometric: an ellipse half as high) whose edge is hard, soft or very soft. No target, or
 * one that left, keeps the whole room dark. Opacity and radius tween over the transition; shapes 2 and 3 (lighting
 * the object itself / everything inside the radius) are drawn as the isometric light.
 */
export const WiredCinematicDarknessView: FC<{ roomId: number; darkness: ICinematicDarkness }> = ({ roomId, darkness }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext?.('2d');

        if (!canvas || !context) return;

        let frame = 0;

        const draw = () => {
            const now = Date.now();
            const state = cinematicDarknessFrame(darkness, now);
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
                const inner = cinematicDarknessInnerRatio(darkness.edge);

                gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
                gradient.addColorStop(inner, 'rgba(0, 0, 0, 1)');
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

            if (state.done) {
                useWiredCinematicStore.getState().prune(now);
                return;
            }

            frame = window.requestAnimationFrame(draw);
        };

        frame = window.requestAnimationFrame(draw);

        return () => window.cancelAnimationFrame(frame);
    }, [roomId, darkness]);

    return <canvas ref={canvasRef} aria-hidden="true" className="octane-wired-cinematic__darkness" data-testid="wired-cinematic-darkness" />;
};
