/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    handlers: new Map<string, (event: unknown) => void>(),
    badgeInfo: null as ((event: unknown) => void) | null,
    sendMessage: vi.fn()
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    BadgeInfoEvent: class {},
    GetBadgeInfoComposer: class {
        constructor(public code: string) {}
    },
    RoomEngineTriggerWidgetEvent: { REQUEST_BADGE_DISPLAY_ENGRAVING: 'badge', REQUEST_ACHIEVEMENT_RESOLUTION_ENGRAVING: 'statue' },
    StringDataType: class {
        initializeFromRoomObjectModel() {}
        getValue(index: number) {
            return ['', 'ACH_1', 'Henk', '1-1-2026'][index];
        }
    },
    GetRoomEngine: () => ({ getRoomObject: () => ({ model: {} }) })
}));
vi.mock('../../../../api', () => ({
    LocalizeBadgeName: (code: string) => `name ${code}`,
    LocalizeBadgeDescription: (code: string) => `desc ${code}`,
    LocalizeText: (key: string) => key,
    SendMessageComposer: mocks.sendMessage
}));
vi.mock('../../../events', () => ({
    useOctaneEvent: (types: string | string[], handler: (event: unknown) => void) => {
        for (const type of [types].flat()) mocks.handlers.set(type, handler);
    },
    useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => {
        mocks.badgeInfo = handler;
    }
}));
vi.mock('../../../notification', () => ({ useNotificationActions: () => ({ simpleAlert: vi.fn() }) }));
vi.mock('../../engine', () => ({ useFurniRemovedEvent: () => undefined }));

import { useFurnitureBadgeDisplayWidget } from './useFurnitureBadgeDisplayWidget';

const open = (type: string) => act(() => mocks.handlers.get(type)?.({ type, roomId: 1, objectId: 3, category: 10 }));
const answer = (badgeCode: string) => act(() => mocks.badgeInfo?.({ getParser: () => ({ badgeCode, ownerCount: 12, badgeRarityId: 2 }) }));

describe('badge display engraving', () => {
    beforeEach(() => mocks.sendMessage.mockClear());
    afterEach(cleanup);

    it('asks for the rarity and takes the answer of its own badge only', () => {
        const { result } = renderHook(() => useFurnitureBadgeDisplayWidget());

        open('badge');
        expect(mocks.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ code: 'ACH_1' }));

        answer('OTHER');
        expect(result.current.rarity).toBeNull();

        answer('ACH_1');
        expect(result.current.rarity).toEqual({ tier: 2, ownerCount: 12 });
    });

    it('shows a resolution statue without a rarity', () => {
        const { result } = renderHook(() => useFurnitureBadgeDisplayWidget());

        open('statue');
        expect(result.current.isResolution).toBe(true);
        expect(mocks.sendMessage).not.toHaveBeenCalled();
    });
});
