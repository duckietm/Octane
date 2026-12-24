import { describe, expect, it } from 'vitest';
import { CINEMATIC_FX, type ICinematicFx } from './WiredCinematic';
import { type CinematicFxCanvas, cinematicHeartbeat, cinematicShockFlicker, paintCinematicFx } from './WiredCinematicFxPainter';

const record = () => {
    const rects: { style: string; box: number[] }[] = [];
    const points: number[][] = [];
    const context = {
        fillStyle: '' as unknown,
        strokeStyle: '' as unknown,
        createLinearGradient: () => {
            const stops: string[] = [];

            return { stops, addColorStop: (_offset: number, stop: string) => stops.push(stop) };
        },
        fillRect(...box: number[]) {
            const style = this.fillStyle as string | { stops: string[] };

            rects.push({ style: typeof style === 'string' ? style : style.stops.join(' > '), box });
        },
        beginPath: () => {},
        moveTo: (...point: number[]) => points.push(point),
        lineTo: (...point: number[]) => points.push(point),
        stroke: () => {}
    };

    return { context: context as unknown as CinematicFxCanvas & { strokeStyle: string }, rects, points };
};

const effect = (type: number): ICinematicFx => ({
    type,
    strength: 1,
    durationMs: 0,
    fadeInMs: 0,
    startedAt: 0,
    fromStrength: 1,
    bornAt: 0,
    shake: false,
    fadeOut: null
});

describe('cinematic fx painter', () => {
    it('draws heal mint green: a light fill and a band along each edge of a quarter of the shorter side', () => {
        const { context, rects } = record();

        paintCinematicFx(context, 1000, 500, effect(CINEMATIC_FX.HEAL), 0);

        expect(rects[0]).toEqual({ style: 'rgba(216, 255, 222, 0.1500)', box: [0, 0, 1000, 500] });
        expect(rects.slice(1).map((rect) => rect.box)).toEqual([
            [0, 0, 1000, 120],
            [0, 380, 1000, 120],
            [0, 0, 120, 500],
            [880, 0, 120, 500]
        ]);
        expect(rects[1].style).toBe('rgba(178, 255, 211, 0.7000) > rgba(178, 255, 211, 0.0000)');
    });

    it('draws the electric line of a shock down both sides, a corner every 24 pixels', () => {
        const { context, points } = record();
        const age = 40;

        paintCinematicFx(context, 1000, 100, effect(CINEMATIC_FX.SHOCK), age);

        const line = (x: number) => [[x, 0], ...[24, 48, 72, 96].map((y) => [x + Math.sin(y * 2.13 + age * 0.04) * 10, y])];

        expect(points).toEqual([...line(12), ...line(988)]);
        expect(context.strokeStyle).toBe(`rgba(197, 251, 255, ${(cinematicShockFlicker(age) * 0.8).toFixed(4)})`);
    });

    it('holds a shock still for players who want less motion', () => {
        const first = record();
        const second = record();

        paintCinematicFx(first.context, 400, 100, effect(CINEMATIC_FX.SHOCK), 10, true);
        paintCinematicFx(second.context, 400, 100, effect(CINEMATIC_FX.SHOCK), 33, true);

        expect(second.rects).toEqual(first.rects);
        expect(second.points).toEqual(first.points);
    });

    it('leaves dizziness and blur to the room and the backdrop', () => {
        const { context, rects } = record();

        paintCinematicFx(context, 400, 100, effect(CINEMATIC_FX.DIZZINESS), 0);
        paintCinematicFx(context, 400, 100, effect(CINEMATIC_FX.BLUR), 0);

        expect(rects).toEqual([]);
    });

    it('beats once a second and flickers between a quarter and full', () => {
        expect(cinematicHeartbeat(250)).toBeCloseTo(cinematicHeartbeat(1250));
        expect(cinematicHeartbeat(250)).toBe(1);
        expect(cinematicHeartbeat(750)).toBeCloseTo(0.18);
        expect(cinematicShockFlicker(0)).toBe(0.25);
        expect(cinematicShockFlicker(Math.PI / 2 / 0.065)).toBeCloseTo(1);
    });
});
