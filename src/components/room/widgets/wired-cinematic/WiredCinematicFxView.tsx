import { GetRenderer } from '@octane/renderer';
import { type FC, useEffect, useRef } from 'react';
import { CINEMATIC_FX, cinematicFxLevel, type ICinematicFx } from '../../../../api/wired/WiredCinematic';
import { useWiredCinematicStore } from '../../../../hooks/wired/wiredCinematicStore';

/** The pulse of poison and the heartbeat of low health (AIR CinematicCameraView). */
const pulse = (now: number, periodMs: number): number => 0.5 + 0.5 * Math.sin((now / periodMs) * Math.PI * 2);

const heartbeat = (now: number): number => {
    const phase = (now % 1100) / 1100;

    if (phase < 0.12) return Math.sin((phase / 0.12) * Math.PI);
    if (phase > 0.2 && phase < 0.32) return 0.7 * Math.sin(((phase - 0.2) / 0.12) * Math.PI);

    return 0;
};

/** The opacity of one fx layer at `level` (0-1), after its own rhythm. */
export const cinematicFxOpacity = (type: number, level: number, now: number): number => {
    switch (type) {
        case CINEMATIC_FX.DAMAGE:
            return level * 0.9;
        case CINEMATIC_FX.POISON:
            return level * (0.55 + 0.45 * pulse(now, 1400));
        case CINEMATIC_FX.FLASH:
            return level * 0.7;
        case CINEMATIC_FX.HEAL:
            return level * 0.8;
        case CINEMATIC_FX.SHOCK:
            return level * (0.6 + 0.4 * (Math.floor(now / 60) % 2));
        case CINEMATIC_FX.LOW_HEALTH:
            return level * (0.35 + 0.65 * heartbeat(now));
        default:
            return level;
    }
};

/** Dizziness: the room view wobbles (AIR x = sin(t·0.0018)·36·s, y = sin(t·0.0024)·18·s). */
export const cinematicWobble = (level: number, now: number): { x: number; y: number } => ({
    x: Math.round(Math.sin(now * 0.0018) * 36 * level),
    y: Math.round(Math.sin(now * 0.0024) * 18 * level)
});

const roomCanvas = (): HTMLCanvasElement | null => {
    try {
        return (GetRenderer()?.canvas as HTMLCanvasElement) ?? null;
    } catch {
        return null;
    }
};

/**
 * The camera fx of op 75 drawn over the room in CSS: damage, poison, flash, heal, shock and low health as coloured
 * fills and vignettes, blur as a backdrop blur, dizziness as a wobble of the room canvas. One layer per type, its
 * opacity set each frame from the fx's envelope; finished fx leave the store.
 */
export const WiredCinematicFxView: FC<{ fx: readonly ICinematicFx[] }> = ({ fx }) => {
    const layers = useRef<Map<number, HTMLDivElement>>(new Map());

    useEffect(() => {
        let frame = 0;
        let lastPrune = 0;
        const canvas = roomCanvas();

        const draw = () => {
            const now = Date.now();

            for (const entry of fx) {
                const level = cinematicFxLevel(entry, now) ?? 0;
                const layer = layers.current.get(entry.type);

                if (entry.type === CINEMATIC_FX.DIZZINESS) {
                    if (canvas) {
                        const wobble = cinematicWobble(level, now);

                        canvas.style.translate = level > 0 ? `${wobble.x}px ${wobble.y}px` : '';
                    }

                    continue;
                }

                if (!layer) continue;

                if (entry.type === CINEMATIC_FX.BLUR) {
                    const blur = `blur(${(20 * level).toFixed(1)}px)`;

                    layer.style.backdropFilter = blur;
                    layer.style.setProperty('-webkit-backdrop-filter', blur);
                    continue;
                }

                layer.style.opacity = cinematicFxOpacity(entry.type, level, now).toFixed(3);
            }

            if (now - lastPrune > 250) {
                lastPrune = now;
                useWiredCinematicStore.getState().prune(now);
            }

            frame = window.requestAnimationFrame(draw);
        };

        frame = window.requestAnimationFrame(draw);

        return () => {
            window.cancelAnimationFrame(frame);

            if (canvas) canvas.style.translate = '';
        };
    }, [fx]);

    return (
        <div aria-hidden="true" className="octane-wired-cinematic__fx" data-testid="wired-cinematic-fx">
            {fx
                .filter((entry) => entry.type !== CINEMATIC_FX.DIZZINESS)
                .map((entry) => (
                    <div
                        key={entry.type}
                        ref={(element) => {
                            if (element) layers.current.set(entry.type, element);
                            else layers.current.delete(entry.type);
                        }}
                        className={`octane-wired-cinematic__fx-layer is-type-${entry.type}`}
                        data-fx={entry.type}
                    />
                ))}
        </div>
    );
};
