/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type PromoteData = { adId: number; ownerAvatarId: number; eventName: string; eventDescription: string };

const state = vi.hoisted(() => ({ data: null as PromoteData | null }));

vi.mock('../../../../hooks', () => ({
    useRoomPromote: () => ({ promoteInformation: state.data ? { data: state.data } : null, setPromoteInformation: vi.fn() }),
    useUserDataSnapshot: () => ({ userId: 1 }),
    useMessageEvent: () => undefined
}));

vi.mock('./views', () => ({
    RoomPromoteOtherEventWidgetView: () => <i data-testid="other" />,
    RoomPromoteMyOwnEventWidgetView: ({ setIsEditingPromote }: { setIsEditingPromote: () => void }) => (
        <button type="button" onClick={setIsEditingPromote}>
            edit
        </button>
    ),
    RoomPromoteEditWidgetView: ({ eventId, eventName }: { eventId: number; eventName: string }) => (
        <i data-testid="editor" data-event={eventId} data-name={eventName} />
    )
}));

const { RoomPromotesWidgetView } = await import('./RoomPromotesWidgetView');

const event = (adId: number, ownerAvatarId: number, eventName: string): PromoteData => ({ adId, ownerAvatarId, eventName, eventDescription: '' });

describe('room event editor', () => {
    afterEach(() => {
        cleanup();
        state.data = null;
    });

    it('does not come back for the next event, nor for another player event', () => {
        state.data = event(10, 1, 'mine');

        const { rerender } = render(<RoomPromotesWidgetView />);

        fireEvent.click(screen.getByText('edit'));
        expect(screen.getByTestId('editor').dataset.event).toBe('10');

        // A room without an event, then a room with another player's event.
        state.data = event(-1, 0, '');
        rerender(<RoomPromotesWidgetView />);
        state.data = event(10, 2, 'theirs');
        rerender(<RoomPromotesWidgetView />);
        expect(screen.queryByTestId('editor')).toBeNull();

        // A new event of my own after the old one ended.
        state.data = event(11, 1, 'mine again');
        rerender(<RoomPromotesWidgetView />);
        expect(screen.queryByTestId('editor')).toBeNull();
    });

    it('edits the event it was opened for, with that event texts', () => {
        state.data = event(20, 1, 'first');

        const { rerender } = render(<RoomPromotesWidgetView />);

        fireEvent.click(screen.getByText('edit'));
        state.data = event(21, 1, 'second');
        rerender(<RoomPromotesWidgetView />);
        expect(screen.queryByTestId('editor')).toBeNull();

        fireEvent.click(screen.getByText('edit'));
        expect(screen.getByTestId('editor').dataset.name).toBe('second');
    });
});
