import { CINEMATIC_FX, cinematicFxLevel, type ICinematicFx } from './WiredCinematic';

export type CinematicFxCanvas = Pick<
    CanvasRenderingContext2D,
    'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineCap' | 'lineJoin' | 'fillRect' | 'createLinearGradient' | 'beginPath' | 'moveTo' | 'lineTo' | 'stroke'
>;

type Rgb = readonly [number, number, number];

const DAMAGE_EDGE: Rgb = [212, 16, 16];
const POISON_FILL: Rgb = [104, 165, 35];
const POISON_EDGE: Rgb = [48, 176, 36];
const FLASH_FILL: Rgb = [255, 255, 255];
const HEAL_FILL: Rgb = [216, 255, 222];
const HEAL_EDGE: Rgb = [178, 255, 211];
const SHOCK_FILL: Rgb = [201, 249, 255];
const SHOCK_EDGE: Rgb = [126, 234, 255];
const SHOCK_LINE: Rgb = [197, 251, 255];
const LOW_HEALTH_EDGE: Rgb = [155, 0, 20];

/** The bands of the glow, as a part of the shorter side of the screen. */
const EDGE_RATIO = 0.24;
const LINE_INSET = 12;
const LINE_STEP = 24;

/** AIR's largest blur, a box of this many pixels drawn twice; CSS wants the deviation of the same spread. */
const MAX_BLUR_BOX = 20;
const BOX_TO_DEVIATION = 1 / Math.sqrt(6);

const color = ([red, green, blue]: Rgb, alpha: number): string => `rgba(${red}, ${green}, ${blue}, ${Math.max(0, Math.min(1, alpha)).toFixed(4)})`;

const fill = (context: CinematicFxCanvas, width: number, height: number, rgb: Rgb, alpha: number): void => {
    context.fillStyle = color(rgb, alpha);
    context.fillRect(0, 0, width, height);
};

/** A glow along the four edges: one straight band each, laid over each other in the corners. */
const glow = (context: CinematicFxCanvas, width: number, height: number, rgb: Rgb, alpha: number): void => {
    const size = Math.min(width, height) * EDGE_RATIO;

    const band = (fromX: number, fromY: number, toX: number, toY: number, x: number, y: number, bandWidth: number, bandHeight: number) => {
        const gradient = context.createLinearGradient(fromX, fromY, toX, toY);

        gradient.addColorStop(0, color(rgb, alpha));
        gradient.addColorStop(1, color(rgb, 0));
        context.fillStyle = gradient;
        context.fillRect(x, y, bandWidth, bandHeight);
    };

    band(0, 0, 0, size, 0, 0, width, size);
    band(0, height, 0, height - size, 0, height - size, width, size);
    band(0, 0, size, 0, 0, 0, size, height);
    band(width, 0, width - size, 0, width - size, 0, size, height);
};

/** The crackling line down both sides, its corners swinging with the age of the shock. */
const electricEdges = (context: CinematicFxCanvas, width: number, height: number, age: number, alpha: number): void => {
    context.strokeStyle = color(SHOCK_LINE, alpha * 0.8);
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    for (const x of [LINE_INSET, width - LINE_INSET]) {
        context.beginPath();
        context.moveTo(x, 0);

        for (let y = LINE_STEP; y < height; y += LINE_STEP) context.lineTo(x + Math.sin(y * 2.13 + age * 0.04) * 10, y);

        context.stroke();
    }
};

/** How bright a shock is at this age: a fast flicker between a quarter and full. */
export const cinematicShockFlicker = (age: number): number => 0.25 + 0.75 * Math.abs(Math.sin(age * 0.065));

/** The double beat of low health, once a second. */
export const cinematicHeartbeat = (age: number): number => {
    const phase = (age * Math.PI * 2) / 1000;

    return Math.min(1, 0.18 + Math.max(0, Math.sin(phase)) ** 8 + 0.65 * Math.max(0, Math.sin(phase - 1.2)) ** 14);
};

/** The middle of the flicker, for players who asked their system for less motion. */
const STILL_FLICKER = 0.25 + (0.75 * 2) / Math.PI;

/**
 * Draws one camera fx over a screen of `width` by `height`, as AIR CinematicCameraView does. Dizziness and blur draw
 * nothing. With `still` the shock neither flickers nor crackles.
 */
export const paintCinematicFx = (context: CinematicFxCanvas, width: number, height: number, fx: ICinematicFx, now: number, still = false): void => {
    const level = cinematicFxLevel(fx, now) ?? 0;

    if (level <= 0) return;

    const age = now - fx.bornAt;

    switch (fx.type) {
        case CINEMATIC_FX.DAMAGE:
            glow(context, width, height, DAMAGE_EDGE, level * 0.9);
            return;
        case CINEMATIC_FX.POISON:
            fill(context, width, height, POISON_FILL, level * 0.15);
            glow(context, width, height, POISON_EDGE, level * (0.45 + 0.2 * Math.sin(age * 0.005)));
            return;
        case CINEMATIC_FX.FLASH:
            fill(context, width, height, FLASH_FILL, level * 0.7);
            return;
        case CINEMATIC_FX.HEAL:
            fill(context, width, height, HEAL_FILL, level * 0.15);
            glow(context, width, height, HEAL_EDGE, level * 0.7);
            return;
        case CINEMATIC_FX.SHOCK: {
            const alpha = level * (still ? STILL_FLICKER : cinematicShockFlicker(age));

            fill(context, width, height, SHOCK_FILL, alpha * 0.2);
            glow(context, width, height, SHOCK_EDGE, alpha);
            electricEdges(context, width, height, still ? 0 : age, alpha);
            return;
        }
        case CINEMATIC_FX.LOW_HEALTH:
            glow(context, width, height, LOW_HEALTH_EDGE, level * cinematicHeartbeat(age));
            return;
    }
};

/** The CSS blur, in pixels, of a blur fx at this level. */
export const cinematicBlurDeviation = (level: number): number => MAX_BLUR_BOX * level * BOX_TO_DEVIATION;
