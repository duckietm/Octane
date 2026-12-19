import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HotelDayNightSceneView } from './HotelDayNightSceneView';

const { config, createLinkEvent } = vi.hoisted(() => ({
    config: {} as Record<string, unknown>,
    createLinkEvent: vi.fn()
}));

vi.mock('../../api', () => ({
    CreateLinkEvent: createLinkEvent,
    GetConfigurationValue: (key: string) => config[key],
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

vi.mock('../../common', () => ({
    BaseButton: (props: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...props} />
}));

const at = (hour: number, minute = 0) => new Date(2026, 5, 1, hour, minute);
const sources = (container: HTMLElement) => Array.from(container.querySelectorAll('img')).map((img) => img.getAttribute('src'));

describe('HotelDayNightSceneView', () => {
    beforeEach(() => {
        config['hotelview.daynight.assets.url'] = 'https://cdn.example/daynight/';
        config['hotelview.daynight.rooms'] = { pool: 42 };
        createLinkEvent.mockClear();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('draws the day hotel from the asset folder', () => {
        const { container } = render(<HotelDayNightSceneView time={at(13)} />);

        expect(screen.getByTestId('hotelview-daynight-scene').dataset.look).toBe('day');
        expect(sources(container)).toEqual(
            expect.arrayContaining([
                'https://cdn.example/daynight/stretch/stretch_blue.png',
                'https://cdn.example/daynight/hotelview-orange.png',
                'https://cdn.example/daynight/common/orange/pool.gif'
            ])
        );
    });

    it('draws the night hotel with its door at night', () => {
        const { container } = render(<HotelDayNightSceneView time={at(2)} />);

        expect(screen.getByTestId('hotelview-daynight-scene').dataset.look).toBe('night');
        expect(sources(container)).toEqual(
            expect.arrayContaining([
                'https://cdn.example/daynight/common/night/hotelview-night.png',
                'https://cdn.example/daynight/common/night/night-door.gif',
                'https://cdn.example/daynight/common/night/night-pool.gif'
            ])
        );
    });

    it('blends the tint pictures as the schedule says', () => {
        const { container } = render(<HotelDayNightSceneView time={at(19)} />);
        const tints = Array.from(container.querySelectorAll<HTMLImageElement>('img.is-tint'));
        const last = tints[tints.length - 1];

        expect(last.getAttribute('src')).toBe('https://cdn.example/daynight/hours/light/p.png');
        expect(last.style.mixBlendMode).toBe('color-dodge');
        expect(last.style.filter).toBe('brightness(0.6)');
    });

    it('makes only rooms with a room id clickable', () => {
        render(<HotelDayNightSceneView time={at(13)} />);

        expect(screen.getAllByRole('button')).toHaveLength(1);

        fireEvent.click(screen.getByRole('button', { name: 'Pool' }));

        expect(createLinkEvent).toHaveBeenCalledWith('navigator/goto/42');
    });

    it('gives the configured rooms a tap area over the picture when fitted into a box (phone)', () => {
        const { container } = render(<HotelDayNightSceneView fitted time={at(13)} />);

        expect(screen.getByTestId('hotelview-daynight-scene').className).toContain('is-fitted');
        expect(sources(container)).toContain('https://cdn.example/daynight/common/orange/pool.gif');
        expect(screen.getAllByRole('button')).toHaveLength(1);

        const pool = screen.getByRole('button', { name: 'Pool' });

        expect(pool.className).toContain('octane-daynight-tap');

        fireEvent.click(pool);

        expect(createLinkEvent).toHaveBeenCalledWith('navigator/goto/42');
    });

    it('lets the ghost out in the night only, not in the evening', () => {
        const { container, rerender } = render(<HotelDayNightSceneView slot={2} />);

        expect(container.querySelector('.octane-daynight-ghost > img')).not.toBeNull();

        // 21:00 is the evening: stars and moon, no ghost yet.
        rerender(<HotelDayNightSceneView slot={42} />);

        expect(container.querySelector('.octane-daynight-stack:not(.is-leaving) .octane-daynight-moon')).not.toBeNull();
        expect(container.querySelector('.octane-daynight-stack:not(.is-leaving) .octane-daynight-ghost')).toBeNull();
    });

    it('fills the night sky and the gardens with life', () => {
        const { container } = render(<HotelDayNightSceneView slot={2} />);

        expect(container.querySelectorAll('.octane-daynight-stars > i')).toHaveLength(3);
        expect(container.querySelector('.octane-daynight-shooting-star')).not.toBeNull();
        expect(container.querySelector('.octane-daynight-moon')).not.toBeNull();
        expect(container.querySelector('.octane-daynight-sun')).toBeNull();
        expect(container.querySelectorAll('.octane-daynight-fireflies > i').length).toBeGreaterThan(10);
        const ghost = container.querySelector<HTMLImageElement>('.octane-daynight-ghost > img');

        expect(ghost?.getAttribute('src')).toContain('daynight_ghosts');
        expect(Number(ghost?.dataset.ghost)).toBeGreaterThanOrEqual(1);
        expect(Number(ghost?.dataset.ghost)).toBeLessThanOrEqual(16);
    });

    it('sends a different ghost on every pass, not on every bob', () => {
        const { container } = render(<HotelDayNightSceneView slot={2} />);
        const flight = container.querySelector('.octane-daynight-ghost') as HTMLElement;
        const picture = () => container.querySelector<HTMLImageElement>('.octane-daynight-ghost > img');
        const first = picture()?.dataset.ghost;

        // jsdom has no unprefixed animation styles, so React listens for the webkit-prefixed event there.
        fireEvent(picture() as HTMLImageElement, new Event('webkitAnimationIteration', { bubbles: true }));

        expect(picture()?.dataset.ghost).toBe(first);

        fireEvent(flight, new Event('webkitAnimationIteration', { bubbles: true }));

        expect(picture()?.dataset.ghost).not.toBe(first);
    });

    it('shows the sun by day, in the tone of the hour', () => {
        const { container, rerender } = render(<HotelDayNightSceneView slot={26} />);

        expect(container.querySelector('.octane-daynight-sun')?.getAttribute('data-tone')).toBe('day');
        expect(container.querySelector('.octane-daynight-stars')).toBeNull();
        expect(container.querySelector('.octane-daynight-fireflies')).toBeNull();
        expect(container.querySelector('.octane-daynight-ghost')).toBeNull();

        rerender(<HotelDayNightSceneView slot={36} />);

        expect(container.querySelector('.octane-daynight-stack:not(.is-leaving) .octane-daynight-sun')?.getAttribute('data-tone')).toBe('sunset');
    });

    it('draws only the pictures when the effects are off', () => {
        config['hotelview.daynight.effects.enabled'] = false;

        const { container } = render(<HotelDayNightSceneView slot={2} />);

        expect(container.querySelector('.octane-daynight-stars, .octane-daynight-moon, .octane-daynight-fireflies, .octane-daynight-ghost')).toBeNull();
        expect(sources(container)).toContain('https://cdn.example/daynight/common/night/hotelview-night.png');

        delete config['hotelview.daynight.effects.enabled'];
    });

    it('fades the old time of day out over the new one, as a picture without buttons', () => {
        vi.useFakeTimers();

        const { container, rerender } = render(<HotelDayNightSceneView slot={26} />);

        expect(container.querySelectorAll('.octane-daynight-stack')).toHaveLength(1);

        rerender(<HotelDayNightSceneView slot={2} />);

        const leaving = container.querySelector('.octane-daynight-stack.is-leaving');

        expect(container.querySelectorAll('.octane-daynight-stack')).toHaveLength(2);
        expect(leaving?.querySelector('img')?.getAttribute('src')).toContain('stretch_blue.png');
        expect(leaving?.querySelector('button')).toBeNull();
        expect(screen.getAllByRole('button')).toHaveLength(1);

        act(() => {
            vi.advanceTimersByTime(1700);
        });

        expect(container.querySelectorAll('.octane-daynight-stack')).toHaveLength(1);
    });

    it('does not fade between half hours that look the same', () => {
        const { container, rerender } = render(<HotelDayNightSceneView slot={24} />);

        rerender(<HotelDayNightSceneView slot={25} />);

        expect(container.querySelectorAll('.octane-daynight-stack')).toHaveLength(1);
    });

    it('follows the clock into the next half hour', () => {
        vi.useFakeTimers();
        vi.setSystemTime(at(19, 59));

        render(<HotelDayNightSceneView />);

        expect(screen.getByTestId('hotelview-daynight-scene').dataset.look).toBe('day');

        act(() => {
            vi.advanceTimersByTime(62_000);
        });

        expect(screen.getByTestId('hotelview-daynight-scene').dataset.look).toBe('night');
    });
});
