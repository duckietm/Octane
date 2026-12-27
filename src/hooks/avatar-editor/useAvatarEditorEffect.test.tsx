/* @vitest-environment jsdom */

import { AvatarEffectExpiredEvent, RoomUnitEffectEvent } from '@octane/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ active: 0, handlers: new Map<unknown, (event: unknown) => void>() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    RoomUnitEffectEvent: class {},
    AvatarEffectExpiredEvent: class {}
}));
vi.mock('../avatar-effects/useAvatarEffects', () => ({ useAvatarEffects: () => ({ activeEffectType: mocks.active }) }));
vi.mock('../rooms/useRoom', () => ({ useRoom: () => ({ roomSession: { ownRoomIndex: 3 } }) }));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.handlers.set(type, handler) }));

import { useAvatarEditorEffect } from './useAvatarEditorEffect';

const send = (type: unknown, parser: object) => act(() => mocks.handlers.get(type)?.({ getParser: () => parser }));

afterEach(() => {
    cleanup();
    mocks.active = 0;
});

describe('useAvatarEditorEffect', () => {
    it('previews the worn effect until another one, or none, is picked', () => {
        mocks.active = 5;
        const { result } = renderHook(() => useAvatarEditorEffect(true));

        expect(result.current).toMatchObject({ effectSelection: null, previewEffect: 5 });
        act(() => result.current.selectEffect(9));
        expect(result.current.previewEffect).toBe(9);
        act(() => result.current.selectEffect(-1));
        expect(result.current).toMatchObject({ effectSelection: -1, previewEffect: 0 });
    });

    it('follows an effect put on elsewhere and one the room gives this player', () => {
        const { result, rerender } = renderHook(() => useAvatarEditorEffect(true));

        act(() => result.current.selectEffect(9));
        mocks.active = 7;
        rerender();
        expect(result.current).toMatchObject({ effectSelection: null, previewEffect: 7 });

        send(RoomUnitEffectEvent, { unitId: 4, effectId: 21 });
        expect(result.current.previewEffect).toBe(7);
        send(RoomUnitEffectEvent, { unitId: 3, effectId: 21 });
        expect(result.current.previewEffect).toBe(21);
    });

    it('lets go of a picked effect that ran out', () => {
        const { result } = renderHook(() => useAvatarEditorEffect(true));

        act(() => result.current.selectEffect(9));
        send(AvatarEffectExpiredEvent, { type: 8 });
        expect(result.current.previewEffect).toBe(9);
        send(AvatarEffectExpiredEvent, { type: 9 });
        expect(result.current).toMatchObject({ effectSelection: null, previewEffect: 0 });
    });
});
