/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    messageHandlers: new Map<unknown, (event: unknown) => void>(),
    sendMessage: vi.fn(),
    simpleAlert: vi.fn()
}));

vi.mock('@octane/renderer', () => ({
    CraftableProductsEvent: class {},
    CraftComposer: class {},
    LimitedEditionSoldOutEvent: class {},
    CraftingRecipeEvent: class {},
    CraftingRecipeIngredientParser: class {},
    CraftingRecipesAvailableEvent: class {},
    CraftingResultEvent: class {},
    GetCraftableProductsComposer: class {},
    GetCraftingRecipeComposer: class {},
    GetRoomContentLoader: () => ({ getFurnitureFloorTypeIdForName: () => -1 }),
    GetRoomEngine: () => ({ getFurnitureFloorIconUrl: () => '' }),
    RoomEngineTriggerWidgetEvent: { OPEN_WIDGET: 'open' },
    RoomWidgetEnum: { CRAFTING: 'crafting' }
}));

vi.mock('../../../../api', () => ({
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.sendMessage
}));

vi.mock('../../../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.messageHandlers.set(type, handler),
    useOctaneEvent: () => undefined
}));

vi.mock('../../../inventory', () => ({ useInventoryFurni: () => ({}) }));
vi.mock('./../../../notification', () => ({ useNotificationActions: () => ({ simpleAlert: mocks.simpleAlert }) }));

import { CraftingRecipeEvent, LimitedEditionSoldOutEvent } from '@octane/renderer';
import { useFurnitureCraftingWidget } from './useFurnitureCraftingWidget';

const answer = (ingredients: unknown[]) => act(() => mocks.messageHandlers.get(CraftingRecipeEvent)?.({ getParser: () => ({ ingredients }) }));

describe('useFurnitureCraftingWidget', () => {
    beforeEach(() => {
        mocks.messageHandlers.clear();
        mocks.sendMessage.mockClear();
        mocks.simpleAlert.mockClear();
    });

    it('files each recipe answer under the recipe it was asked for', () => {
        const { result } = renderHook(() => useFurnitureCraftingWidget());
        const throne = { name: 'throne', localizedName: 'Throne', iconUrl: '' };
        const chair = { name: 'chair', localizedName: 'Chair', iconUrl: '' };

        act(() => result.current.selectRecipe(throne));
        act(() => result.current.selectRecipe(chair));
        answer(['wood x2']);

        expect(result.current.requiredIngredients).toBeNull();

        answer(['stone x1']);
        expect(result.current.requiredIngredients).toEqual(['stone x1']);

        act(() => result.current.selectRecipe(throne));
        expect(result.current.requiredIngredients).toEqual(['wood x2']);
    });

    it('a sold-out answer takes its request off the queue', () => {
        const { result } = renderHook(() => useFurnitureCraftingWidget());
        const rare = { name: 'rare', localizedName: 'Rare', iconUrl: '' };
        const chair = { name: 'chair', localizedName: 'Chair', iconUrl: '' };

        act(() => result.current.selectRecipe(rare));
        act(() => result.current.selectRecipe(chair));
        act(() => mocks.messageHandlers.get(LimitedEditionSoldOutEvent)?.({}));
        answer(['stone x1']);

        expect(result.current.requiredIngredients).toEqual(['stone x1']);
        expect(mocks.simpleAlert).toHaveBeenCalledTimes(1);
    });

    it('a sold-out packet nothing in the widget asked for stays silent', () => {
        renderHook(() => useFurnitureCraftingWidget());

        act(() => mocks.messageHandlers.get(LimitedEditionSoldOutEvent)?.({}));
        expect(mocks.simpleAlert).not.toHaveBeenCalled();
    });

    it('ignores an answer nothing asked for', () => {
        const { result } = renderHook(() => useFurnitureCraftingWidget());

        expect(() => answer(['wood x2'])).not.toThrow();
        expect(result.current.requiredIngredients).toBeNull();
    });
});
