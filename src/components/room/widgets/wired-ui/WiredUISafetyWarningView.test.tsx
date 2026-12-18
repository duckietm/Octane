/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ handheld: false }));

vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => mocks.handheld }));

import { useWiredUIStore } from '../../../../hooks/wired/wiredUIStore';
import { WIRED_UI_SAFETY_COUNTDOWN_SECONDS, WiredUISafetyWarningView } from './WiredUISafetyWarningView';

const countDown = () => {
    for (let second = 0; second < WIRED_UI_SAFETY_COUNTDOWN_SECONDS; second++)
        act(() => {
            vi.advanceTimersByTime(1000);
        });
};

describe('WiredUISafetyWarningView', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        useWiredUIStore.getState().reset();
        useWiredUIStore.getState().requestSafety();
        mocks.handheld = false;
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('can only be acknowledged after the countdown, and then not again this session', () => {
        render(<WiredUISafetyWarningView />);

        const button = screen.getByRole('button', { name: /I understand \(5 s\)/ });

        expect(button).toBeDisabled();
        fireEvent.click(button);
        expect(useWiredUIStore.getState().safetyOpen).toBe(true);

        countDown();

        fireEvent.click(screen.getByRole('button', { name: 'I understand' }));
        expect(useWiredUIStore.getState().safetyOpen).toBe(false);

        useWiredUIStore.getState().requestSafety();
        expect(useWiredUIStore.getState().safetyOpen).toBe(false);
    });

    it('is a centred card on a phone', () => {
        mocks.handheld = true;
        render(<WiredUISafetyWarningView />);

        expect(screen.getByTestId('handheld-wired-ui-safety')).toBeInTheDocument();
        countDown();
        expect(screen.getByRole('button', { name: 'I understand' })).toBeEnabled();
    });
});
