import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OwnedAvatarEffect } from '../../../../hooks';

const NOW = Date.UTC(2026, 11, 26, 12, 0);

const mocks = vi.hoisted(() => ({
    effects: [] as OwnedAvatarEffect[],
    activeEffectType: 0,
    activateEffect: vi.fn(),
    handheld: false
}));

vi.mock('../../../../hooks', () => ({
    useAvatarEffects: () => ({ effects: mocks.effects, activeEffectType: mocks.activeEffectType, activateEffect: mocks.activateEffect })
}));
vi.mock('../../../../hooks/handheld/useHandheldLayout', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useIsHandheld: () => mocks.handheld
}));

import { AvatarInfoEffectsView } from './AvatarInfoEffectsView';

const effect = (type: number, change: Partial<OwnedAvatarEffect> = {}): OwnedAvatarEffect => ({
    type,
    subType: 0,
    duration: 3600,
    inactiveCount: 1,
    secondsLeft: 0,
    isPermanent: false,
    endsAt: 0,
    ...change
});

const running = (type: number, secondsLeft: number, duration = 3600) => effect(type, { duration, secondsLeft, endsAt: NOW + secondsLeft * 1000 });

describe.each([
    ['desktop', false],
    ['phone', true]
])('effects of the own avatar on %s', (_layout, handheld) => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        mocks.handheld = handheld;
        mocks.effects = [];
        mocks.activeEffectType = 0;
        mocks.activateEffect.mockClear();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('activates an effect that is not running', () => {
        mocks.effects = [effect(4, { inactiveCount: 3 })];
        render(<AvatarInfoEffectsView onClose={vi.fn()} />);

        expect(screen.getByText('3')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Activate: fx_4' }));
        expect(mocks.activateEffect).toHaveBeenCalledWith(4);
    });

    it('puts a running effect on and takes the worn one off', () => {
        mocks.effects = [running(4, 600), running(5, 600), effect(6, { isPermanent: true })];
        mocks.activeEffectType = 5;
        render(<AvatarInfoEffectsView onClose={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'fx_4' })).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByRole('button', { name: 'fx_5' })).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(screen.getByRole('button', { name: 'fx_4' }));
        fireEvent.click(screen.getByRole('button', { name: 'fx_5' }));
        fireEvent.click(screen.getByRole('button', { name: 'fx_6' }));
        expect(mocks.activateEffect.mock.calls).toEqual([[4], [-1], [6]]);
    });

    it('counts the time left down', () => {
        mocks.effects = [running(4, 125), running(5, 3 * 86400, 7 * 86400)];
        render(<AvatarInfoEffectsView onClose={vi.fn()} />);

        expect(screen.getByText('Time left: 02:05')).toBeInTheDocument();
        expect(screen.getByText('3 days left')).toBeInTheDocument();

        act(() => vi.advanceTimersByTime(5000));
        expect(screen.getByText('Time left: 02:00')).toBeInTheDocument();
    });

    it('says so when there are no effects, and closes', () => {
        const onClose = vi.fn();

        render(<AvatarInfoEffectsView onClose={onClose} />);
        expect(screen.getByText(/No active effects/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /close/i }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
