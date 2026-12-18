/* @vitest-environment jsdom */
import { RoomSessionEvent } from '@octane/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomWidgetUpdateRoomObjectEvent, UI_EVENT_DISPATCHER } from '../../../../api';
import { clearMockEventDispatcher, mockEventDispatcher } from '../../../../octane-renderer.mock';
import { useFurniWindowLifetime } from './useFurniWindowLifetime';

const removed = (id: number, category: number) =>
    act(() => {
        UI_EVENT_DISPATCHER.dispatchEvent(new RoomWidgetUpdateRoomObjectEvent(RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, id, category, 1));
    });

describe('useFurniWindowLifetime', () => {
    beforeEach(() => clearMockEventDispatcher());
    afterEach(() => cleanup());

    it('closes when its own furni is picked up, not another one', () => {
        const close = vi.fn();
        renderHook(() => useFurniWindowLifetime(5, 10, close));

        removed(6, 10);
        removed(5, 20);
        expect(close).not.toHaveBeenCalled();

        removed(5, 10);
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('closes when the room session ends and when the room view goes away', () => {
        const close = vi.fn();
        const { unmount } = renderHook(() => useFurniWindowLifetime(5, 10, close));

        act(() => {
            mockEventDispatcher.dispatchEvent({ type: RoomSessionEvent.ENDED } as never);
        });
        expect(close).toHaveBeenCalledTimes(1);

        unmount();
        expect(close).toHaveBeenCalledTimes(2);
    });
});
