/* @vitest-environment jsdom */

import { readFileSync } from 'node:fs';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const scene = vi.hoisted(() => ({
    destroy: vi.fn(),
    create: vi.fn()
}));

vi.mock('../../api/hotel-view/HotelChristmasScene', () => ({ createHotelChristmasScene: scene.create }));

import { OctaneLogger } from '@octane/renderer';
import { HOTEL_VIEW_SNOW_CAP_FILTER_ID, HotelViewChristmasView } from './HotelViewChristmasView';

afterEach(() => {
    cleanup();
    scene.create.mockReset();
    scene.destroy.mockReset();
    vi.mocked(OctaneLogger.warn).mockClear();
});

describe('HotelViewChristmasView', () => {
    it('starts the Pixi scene in its own box and stops it when it goes', async () => {
        scene.create.mockResolvedValue({ destroy: scene.destroy });

        const { unmount } = render(<HotelViewChristmasView className="is-handheld" />);
        const host = screen.getByTestId('hotelview-christmas');

        expect(host).toHaveClass('hotelview-christmas', 'is-handheld');
        expect(scene.create).toHaveBeenCalledWith(host, false);

        await waitFor(() => expect(scene.create.mock.results[0]?.type).toBe('return'));
        await Promise.resolve();
        unmount();

        expect(scene.destroy).toHaveBeenCalledTimes(1);
    });

    it('stops a scene that finishes starting after the view is gone', async () => {
        let finish: (value: { destroy: () => void }) => void = () => undefined;

        scene.create.mockReturnValue(new Promise((resolve) => (finish = resolve)));

        const { unmount } = render(<HotelViewChristmasView />);

        unmount();
        finish({ destroy: scene.destroy });

        await waitFor(() => expect(scene.destroy).toHaveBeenCalledTimes(1));
    });

    it('stays an empty layer when PixiJS cannot start', async () => {
        scene.create.mockRejectedValue(new Error('no WebGL'));

        render(<HotelViewChristmasView />);

        await waitFor(() => expect(OctaneLogger.warn).toHaveBeenCalled());
        expect(screen.getByTestId('hotelview-christmas')).toBeEmptyDOMElement();
    });

    it('brings the snow-cap filter the scene artwork is drawn through', () => {
        scene.create.mockReturnValue(new Promise(() => undefined));

        const { container } = render(<HotelViewChristmasView />);
        const filter = container.querySelector(`filter#${HOTEL_VIEW_SNOW_CAP_FILTER_ID}`);

        expect(filter).toBeTruthy();
        expect(filter?.querySelectorAll('feOffset')).toHaveLength(2);
        expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });

    it('lets the snow lie on the desktop toolbar, without a gap', () => {
        const read = (path: string) => readFileSync(`src/css/${path}`, 'utf8');
        const toolbarHeight = /\.octane-toolbar-hobba \{[^}]*?\bheight: (\d+px);/.exec(read('toolbar/ToolBar.css'))?.[1];
        const desktop = read('hotelview/HotelViewChristmas.css').split('@media not')[1];

        expect(toolbarHeight).toBeTruthy();
        expect(/\.hotelview-christmas \{\s*bottom: (\d+px);/.exec(desktop)?.[1]).toBe(toolbarHeight);
        expect(desktop).toMatch(/\.is-toolbar-opaque > \.hotelview-christmas \{\s*bottom: 0;/);
    });
});
