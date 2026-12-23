/* @vitest-environment jsdom */

import { CinematicSpeechCompletedComposer, SkipCameraControlComposer } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    send: vi.fn(),
    handheld: false,
    canModify: false,
    playTest: false
}));

vi.mock('../../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    GetRoomObjectBounds: () => ({ x: 480, y: 400, width: 40, height: 80 }),
    RoomWidgetUpdateRoomObjectEvent: { FURNI_REMOVED: 'RWUROE_FURNI_REMOVED', USER_REMOVED: 'RWUROE_USER_REMOVED' }
}));
vi.mock('../../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));
vi.mock('../../../../api/octane/session/GetRoomSession', () => ({
    GetRoomSession: () => ({ roomId: 5, userDataManager: { getUserDataByIndex: () => ({ name: 'Ann', type: 1, figure: '' }) } })
}));
vi.mock('../../../../common', () => ({
    LayoutAvatarImageView: () => null,
    LayoutPetImageView: () => null,
    LayoutRoomObjectImageView: () => null
}));
vi.mock('../../../../hooks', () => ({ useRoom: () => ({ roomSession: { playTestMode: false } }) }));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => mocks.handheld }));
vi.mock('../../../../hooks/wired-tools', () => ({
    useWiredToolsState: () => ({ roomSettings: { canModify: mocks.canModify }, accountPreferences: { playTestMode: mocks.playTest } })
}));

import { CINEMATIC_OP } from '../../../../api/wired/WiredCinematic';
import { useWiredCinematicStore } from '../../../../hooks/wired/wiredCinematicStore';
import { WiredCinematicView } from './WiredCinematicView';

const control = (allowSkip: boolean) => ({ code: CINEMATIC_OP.CONTROL, params: [0, 0, 0, 0, 0, 0, allowSkip ? 1 : 0, 0, 0, 0], text: '' });

const receive = (operations: { code: number; params: number[]; text: string }[]) =>
    act(() => {
        useWiredCinematicStore.getState().receive(5, operations, true, Date.now());
    });

const completions = () =>
    mocks.send.mock.calls
        .map(([composer]) => composer)
        .filter((composer) => composer instanceof CinematicSpeechCompletedComposer)
        .map((composer) => (composer as { getMessageArray(): unknown[] }).getMessageArray());

