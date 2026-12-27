/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type PromoteData = { adId: number; ownerAvatarId: number; eventName: string; eventDescription: string };

const state = vi.hoisted(() => ({ data: null as PromoteData | null, level: 0, enabled: true, link: vi.fn(), setIsExtended: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    CreateLinkEvent: state.link,
    DesktopViewEvent: class {}
}));

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'eventinfo.enabled' ? state.enabled : fallback),
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

vi.mock('../../../../hooks', () => ({
    useActiveRoomSessionSnapshot: () => (state.level >= 0 ? { controllerLevel: state.level } : null),
    useRoomPromote: () => ({
        promoteInformation: state.data ? { data: state.data } : null,
        setPromoteInformation: vi.fn(),
        setIsExtended: state.setIsExtended
    }),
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
        state.level = 0;
        state.enabled = true;
        state.link.mockClear();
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

    it('lets a rights holder edit the event of another player, a decorating group member not', () => {
        state.data = event(30, 2, 'theirs');
        state.level = 1;

        const { rerender } = render(<RoomPromotesWidgetView />);

        fireEvent.click(screen.getByText('edit'));
        expect(screen.getByTestId('editor').dataset.event).toBe('30');

        state.level = 2;
        rerender(<RoomPromotesWidgetView />);
        expect(screen.queryByText('edit')).toBeNull();
        expect(screen.queryByTestId('editor')).toBeNull();
        expect(screen.getByTestId('other')).toBeInTheDocument();
    });

    it('offers to advertise a room without an event to who may, and opens the shop page', () => {
        state.level = 4;
        state.data = event(-1, -1, '');

        const { rerender } = render(<RoomPromotesWidgetView />);

        fireEvent.click(screen.getByRole('button', { name: 'Advertise room' }));
        expect(state.link).toHaveBeenCalledWith('catalog/open/room_event');
        expect(state.setIsExtended).toHaveBeenCalledWith(false);

        state.data = null;
        rerender(<RoomPromotesWidgetView />);
        expect(screen.getByRole('button', { name: 'Advertise room' })).toBeInTheDocument();

        for (const [level, enabled] of [
            [0, true],
            [-1, true],
            [4, false]
        ] as const) {
            state.level = level;
            state.enabled = enabled;
            rerender(<RoomPromotesWidgetView />);
            expect(screen.queryByRole('button', { name: 'Advertise room' })).toBeNull();
        }
    });
});
