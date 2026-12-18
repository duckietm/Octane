/* @vitest-environment jsdom */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./WiredLinkView', () => ({ WiredLinkView: () => null }));
vi.mock('./WiredLinkConnectionsView', () => ({ WiredLinkConnectionsView: () => null }));
vi.mock('../../../../hooks', () => ({ useNotificationActions: () => ({ simpleAlert: () => undefined }) }));
vi.mock('../../../../hooks/rooms/widgets/useWiredLinkState', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    useWiredLinkEvents: () => undefined
}));

import { RoomObjectCategory } from '@octane/renderer';
import { RoomWidgetUpdateRoomObjectEvent, UI_EVENT_DISPATCHER } from '../../../../api';
import { useWiredLinkStore } from '../../../../hooks/rooms/widgets/useWiredLinkState';
import { WiredLinkWidgetView } from './WiredLinkWidgetView';

const remove = (id: number, category: number) =>
    act(() => {
        UI_EVENT_DISPATCHER.dispatchEvent(new RoomWidgetUpdateRoomObjectEvent(RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, id, category, 1));
    });

afterEach(() => {
    cleanup();
    useWiredLinkStore.getState().closeWiredLink();
});

// Saves and Manage went to a Link that had been picked up.
describe('WIRED Link window and its furni', () => {
    it('closes when its Link is picked up, and only then', () => {
        render(<WiredLinkWidgetView />);
        act(() => useWiredLinkStore.getState().applyConfiguration(12, 30, '', false, []));

        remove(31, RoomObjectCategory.FLOOR);
        remove(30, RoomObjectCategory.WALL);
        expect(useWiredLinkStore.getState().isOpen).toBe(true);

        remove(30, RoomObjectCategory.FLOOR);
        expect(useWiredLinkStore.getState().isOpen).toBe(false);
    });
});
