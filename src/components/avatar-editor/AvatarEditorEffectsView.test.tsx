/* @vitest-environment jsdom */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ effects: [] as unknown[] }));

vi.mock('../../hooks', async () => ({
    ...(await vi.importActual<typeof import('../../hooks')>('../../hooks')),
    useAvatarEffects: () => ({ effects: h.effects })
}));
vi.mock('../../api/utils/LocalizeText', () => ({
    LocalizeText: (key: string, _params: string[] = [], values: string[] = []) => (values?.length ? `${key} ${values.join(' ')}` : key)
}));

import { effectEndsAt } from '../../hooks';
import { AvatarEditorEffectsView } from './AvatarEditorEffectsView';

/** The countdown restarted from the time the packet brought each time the tab was opened again. */
describe('effect countdown', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('shows the real time left when the tab is opened again', () => {
        h.effects = [{ type: 7, subType: 0, duration: 3600, inactiveCount: 1, secondsLeft: 3600, isPermanent: false, endsAt: effectEndsAt(3600) }];

        const first = render(<AvatarEditorEffectsView selectedType={7} onSelect={() => {}} />);
        expect(screen.getByText(/01:00:00/)).not.toBeNull();
        first.unmount();

        act(() => vi.advanceTimersByTime(10 * 60 * 1000));

        render(<AvatarEditorEffectsView selectedType={7} onSelect={() => {}} />);
        expect(screen.getByText(/50:00$/)).not.toBeNull();
    });
});
