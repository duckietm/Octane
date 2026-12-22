/* @vitest-environment jsdom */

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GetEventDispatcher, GetSessionDataManager, OctaneEventType } from '../../../../../octane-renderer.mock';
import { InfoStandUnitIdView } from './InfoStandUnitIdView';

vi.mock('../../../../../hooks', async () => {
    const snapshots = await import('../../../../../hooks/session/useSessionSnapshots');

    return {
        useHasPermission: () => false,
        useRoom: () => ({ roomSession: { isRoomOwner: false, controllerLevel: 0 } }),
        useUserDataSnapshot: snapshots.useUserDataSnapshot
    };
});

const makeFakeDispatcher = () => {
    const listeners = new Map<string, Set<() => void>>();

    return {
        subscribe(type: string, callback: () => void): () => void {
            const bucket = listeners.get(type) ?? new Set();

            listeners.set(type, bucket);
            bucket.add(callback);

            return () => bucket.delete(callback);
        },
        dispatch(type: string): void {
            listeners.get(type)?.forEach((callback) => {
                callback();
            });
        }
    };
};

describe('InfoStandUnitIdView', () => {
    let userSnapshot: { userId: number };
    let dispatcher: ReturnType<typeof makeFakeDispatcher>;

    beforeEach(() => {
        userSnapshot = { userId: 0 };
        dispatcher = makeFakeDispatcher();

        vi.mocked(GetSessionDataManager).mockReturnValue({ getUserDataSnapshot: () => userSnapshot } as never);
        vi.mocked(GetEventDispatcher).mockReturnValue(dispatcher as never);
    });

    afterEach(() => {
        cleanup();
        vi.mocked(GetSessionDataManager).mockReset();
        vi.mocked(GetEventDispatcher).mockReset();
    });

    it('shows the id to the owner once the player data arrives after the view mounted', () => {
        render(<InfoStandUnitIdView id={-12} ownerId={7} />);

        expect(screen.queryByText(/ID:/)).toBeNull();

        act(() => {
            userSnapshot = { userId: 7 };
            dispatcher.dispatch(OctaneEventType.SESSION_DATA_UPDATED);
        });

        expect(screen.getByText('ID: 12')).toBeInTheDocument();
    });

    it('keeps the id hidden from a player who does not own the pet or bot', () => {
        userSnapshot = { userId: 3 };

        render(<InfoStandUnitIdView id={12} ownerId={7} />);

        expect(screen.queryByText(/ID:/)).toBeNull();
    });
});
