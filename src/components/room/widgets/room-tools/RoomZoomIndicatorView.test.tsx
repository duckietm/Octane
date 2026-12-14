import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoomZoomIndicatorStore } from '../../../../state/roomZoomIndicatorStore';
import { ROOM_ZOOM_INDICATOR_FADE_MS, ROOM_ZOOM_INDICATOR_HOLD_MS, RoomZoomIndicatorView } from './RoomZoomIndicatorView';

const zoom = (scale: number | null) => act(() => useRoomZoomIndicatorStore.getState().setScale(scale));

describe('RoomZoomIndicatorView', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        useRoomZoomIndicatorStore.setState({ scale: null });
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('shows nothing at 100% when the room opens', () => {
        render(<RoomZoomIndicatorView />);

        zoom(1);

        expect(screen.queryByRole('status')).toBeNull();
    });

    it('shows the zoom while it is not 100%', () => {
        render(<RoomZoomIndicatorView />);

        zoom(1);
        zoom(1.25);
        expect(screen.getByRole('status')).toHaveTextContent('Zoom 125%');

        zoom(0.5);
        expect(screen.getByRole('status')).toHaveTextContent('Zoom 50%');

        act(() => vi.advanceTimersByTime(10_000));
        expect(screen.getByRole('status')).not.toHaveClass('is-fading');
    });

    it('shows 100% for a second when the zoom is back, then fades out', () => {
        render(<RoomZoomIndicatorView />);

        zoom(2);
        zoom(1);

        expect(screen.getByRole('status')).toHaveTextContent('Zoom 100%');
        expect(screen.getByRole('status')).not.toHaveClass('is-fading');

        act(() => vi.advanceTimersByTime(ROOM_ZOOM_INDICATOR_HOLD_MS));
        expect(screen.getByRole('status')).toHaveClass('is-fading');

        act(() => vi.advanceTimersByTime(ROOM_ZOOM_INDICATOR_FADE_MS));
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('stays when the zoom changes again before it has faded', () => {
        render(<RoomZoomIndicatorView />);

        zoom(2);
        zoom(1);
        act(() => vi.advanceTimersByTime(ROOM_ZOOM_INDICATOR_HOLD_MS + 100));
        zoom(1.5);

        act(() => vi.advanceTimersByTime(ROOM_ZOOM_INDICATOR_FADE_MS * 2));
        expect(screen.getByRole('status')).toHaveTextContent('Zoom 150%');
        expect(screen.getByRole('status')).not.toHaveClass('is-fading');
    });

    it('goes at once when the room is left', () => {
        render(<RoomZoomIndicatorView />);

        zoom(2);
        zoom(null);

        expect(screen.queryByRole('status')).toBeNull();
    });
});
