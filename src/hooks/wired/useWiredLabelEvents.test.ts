/* @vitest-environment jsdom */
import { RoomObjectCategory } from '@octane/renderer';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ selected: null as ((event: unknown) => void) | null }));

vi.mock('../events', () => ({ useMessageEvent: () => undefined, useOctaneEvent: () => undefined }));
vi.mock('../rooms/engine', () => ({
    useFurniRemovedEvent: () => undefined,
    useObjectRollOutEvent: () => undefined,
    useObjectRollOverEvent: () => undefined,
    useObjectSelectedEvent: (handler: (event: unknown) => void) => {
        mocks.selected = handler;
    }
}));

import { useWiredLabelEvents } from './useWiredLabelEvents';
import { useWiredLabelStore } from './wiredLabelStore';

afterEach(cleanup);

it('opens a label on a plain click only, not on one that moves or turns the furni', () => {
    const toggle = vi.fn();

    useWiredLabelStore.setState({ toggle } as never);
    renderHook(() => useWiredLabelEvents());

    mocks.selected?.({ id: 4, category: RoomObjectCategory.FLOOR, modifierKey: true });
    expect(toggle).not.toHaveBeenCalled();

    mocks.selected?.({ id: 4, category: RoomObjectCategory.FLOOR, modifierKey: false });
    expect(toggle).toHaveBeenCalledWith(4);
});