describe('WiredCinematicView', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mocks.send.mockClear();
        mocks.handheld = false;
        mocks.canModify = false;
        mocks.playTest = false;
        useWiredCinematicStore.getState().reset();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('keeps the bars out while the camera is free', () => {
        render(<WiredCinematicView />);

        expect(screen.getByTestId('wired-cinematic-top')).not.toHaveClass('is-active');
        expect(screen.queryByTestId('wired-cinematic-indicator')).toBeNull();
        expect(screen.queryByTestId('wired-cinematic-skip')).toBeNull();
    });

    it('shows the bars and the sign, and no skip when neither the box nor the rights allow it', () => {
        render(<WiredCinematicView />);
        receive([control(false)]);

        expect(screen.getByTestId('wired-cinematic-top')).toHaveClass('is-active');
        expect(screen.getByTestId('wired-cinematic-bottom')).toHaveClass('is-active');
        expect(screen.getByTestId('wired-cinematic-indicator')).toHaveTextContent('WIRED-CAMERA');
        expect(screen.queryByTestId('wired-cinematic-skip')).toBeNull();
    });

    it('lets a writer skip outside play test, and only asks the server', () => {
        mocks.canModify = true;
        render(<WiredCinematicView />);
        receive([control(false)]);

        fireEvent.click(screen.getByTestId('wired-cinematic-skip'));

        expect(mocks.send.mock.calls.filter(([composer]) => composer instanceof SkipCameraControlComposer)).toHaveLength(1);
        expect(useWiredCinematicStore.getState().controlled).toBe(true);
    });

    it('hides the writer skip in play test, but not one the box allows', () => {
        mocks.canModify = true;
        mocks.playTest = true;
        const view = render(<WiredCinematicView />);

        receive([control(false)]);
        expect(screen.queryByTestId('wired-cinematic-skip')).toBeNull();

        receive([control(true)]);
        view.rerender(<WiredCinematicView />);
        expect(screen.getByTestId('wired-cinematic-skip')).toHaveTextContent('Skip');
    });

    it('draws the phone bars on a phone', () => {
        mocks.handheld = true;
        render(<WiredCinematicView />);
        receive([control(true)]);

        expect(screen.getByTestId('wired-cinematic-top')).toHaveClass('octane-handheld-cinematic-bar');
        expect(screen.getByTestId('wired-cinematic-skip')).toHaveClass('octane-handheld-cinematic-bar__skip');
    });

    it('reveals a bubble, completes it with Next once', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 1, 100, 31, 0], text: 'Hello' }]);

        act(() => vi.advanceTimersByTime(160 + 80));
        expect(screen.getByTestId('wired-cinematic-text')).toHaveTextContent('He');
        expect(screen.queryByTestId('wired-cinematic-next')).toBeNull();

        act(() => vi.advanceTimersByTime(300));
        fireEvent.click(screen.getByTestId('wired-cinematic-next'));

        expect(completions()).toEqual([[5, 31, 0]]);
        expect(screen.queryByTestId('wired-cinematic-bubble')).toBeNull();
    });

    it('takes a click anywhere on the card as Next, but only while Next is offered', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 1, 100, 32, 0], text: '[b]Hello[/b]' }]);

        act(() => vi.advanceTimersByTime(160 + 5 * 30 + 80));
        fireEvent.click(screen.getByTestId('wired-cinematic-text'));
        expect(completions()).toEqual([]);

        act(() => vi.advanceTimersByTime(60));
        fireEvent.click(screen.getByTestId('wired-cinematic-text'));
        expect(completions()).toEqual([[5, 32, 0]]);

        fireEvent.click(screen.getByTestId('wired-cinematic-text'));
        expect(completions()).toHaveLength(1);
    });

    it('never offers Next on a card without it', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 0, -1, 33, 0], text: 'Hello' }]);

        act(() => vi.advanceTimersByTime(5000));
        fireEvent.click(screen.getByTestId('wired-cinematic-bubble'));

        expect(completions()).toEqual([]);
    });

    it('draws the wired markup as elements and reveals it by its visible characters', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 1, -1, 34, 0], text: '[b]Hey[/b] <img src=x>' }]);

        act(() => vi.advanceTimersByTime(160 + 80));

        const text = screen.getByTestId('wired-cinematic-text');

        expect(text.querySelector('strong')?.firstChild?.nodeValue).toBe('He');
        expect(text.querySelector('strong span')).toHaveStyle({ visibility: 'hidden' });

        act(() => vi.advanceTimersByTime(1000));

        expect(text.textContent).toBe('Hey <img src=x>');
        expect(text.querySelector('img')).toBeNull();
        expect(text.querySelector('span')).toBeNull();
    });

    it('fades a closing card out for 160 ms', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 0, 0, 35, 0], text: 'Hi' }]);
        act(() => vi.advanceTimersByTime(200));
        receive([{ code: CINEMATIC_OP.CLOSE_SPEECH, params: [100, 1], text: '' }]);

        const closing = screen.getByTestId('wired-cinematic-bubble-closing');

        expect(closing).toHaveClass('is-closing');
        expect(closing).toHaveTextContent('Hi');
        expect(screen.queryByTestId('wired-cinematic-next')).toBeNull();
        fireEvent.click(closing);
        expect(completions()).toEqual([]);

        act(() => vi.advanceTimersByTime(165));
        expect(screen.queryByTestId('wired-cinematic-bubble-closing')).toBeNull();
    });

    it('takes the card away at once with less motion, and when the room goes', () => {
        const speech = { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 0, -1, 36, 0], text: 'Hi' };

        render(<WiredCinematicView />);
        receive([control(false), speech]);
        act(() => useWiredCinematicStore.getState().reset());
        expect(screen.queryByTestId('wired-cinematic-bubble-closing')).toBeNull();

        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        receive([control(false), speech]);
        receive([{ code: CINEMATIC_OP.CLOSE_SPEECH, params: [100, 1], text: '' }]);
        expect(screen.queryByTestId('wired-cinematic-bubble')).toBeNull();
        expect(screen.queryByTestId('wired-cinematic-bubble-closing')).toBeNull();
        vi.unstubAllGlobals();
    });

    it('times a bubble out with result 1, and a replaced one sends nothing', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 1000, 0, -1, 40, 0], text: 'Old' }]);
        receive([{ code: CINEMATIC_OP.SPEECH, params: [100, 1, 1000, 0, -1, 41, 0], text: 'New' }]);

        act(() => vi.advanceTimersByTime(1500));

        expect(completions()).toEqual([[5, 41, 1]]);
    });

    it('closes bubbles on stop without a completion', () => {
        render(<WiredCinematicView />);
        receive([control(false), { code: CINEMATIC_OP.SPEECH, params: [100, 1, 0, 0, -1, 50, 0], text: 'Hi' }]);
        receive([{ code: CINEMATIC_OP.STOP, params: [0, 0], text: '' }]);

        act(() => vi.advanceTimersByTime(100));

        expect(screen.queryByTestId('wired-cinematic-bubble')).toBeNull();
        expect(completions()).toEqual([]);
    });
});
