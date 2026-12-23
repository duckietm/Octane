/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn(), handheld: false, layout: 0 }));

vi.mock('../../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => mocks.handheld }));
vi.mock('../../../../hooks/wired/useWiredUIKeyboardLayout', () => ({ useWiredUIKeyboardLayout: () => [mocks.layout, vi.fn()] }));

import { useWiredUIStore } from '../../../../hooks/wired/wiredUIStore';
import { WiredUIKeyboardView } from './WiredUIKeyboardView';

const sentInputs = () => mocks.send.mock.calls.map(([composer]) => composer.getMessageArray()[2]);

const show = (patch: Record<string, unknown> = {}) => {
    useWiredUIStore.getState().showWindow({ furniId: 9, type: 3, keys: [37, 38, 39, 40, 32, 66], bindWasd: true, repeatTrigger: true, ...patch });

    return useWiredUIStore.getState().windows[9];
};

const key = (type: 'keyDown' | 'keyUp', keyCode: number) => fireEvent[type](window, { keyCode });

describe('WiredUIKeyboardView', () => {
    beforeEach(() => {
        useWiredUIStore.getState().reset();
        mocks.handheld = false;
        mocks.layout = 0;
    });

    afterEach(() => {
        cleanup();
        mocks.send.mockClear();
        vi.useRealTimers();
    });

    it('sends the selected keys, WASD as the arrows, and nothing for keys it does not offer', () => {
        render(<WiredUIKeyboardView window={show()} />);

        expect(screen.getByTestId('wired-ui-keyboard')).toBeInTheDocument();

        key('keyDown', 87);
        key('keyUp', 87);
        key('keyDown', 32);
        key('keyUp', 32);
        key('keyDown', 67);
        key('keyUp', 67);

        expect(sentInputs()).toEqual(['key_up', 'key_space']);
        // The keyboard never closes itself.
        expect(useWiredUIStore.getState().windows[9].visible).toBe(true);
    });

    it('follows the AZERTY preference for the bound keys', () => {
        mocks.layout = 1;
        render(<WiredUIKeyboardView window={show()} />);

        key('keyDown', 90);
        key('keyUp', 90);
        key('keyDown', 81);
        key('keyUp', 81);

        expect(sentInputs()).toEqual(['key_up', 'key_left']);
    });

    it('repeats a held key after 500 ms every 100 ms', () => {
        vi.useFakeTimers();
        render(<WiredUIKeyboardView window={show()} />);

        key('keyDown', 39);
        act(() => {
            vi.advanceTimersByTime(499);
        });
        expect(sentInputs()).toEqual(['key_right']);

        act(() => {
            vi.advanceTimersByTime(201);
        });
        expect(sentInputs()).toEqual(['key_right', 'key_right', 'key_right']);

        key('keyUp', 39);
        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(sentInputs()).toHaveLength(3);
    });

    it('lets go of the keys on a press outside the window and takes them back on a press inside', () => {
        render(<WiredUIKeyboardView window={show()} />);

        fireEvent.pointerDown(document.body);
        key('keyDown', 32);
        expect(sentInputs()).toEqual([]);

        fireEvent.pointerDown(screen.getByTestId('wired-ui-keyboard'));
        key('keyDown', 32);
        expect(sentInputs()).toEqual(['key_space']);
    });

    it('is a pad of finger-sized keys on a phone', () => {
        mocks.handheld = true;
        render(<WiredUIKeyboardView window={show()} />);

        expect(screen.getByTestId('handheld-wired-ui-keyboard')).toBeInTheDocument();
        fireEvent.pointerDown(screen.getByTestId('handheld-wired-ui-keyboard').querySelector('[data-key="66"]') as HTMLElement);

        expect(sentInputs()).toEqual(['key_b']);
    });

    it('leaves the keys to a text field that is being typed in', () => {
        const input = document.body.appendChild(document.createElement('input'));

        input.focus();
        render(<WiredUIKeyboardView window={show()} />);
        key('keyDown', 32);

        expect(sentInputs()).toEqual([]);
        input.remove();
    });

    it('gives the keys to the keyboard shown last, and only to that one', () => {
        const sentFurni = () => mocks.send.mock.calls.map(([composer]) => composer.getMessageArray()[0]);
        const first = show();
        const { rerender } = render(<WiredUIKeyboardView key={9} window={first} />);
        const second = show({ furniId: 10 }) && useWiredUIStore.getState().windows[10];

        rerender(
            <>
                <WiredUIKeyboardView key={9} window={first} />
                <WiredUIKeyboardView key={10} window={second} />
            </>
        );
        mocks.send.mockClear();
        key('keyDown', 32);
        key('keyUp', 32);

        expect(sentFurni()).toEqual([10]);
    });
});
