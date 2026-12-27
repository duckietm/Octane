import { CreateLinkEvent } from '@octane/renderer';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ current: null as { name: string; text: string; local?: boolean } | null }));

vi.mock('../../hooks', () => ({
    useHelpBubbles: () => ({ current: mocks.current, isLast: true, closeBubble: vi.fn(), skipBubble: vi.fn() })
}));

import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldHudStore } from '../../state/handheldHudStore';
import { useHandheldStore } from '../../state/handheldStore';
import { UiHelpBubblesView } from './UiHelpBubblesView';

vi.mock('@octane/renderer', async (importOriginal) => ({ ...(await importOriginal<object>()), CreateLinkEvent: vi.fn() }));

/** The navigator icon the bubble points at, with a size (jsdom lays nothing out). */
const addAnchor = (className = 'icon-rooms') => {
    const element = document.createElement('div');

    element.className = className;
    element.getBoundingClientRect = () => ({ left: 40, top: 500, width: 40, height: 40, right: 80, bottom: 540, x: 40, y: 500, toJSON: () => ({}) }) as DOMRect;
    document.body.appendChild(element);
};

describe('UiHelpBubblesView', () => {
    afterEach(() => {
        cleanup();
        document.body.innerHTML = '';
        vi.mocked(CreateLinkEvent).mockClear();
        vi.useRealTimers();
        act(() => {
            useHandheldStore.setState({ layout: DESKTOP_LAYOUT });
            useHandheldHudStore.setState({ chatOpen: false });
        });
    });

    it('opens the Me menu for an entry of it, and opens it again when a click beside it closed it', () => {
        vi.useFakeTimers();
        mocks.current = { name: 'clothes', text: 'Here' };
        const { unmount } = render(<UiHelpBubblesView />);

        expect(CreateLinkEvent).toHaveBeenLastCalledWith('toolbar/memenu/open');
        expect(document.querySelector('.octane-help-bubble')).toBeNull();

        addAnchor('icon-me-clothing');
        act(() => vi.advanceTimersByTime(4000));
        expect(document.querySelector('.octane-help-bubble')).not.toBeNull();

        vi.mocked(CreateLinkEvent).mockClear();
        document.querySelector('.icon-me-clothing')?.remove();
        act(() => vi.advanceTimersByTime(250));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('toolbar/memenu/open');

        unmount();
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('toolbar/memenu/close');
    });

    it('brings the dock of a phone back when the composer is in its place', () => {
        act(() => {
            useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } });
            useHandheldHudStore.setState({ chatOpen: true });
        });
        mocks.current = { name: 'NAVIGATOR', text: 'Here' };
        render(<UiHelpBubblesView />);

        expect(useHandheldHudStore.getState().chatOpen).toBe(false);
        expect(CreateLinkEvent).not.toHaveBeenCalled();
    });

    it('dims the client around the element for a step of the server script', () => {
        addAnchor();
        mocks.current = { name: 'NAVIGATOR', text: 'Here' };
        render(<UiHelpBubblesView />);

        expect(document.querySelector('.octane-help-bubble')).not.toBeNull();
        expect(document.querySelectorAll('.octane-help-bubbles__dim')).toHaveLength(4);
    });

    it("leaves the rest of the client clickable around this client's own hint", () => {
        addAnchor();
        mocks.current = { name: 'NAVIGATOR', text: 'Here', local: true };
        render(<UiHelpBubblesView />);

        expect(document.querySelector('.octane-help-bubble')).not.toBeNull();
        expect(document.querySelectorAll('.octane-help-bubbles__dim')).toHaveLength(0);
    });
});
