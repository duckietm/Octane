import { GetRoomEngine } from '@octane/renderer';
import { type FC, useEffect, useRef } from 'react';
import { CINEMATIC_FX, cinematicFxLevel, cinematicFxShake, type ICinematicFx } from '../../../../api/wired/WiredCinematic';
import { cinematicBlurDeviation, paintCinematicFx } from '../../../../api/wired/WiredCinematicFxPainter';
import { useWiredCinematicStore } from '../../../../hooks/wired/wiredCinematicStore';

/** Dizziness: the room camera sways the room itself, so it scales with the zoom and leaves no bare edge. */
const swayCamera = (roomId: number, level: number): void => {
    try {
        GetRoomEngine()?.swayCinematicCamera?.(roomId, level);
    } catch {
        return;
    }
};

/** The shake of a shock: the engine draws the room off its place. */
const offsetRoom = (roomId: number, x: number, y: number): void => {
    try {
        GetRoomEngine()?.setCinematicEffectOffset?.(roomId, x, y);
    } catch {
        return;
    }
};

/** The canvas at the size of the screen, in device pixels up to twice the CSS ones, cleared; null without 2D. */
const prepareCanvas = (canvas: HTMLCanvasElement | null, width: number, height: number): CanvasRenderingContext2D | null => {
    const context = canvas?.getContext?.('2d');

    if (!canvas || !context) return null;

    const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);

    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    return context;
};

/**
 * The camera fx of op 75 over the room (AIR CinematicCameraView): damage, poison, flash, heal, shock and low health
 * drawn on a canvas each frame, blur as a backdrop blur under it, dizziness and the shake of a shock as movements of
 * the room itself. Finished fx leave the store.
 */
export const WiredCinematicFxView: FC<{ fx: readonly ICinematicFx[]; roomId: number }> = ({ fx, roomId }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const blurRef = useRef<HTMLDivElement>(null);
    const dizzy = fx.some((entry) => entry.type === CINEMATIC_FX.DIZZINESS);
    const shaking = fx.some((entry) => entry.type === CINEMATIC_FX.SHOCK && entry.shake);
    const blurred = fx.some((entry) => entry.type === CINEMATIC_FX.BLUR);

    useEffect(() => {
        let frame = 0;
        let lastPrune = 0;
        const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

        const draw = () => {
            const now = Date.now();
            const width = window.innerWidth;
            const height = window.innerHeight;
            const context = prepareCanvas(canvasRef.current, width, height);

            for (const entry of fx) {
                if (context) paintCinematicFx(context, width, height, entry, now, still);

                if (entry.type === CINEMATIC_FX.DIZZINESS) swayCamera(roomId, cinematicFxLevel(entry, now) ?? 0);

                if (entry.type === CINEMATIC_FX.SHOCK && entry.shake) {
                    const { x, y } = cinematicFxShake(entry, now);

                    offsetRoom(roomId, x, y);
                }

                if (entry.type === CINEMATIC_FX.BLUR && blurRef.current) {
                    const blur = `blur(${cinematicBlurDeviation(cinematicFxLevel(entry, now) ?? 0).toFixed(2)}px)`;

                    blurRef.current.style.backdropFilter = blur;
                    blurRef.current.style.setProperty('-webkit-backdrop-filter', blur);
                }
            }

            if (now - lastPrune > 250) {
                lastPrune = now;
                useWiredCinematicStore.getState().prune(now);
            }

            frame = window.requestAnimationFrame(draw);
        };

        draw();

        return () => window.cancelAnimationFrame(frame);
    }, [fx, roomId]);

    useEffect(() => {
        if (!dizzy) return;

        return () => swayCamera(roomId, 0);
    }, [dizzy, roomId]);

    useEffect(() => {
        if (!shaking) return;

        return () => offsetRoom(roomId, 0, 0);
    }, [shaking, roomId]);

    return (
        <div aria-hidden="true" className="octane-wired-cinematic__fx" data-testid="wired-cinematic-fx">
            {blurred && <div ref={blurRef} className="octane-wired-cinematic__fx-blur" data-testid="wired-cinematic-blur" />}
            <canvas ref={canvasRef} className="octane-wired-cinematic__fx-canvas" />
        </div>
    );
};
