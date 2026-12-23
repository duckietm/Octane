/* @vitest-environment jsdom */

import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AvatarInfoName } from '../../../../../api';
import { GetEventDispatcher, GetSessionDataManager, OctaneEventType } from '../../../../../octane-renderer.mock';
import { AvatarInfoWidgetNameView } from './AvatarInfoWidgetNameView';

vi.mock('../../../../../hooks', async () => {
    const snapshots = await import('../../../../../hooks/session/useSessionSnapshots');

    return { useUserDataSnapshot: snapshots.useUserDataSnapshot };
});

vi.mock('../../context-menu/ContextMenuView', () => ({
    ContextMenuView: ({ fades, children }: { fades: boolean; children: ReactNode }) => (
        <div data-testid="name-menu" data-fades={String(fades)}>
            {children}
        </div>
    )
}));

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

const nameInfo = { id: 7, name: 'Octavia', roomIndex: 2, category: 100, userType: 1, isFriend: false, relationshipStatus: 0 } as unknown as AvatarInfoName;

describe('AvatarInfoWidgetNameView', () => {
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

    it('stops fading the name bubble once the player data says the bubble is the own avatar', () => {
        render(<AvatarInfoWidgetNameView nameInfo={nameInfo} onClose={vi.fn()} />);

        expect(screen.getByTestId('name-menu')).toHaveAttribute('data-fades', 'true');

        act(() => {
            userSnapshot = { userId: 7 };
            dispatcher.dispatch(OctaneEventType.SESSION_DATA_UPDATED);
        });

        expect(screen.getByTestId('name-menu')).toHaveAttribute('data-fades', 'false');
    });
});
