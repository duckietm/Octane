/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    messageHandlers: new Map<unknown, (event: unknown) => void>(),
    octaneHandlers: new Map<unknown, (event: unknown) => void>(),
    groupItems: [] as unknown[],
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
    GetRoomContentLoader: () => ({ getFurnitureFloorTypeIdForName: (name: string) => (name === 'chair' ? 5 : -1) }),
    GetRoomEngine: () => ({ getFurnitureFloorIconUrl: (id: number) => `floor_${id}`, getFurnitureWallIconUrl: (id: number) => `wall_${id}` }),
    GetSessionDataManager: () => ({ getWallItemDataByName: (name: string) => (name === 'painting' ? { id: 5 } : null) }),
    RoomEngineTriggerWidgetEvent: { OPEN_WIDGET: 'open' },
    RoomWidgetEnum: { CRAFTING: 'crafting' }
}));

vi.mock('../../../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));
vi.mock('../../../../api', () => ({
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.sendMessage
}));

vi.mock('../../../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.messageHandlers.set(type, handler),
    useOctaneEvent: (type: unknown, handler: (event: unknown) => void) => mocks.octaneHandlers.set(type, handler)
}));

vi.mock('../../engine', () => ({ useFurniRemovedEvent: () => undefined }));
vi.mock('../../../inventory', () => ({ useInventoryFurni: () => ({ groupItems: mocks.groupItems, activate: () => 1, deactivate: () => undefined }) }));
vi.mock('./../../../notification', () => ({ useNotificationActions: () => ({ simpleAlert: mocks.simpleAlert }) }));

import { CraftableProductsEvent, CraftingRecipeEvent, CraftingResultEvent, GetCraftableProductsComposer, LimitedEditionSoldOutEvent } from '@octane/renderer';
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

    const openTable = () => act(() => mocks.octaneHandlers.get('open')?.({ widget: 'crafting', objectId: 40 }));
    const products = (names: string[], active = true) =>
        act(() =>
            mocks.messageHandlers.get(CraftableProductsEvent)?.({
                getParser: () => ({ isActive: () => active, recipes: [{ recipeName: 'secret', itemName: 'painting' }], ingredients: names })
            })
        );

    it('opens the table once the server lists what it crafts', () => {
        const { result } = renderHook(() => useFurnitureCraftingWidget());

        openTable();
        expect(result.current.objectId).toBe(-1);

        products(['chair']);
        expect(result.current.objectId).toBe(40);
    });

    it('stays closed for a table without recipes', () => {
        const { result } = renderHook(() => useFurnitureCraftingWidget());

        openTable();
        products([], false);
        expect(result.current.objectId).toBe(-1);
    });

    it('takes wall furni as ingredients and leaves rented furni out', () => {
        const item = (id: number, rentable = false) => ({ id, rentable });

        mocks.groupItems = [
            { type: 5, isWallItem: false, items: [item(1), item(2, true)] },
            { type: 5, isWallItem: true, items: [item(11), item(12), item(13, true)] }
        ];

        const { result } = renderHook(() => useFurnitureCraftingWidget());

        openTable();
        products(['chair', 'painting']);

        expect(result.current.ingredients).toEqual([
            { name: 'chair', iconUrl: 'floor_5', count: 1 },
            { name: 'painting', iconUrl: 'wall_5', count: 2 }
        ]);
        expect(result.current.recipes[0]).toMatchObject({ localizedName: 'wallItem.name.5', iconUrl: 'wall_5' });
        mocks.groupItems = [];
    });

    it('asks for the recipes again after a craft, for a secret one found just now', () => {
        renderHook(() => useFurnitureCraftingWidget());

        openTable();
        products(['chair']);
        mocks.sendMessage.mockClear();
        act(() => mocks.messageHandlers.get(CraftingResultEvent)?.({ getParser: () => ({ result: true }) }));

        expect(mocks.sendMessage.mock.calls.some(([composer]) => composer instanceof GetCraftableProductsComposer)).toBe(true);
    });
});
