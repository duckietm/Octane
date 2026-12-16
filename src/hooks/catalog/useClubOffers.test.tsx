/* @vitest-environment jsdom */

import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sent = vi.hoisted(() => ({ composers: [] as unknown[], answered: true }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    HabboClubOffersMessageEvent: class {},
    GetClubOffersMessageComposer: class {
        public constructor(public readonly windowId: number) {}
    }
}));
vi.mock('../../api', () => ({ SendMessageComposer: (composer: unknown) => sent.composers.push(composer) }));
vi.mock('../events', () => ({
    // Either the offers of window 1 arrive, or the hook starts from what it kept.
    useMessageEventState: (_event: unknown, select: (event: unknown) => unknown, initial: () => unknown) =>
        sent.answered ? select({ getParser: () => ({ windowId: 1, offers: [{ offerId: 9 }] }) }) : initial()
}));

const { useClubOffers } = await import('./useClubOffers');
const { resetSession } = await import('../../api/octane/session/SessionLifecycle');

describe('club offers', () => {
    afterEach(() => {
        cleanup();
        sent.composers.length = 0;
        sent.answered = true;
    });

    it('asks again every time the page opens, as the expiry dates follow the membership', () => {
        renderHook(() => useClubOffers(1)).unmount();
        renderHook(() => useClubOffers(1)).unmount();

        expect(sent.composers).toHaveLength(2);
    });

    it('forgets the offers when the player changes', () => {
        renderHook(() => useClubOffers(1)).unmount();
        sent.answered = false;

        expect(renderHook(() => useClubOffers(1)).result.current.data).toEqual([{ offerId: 9 }]);

        resetSession('user-changed');

        expect(renderHook(() => useClubOffers(1)).result.current.data).toBeNull();
    });
});
