/* @vitest-environment jsdom */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
    const list = <T,>(items: T[]) => ({ length: items.length, getValues: () => items, getWithIndex: (index: number) => items[index] });
    const set = (id: number, layers: number, extra: object = {}) => ({
        id,
        isSelectable: true,
        isSellable: false,
        gender: 'U',
        clubLevel: 0,
        parts: Array.from({ length: layers }, (_, index) => ({ colorLayerIndex: index + 1 })),
        ...extra
    });
    const sets: Record<string, ReturnType<typeof set>[]> = {
        hd: [set(180, 1)],
        ch: [set(210, 1), set(211, 2), set(212, 1, { clubLevel: 2 }), set(213, 1, { isSellable: true })]
    };
    const colors = [
        { id: 5, isSelectable: true, clubLevel: 0, index: 0 },
        { id: 6, isSelectable: true, clubLevel: 0, index: 1 },
        { id: 7, isSelectable: true, clubLevel: 2, index: 2 }
    ];

    return {
        clubLevel: 0,
        configuration: {} as Record<string, unknown>,
        links: vi.fn(),
        send: vi.fn(),
        reset: null as (() => void) | null,
        handlers: new Map<string, (event: unknown) => void>(),
        structureData: {
            getSetType: (type: string) =>
                sets[type]
                    ? { paletteID: 1, partSets: list(sets[type]), getPartSet: (id: number) => sets[type].find((entry) => entry.id === id) ?? null }
                    : null,
            getPalette: () => ({ colors: list(colors), getColor: (id: number) => colors.find((color) => color.id === id) ?? null })
        }
    };
});

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    AvatarEditorFigureCategory: { GENERIC: 'hd', HEAD: 'head', TORSO: 'torso', LEGS: 'legs', PETS: 'pets', MISC: 'misc', NFT: 'nft', WARDROBE: 'wardrobe' },
    AvatarFigurePartType: { MALE: 'M', FEMALE: 'F', UNISEX: 'U', HEAD: 'hd', CHEST: 'ch', PET: 'pt', MISC: 'mc' },
    GetAvatarRenderManager: () => ({
        structureData: mocks.structureData,
        getMandatoryAvatarPartSetIds: () => ['hd', 'ch'],
        createFigureContainer: (look: string) => look
    }),
    FigureSetIdsMessageEvent: class FigureSetIdsMessageEvent {},
    UserWardrobePageEvent: class UserWardrobePageEvent {},
    GetWardrobeMessageComposer: class GetWardrobeMessageComposer {},
    UserFigureComposer: class UserFigureComposer {},
    GetSessionDataManager: () => ({ figure: 'hd-180-5.ch-211-5-6', gender: 'M' })
}));
vi.mock('@/state/useSharedHook', () => ({ registerSharedHook: () => undefined, createSharedFieldsHook: (hook: () => unknown) => () => hook() }));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    CreateLinkEvent: mocks.links,
    GetClubMemberLevel: () => mocks.clubLevel,
    GetConfigurationValue: (key: string, fallback: unknown) => mocks.configuration[key] ?? fallback,
    SendMessageComposer: mocks.send,
    onSessionReset: (listener: () => void) => {
        mocks.reset = listener;

        return () => undefined;
    }
}));
vi.mock('../session/useClubMemberLevel', () => ({ useClubMemberLevel: () => mocks.clubLevel }));
vi.mock('../events', () => ({ useMessageEvent: (type: { name: string }, handler: (event: unknown) => void) => mocks.handlers.set(type.name, handler) }));

import { useAvatarEditor } from './useAvatarEditor';

const open = () => {
    const view = renderHook(() => useAvatarEditor());

    act(() => view.result.current.setIsVisible(true));

    return view;
};
const receive = (type: string, parser: object) => act(() => mocks.handlers.get(type)?.({ getParser: () => parser }));
const shirts = (view: ReturnType<typeof open>) => view.result.current.avatarModels.torso.find((category) => category.setType === 'ch');

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.clubLevel = 0;
    mocks.configuration = {};
});

describe('useAvatarEditor', () => {
    it('starts at the first tab, and stays on the chosen one for another gender and new clothing', () => {
        const view = open();

        expect(view.result.current.activeModelKey).toBe('hd');
        act(() => view.result.current.setActiveModelKey('torso'));
        act(() => view.result.current.setGender('F'));
        receive('FigureSetIdsMessageEvent', { figureSetIds: [213], boundsFurnitureNames: [], figureSetNameMap: {} });

        expect(view.result.current.activeModelKey).toBe('torso');
        expect(shirts(view)?.partItems.map(({ id }) => id)).toContain(213);

        act(() => view.result.current.setIsVisible(false));
        act(() => view.result.current.setIsVisible(true));
        expect(view.result.current.activeModelKey).toBe('hd');
    });

    it('opens on the tab a link asked for, once', () => {
        const view = open();

        act(() => view.result.current.setIsVisible(false));
        act(() => {
            view.result.current.openOnTab('effects');
            view.result.current.setIsVisible(true);
        });
        expect(view.result.current.activeModelKey).toBe('effects');

        act(() => view.result.current.setIsVisible(false));
        act(() => view.result.current.setIsVisible(true));
        expect(view.result.current.activeModelKey).toBe('hd');
    });

    it('keeps one colour per layer of the part that is picked', () => {
        const view = open();

        act(() => view.result.current.setActiveModelKey('torso'));
        act(() => view.result.current.selectEditorPart('ch', 210));
        expect(view.result.current.getFigureString).toBe('hd-180-5.ch-210-5');

        act(() => view.result.current.selectEditorPart('ch', 211));
        expect(view.result.current.getFigureString).toBe('hd-180-5.ch-211-5-5');
    });

    it('offers the club for its clothing and colours, and takes them once it is bought', () => {
        const view = open();

        act(() => view.result.current.setActiveModelKey('torso'));
        act(() => view.result.current.selectEditorColor('ch', 0, 7));
        act(() => view.result.current.selectEditorPart('ch', 212));
        expect(mocks.links.mock.calls).toEqual([['habboUI/open/hccenter'], ['habboUI/open/hccenter']]);

        mocks.clubLevel = 2;
        view.rerender();
        act(() => view.result.current.selectEditorColor('ch', 0, 7));
        expect(view.result.current.getValidFigureString).toBe('hd-180-5.ch-211-7-6');
        expect(view.result.current.activeModelKey).toBe('torso');
    });

    it('hides club clothing and colours when the hotel does not want them dimmed', () => {
        mocks.configuration = { 'avatareditor.show.clubitems.dimmed': false };
        const view = open();

        expect(shirts(view)?.partItems.map(({ id }) => id)).toEqual([210, 211]);
        expect(shirts(view)?.colorItems[0].map(({ id }) => id)).toEqual([5, 6]);
    });

    it('asks the wardrobe each time it opens and forgets it with the session', () => {
        const view = open();

        expect(mocks.send).toHaveBeenCalledTimes(1);
        receive('UserWardrobePageEvent', { looks: new Map([[1, ['hd-180-5', 'M']]]) });
        expect(view.result.current.savedFigures[0]).toEqual(['hd-180-5', 'M']);

        act(() => mocks.reset?.());
        expect(view.result.current.savedFigures).toBeNull();

        act(() => view.result.current.setIsVisible(false));
        act(() => view.result.current.setIsVisible(true));
        expect(mocks.send).toHaveBeenCalledTimes(2);
    });
});
