import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const w = vi.hoisted(() => ({ hooks: {} as Record<string, unknown>, sent: [] as unknown[] }));

vi.mock('../../../../../api/utils/LocalizeText', () => ({
    LocalizeText: (key: string) => key
}));

vi.mock('../../../../../hooks', async (importOriginal) => {
    const original = await importOriginal<Record<string, unknown>>();
    const proxy: Record<string, unknown> = { ...original, useOctaneEvent: () => undefined, getPhotoCreator: () => ({ id: 7, name: 'Photographer' }) };

    for (const name of [
        'useFurnitureDimmerWidget',
        'useFurnitureBackgroundColorWidget',
        'useFurnitureStackHeightWidget',
        'useFurnitureAreaHideWidget',
        'useFurnitureMannequinWidget',
        'useFurnitureCraftingWidget',
        'useFurnitureYoutubeWidget',
        'useFurnitureVimeoWidget',
        'useFurniturePlaylistEditorWidget',
        'useFurnitureExternalImageWidget',
        'useFurnitureHighScoreWidget',
        'useFurnitureRentableSpaceWidget',
        'useFurnitureExchangeWidget',
        'useRoom',
        'useHelp',
        'useNotificationActions',
        'useHasPermission'
    ])
        proxy[name] = () => w.hooks[name];

    return proxy;
});

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    SendMessageComposer: (composer: unknown) => w.sent.push(composer),
    GetRoomSession: () => ({ isRoomOwner: true, controllerLevel: 4, roomId: 1 }),
    IsOwnerOfFurniture: () => true,
    GetAllowedCameraPhotoUrl: (url: string) => url,
    MannequinUtilities: {
        transformAsMannequinFigure: () => undefined,
        getMergedMannequinFigureContainer: () => ({ getFigureString: () => 'hd-1' })
    }
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const original = await importOriginal<typeof import('@octane/renderer')>();
    const avatar = Object.assign(original.GetAvatarRenderManager(), { createFigureContainer: () => ({ getFigureString: () => 'hd-1' }) });

    return {
        ...original,
        ColorConverter: { hslToRGB: (hsl: number) => hsl },
        FurnitureStackHeightComposer: class {
            constructor(
                public objectId: number,
                public height: number
            ) {}
        },
        GetAvatarRenderManager: () => avatar,
        GetSessionDataManager: () => ({ gender: 'M', figure: 'hd-1', userId: 1 }),
        GetSoundManager: () => ({
            musicController: {
                getSongInfo: (id: number) => ({ name: `Song ${id}`, creator: 'DJ', songData: '' }),
                getRoomItemPlaylist: () => [1, 2],
                playSong: () => undefined,
                stop: () => undefined
            }
        }),
        GetRoomEngine: () => ({ getRoomObject: () => null, deleteRoomObject: () => undefined })
    };
});

import { FurnitureDimmerUtilities } from '../../../../../api';
import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { formatScore, getClearType, getScoreType, isConfigured, isTimeScore } from '../../../../../hooks/rooms/widgets/furniture/useFurnitureHighScoreWidget';
import { useHandheldStore } from '../../../../../state/handheldStore';
import { FurnitureAreaHideView } from '../FurnitureAreaHideView';
import { FurnitureBackgroundColorView } from '../FurnitureBackgroundColorView';
import { FurnitureCraftingView } from '../FurnitureCraftingView';
import { FurnitureDimmerLayout, type FurnitureDimmerLayoutProps } from '../FurnitureDimmerView';
import { FurnitureExchangeCreditView } from '../FurnitureExchangeCreditView';
import { FurnitureExternalImageView } from '../FurnitureExternalImageView';
import { FurnitureHighScoreView } from '../FurnitureHighScoreView';
import { FurnitureMannequinView } from '../FurnitureMannequinView';
import { FurnitureRentableSpaceView } from '../FurnitureRentableSpaceView';
import { FurnitureStackHeightView } from '../FurnitureStackHeightView';
import { FurnitureVimeoDisplayView } from '../FurnitureVimeoDisplayView';
import { FurnitureYoutubeDisplayView } from '../FurnitureYoutubeDisplayView';
import { FurniturePlaylistEditorWidgetView } from '../playlist-editor/FurniturePlaylistEditorWidgetView';

const phone = (orientation: 'portrait' | 'landscape' = 'portrait') => act(() => useHandheldStore.setState({ layout: { active: true, orientation } }));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const use = (name: string, value: Record<string, unknown>) => (w.hooks[name] = value);

beforeEach(() => {
    w.hooks = {
        useRoom: { roomSession: { roomId: 1, isRoomOwner: true, controllerLevel: 4 } },
        useHelp: { report: vi.fn() },
        useNotificationActions: { showConfirm: vi.fn() },
        useHasPermission: false
    };
    w.sent = [];
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

const dimmerProps = (overrides: Partial<FurnitureDimmerLayoutProps> = {}): FurnitureDimmerLayoutProps => ({
    presetIds: [1, 2, 3],
    isOn: true,
    selectedPresetId: 1,
    selectedColor: 21495,
    selectedBrightness: 150,
    selectedEffectId: 1,
    freeColorMode: false,
    onClose: vi.fn(),
    onSelectPreset: vi.fn(),
    onSelectColor: vi.fn(),
    onSelectBrightness: vi.fn(),
    onSelectEffect: vi.fn(),
    onApply: vi.fn(),
    onToggle: vi.fn(),
    ...overrides
});

describe('the room tools on a phone (glass panel over the room)', () => {
    it('keeps the desktop dimmer window off the phone, and the phone panel off the desktop', () => {
        const { unmount } = render(<FurnitureDimmerLayout {...dimmerProps()} />);

        expect(document.querySelector('.octane-dimmer')).not.toBeNull();
        expect(document.querySelector('.octane-handheld-drawer')).toBeNull();
        unmount();

        phone();
        render(<FurnitureDimmerLayout {...dimmerProps()} />);

        expect(document.querySelector('.octane-dimmer')).toBeNull();
        expect(document.querySelector('.octane-handheld-fw-tool--dimmer')).not.toBeNull();
    });

    it('hands presets, colours, the type, apply and on/off to the dimmer handlers', () => {
        const props = dimmerProps();

        phone();
        render(<FurnitureDimmerLayout {...props} />);

        fireEvent.click(button('widget.dimmer.tab.2'));
        fireEvent.click(button(FurnitureDimmerUtilities.HTML_COLORS[3]));
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(button('widget.dimmer.button.apply'));
        fireEvent.click(button('widget.dimmer.button.off'));

        expect(props.onSelectPreset).toHaveBeenCalledWith(2);
        expect(props.onSelectColor).toHaveBeenCalledWith(FurnitureDimmerUtilities.AVAILABLE_COLORS[3]);
        expect(props.onSelectEffect).toHaveBeenCalledWith(2);
        expect(props.onApply).toHaveBeenCalledTimes(1);
        expect(props.onToggle).toHaveBeenCalledTimes(1);
        expect(button(FurnitureDimmerUtilities.HTML_COLORS[1]).getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByRole('slider', { name: 'widget.backgroundcolor.lightness' })).toBeTruthy();
    });

    it('shows only the off text and "on" while the dimmer is off', () => {
        const props = dimmerProps({ isOn: false });

        phone();
        render(<FurnitureDimmerLayout {...props} />);

        expect(screen.queryByRole('slider')).toBeNull();
        expect(screen.getByText('widget.dimmer.info.off')).toBeTruthy();
        expect((button('widget.dimmer.button.apply') as HTMLButtonElement).disabled).toBe(true);

        fireEvent.click(button('widget.dimmer.button.on'));

        expect(props.onToggle).toHaveBeenCalledTimes(1);
    });

    it('paints the toner sliders and applies or toggles the toner', () => {
        const toner = {
            objectId: 3,
            hue: 10,
            saturation: 20,
            lightness: 30,
            setHue: vi.fn(),
            setSaturation: vi.fn(),
            setLightness: vi.fn(),
            applyToner: vi.fn(),
            toggleToner: vi.fn(),
            onClose: vi.fn()
        };

        use('useFurnitureBackgroundColorWidget', toner);
        phone('landscape');
        render(<FurnitureBackgroundColorView />);

        expect(screen.getAllByRole('slider')).toHaveLength(3);
        expect(
            (document.querySelector('.octane-handheld-fw__slider-row[data-painted] .octane-slider-bare-track') as HTMLElement).style.backgroundImage
        ).toContain('linear-gradient');

        fireEvent.click(button('widget.backgroundcolor.button.apply'));
        fireEvent.click(button('widget.backgroundcolor.button.on'));
        fireEvent.click(button('Close'));

        expect(toner.applyToner).toHaveBeenCalledTimes(1);
        expect(toner.toggleToner).toHaveBeenCalledTimes(1);
        expect(toner.onClose).toHaveBeenCalledTimes(1);
    });

    it('moves the stack helper, types its height and sends the same composers as the desktop', () => {
        const stack = {
            objectId: 9,
            height: 1,
            maxHeight: 40,
            isWalkHeightHelper: false,
            isWalkTile: true,
            multiWalk: false,
            onClose: vi.fn(),
            updateHeight: vi.fn(),
            moveAdjacent: vi.fn(),
            setMultiWalk: vi.fn()
        };

        use('useFurnitureStackHeightWidget', stack);
        phone();
        render(<FurnitureStackHeightView />);

        fireEvent.click(button('Move up'));
        fireEvent.click(button('Move down'));
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '2.5' } });
        fireEvent.click(button('furniture.above.stack'));
        fireEvent.click(button('furniture.floor.level'));
        fireEvent.click(screen.getByRole('checkbox'));

        expect(stack.moveAdjacent.mock.calls).toEqual([[false], [true]]);
        expect(stack.updateHeight).toHaveBeenCalledWith(2.5);
        expect(w.sent).toEqual([expect.objectContaining({ objectId: 9, height: -100 }), expect.objectContaining({ objectId: 9, height: 0 })]);
        expect(stack.setMultiWalk).toHaveBeenCalledWith(true);
    });

    const areaHide = (change: Record<string, unknown> = {}) => ({
        objectId: 5,
        isOn: false,
        wallItems: false,
        inverted: false,
        invisibility: false,
        selecting: false,
        selectionActive: true,
        setWallItems: vi.fn(),
        setInverted: vi.fn(),
        setInvisibility: vi.fn(),
        startSelecting: vi.fn(),
        stopSelecting: vi.fn(),
        clearSelection: vi.fn(),
        toggleOnOff: vi.fn(),
        onClose: vi.fn(),
        ...change
    });

    it('selects, clears and sets the area hider options, and shrinks to a bar while the area is chosen', () => {
        const state = areaHide();

        use('useFurnitureAreaHideWidget', state);
        phone();
        const { rerender } = render(<FurnitureAreaHideView />);

        fireEvent.click(button('widget.areahide.area_selection.select'));
        fireEvent.click(button('widget.areahide.area_selection.clear'));
        fireEvent.click(screen.getByRole('checkbox', { name: /widget.areahide.options.wallitems/ }));
        fireEvent.click(button('widget.areahide.button.on'));

        expect(state.startSelecting).toHaveBeenCalledTimes(1);
        expect(state.clearSelection).toHaveBeenCalledTimes(1);
        expect(state.setWallItems).toHaveBeenCalledWith(true);
        expect(state.toggleOnOff).toHaveBeenCalledTimes(1);

        use('useFurnitureAreaHideWidget', areaHide({ selecting: true, stopSelecting: state.stopSelecting }));
        rerender(<FurnitureAreaHideView />);

        expect(screen.queryByRole('checkbox')).toBeNull();
        fireEvent.click(button('Done'));
        expect(state.stopSelecting).toHaveBeenCalledTimes(1);
    });

    it('locks the area hider selection and options while the area is hidden', () => {
        use('useFurnitureAreaHideWidget', areaHide({ isOn: true, selectionActive: false }));
        phone();
        render(<FurnitureAreaHideView />);

        expect((button('widget.areahide.area_selection.select') as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByRole('checkbox', { name: /^widget.areahide.options.invertwidget/ }).getAttribute('aria-disabled')).toBe('true');
        expect(button('widget.areahide.button.off')).toBeTruthy();
    });

    it('keeps the desktop area hider frame when not on a phone', () => {
        use('useFurnitureAreaHideWidget', areaHide());
        render(<FurnitureAreaHideView />);

        expect(document.querySelector('[data-native-name="select_button"]')).not.toBeNull();
        expect(document.querySelector('.octane-handheld-drawer')).toBeNull();
    });
});

describe('the content windows on a phone (sheets and cards)', () => {
    it('exchanges a credit furni from a centred card', () => {
        const state = { objectId: 3, value: 25, isNft: false, onClose: vi.fn(), redeem: vi.fn() };

        use('useFurnitureExchangeWidget', state);
        phone();
        render(<FurnitureExchangeCreditView />);

        expect(screen.getByRole('dialog', { name: 'catalog.redeem.dialog.title' })).toBeTruthy();
        fireEvent.click(button('catalog.redeem.dialog.button.exchange'));
        expect(state.redeem).toHaveBeenCalledTimes(1);
    });

    it('rents a space, and cancels a rent for whoever may', () => {
        const state = {
            isOpen: true,
            status: { rented: false, price: 50, renterName: '', timeRemaining: 0 },
            rentView: { rentEnabled: true, errorCode: 0 },
            errorCode: 0,
            canCancelRent: false,
            rent: vi.fn(),
            cancelRent: vi.fn(),
            onClose: vi.fn()
        };

        use('useFurnitureRentableSpaceWidget', state);
        phone();
        const { rerender } = render(<FurnitureRentableSpaceView />);

        fireEvent.click(button('Rent'));
        expect(state.rent).toHaveBeenCalledTimes(1);

        use('useFurnitureRentableSpaceWidget', { ...state, status: { rented: true, price: 50, renterName: 'Alice', timeRemaining: 60 }, canCancelRent: true });
        rerender(<FurnitureRentableSpaceView />);

        expect(screen.getByText('Alice')).toBeTruthy();
        fireEvent.click(button('Cancel rental space (no refund)'));
        expect(state.cancelRent).toHaveBeenCalledTimes(1);
    });

    it('names, styles, saves and wears a mannequin through the desktop modes', () => {
        const state = {
            objectId: 3,
            figure: 'hd-1',
            gender: 'M',
            clubLevel: 0,
            name: 'Look',
            setName: vi.fn(),
            saveFigure: vi.fn(),
            wearFigure: vi.fn(),
            saveName: vi.fn(),
            onClose: vi.fn()
        };

        use('useFurnitureMannequinWidget', state);
        phone();
        render(<FurnitureMannequinView />);

        const field = screen.getByRole('textbox');

        fireEvent.change(field, { target: { value: 'New look' } });
        fireEvent.blur(field);
        fireEvent.click(button('mannequin.widget.wear'));
        fireEvent.click(button('mannequin.widget.style'));
        fireEvent.click(button('mannequin.widget.save'));
        fireEvent.click(button('mannequin.widget.back'));

        expect(state.setName).toHaveBeenCalledWith('New look');
        expect(state.saveName).toHaveBeenCalledTimes(1);
        expect(state.wearFigure).toHaveBeenCalledTimes(1);
        expect(state.saveFigure).toHaveBeenCalledTimes(1);
        expect(button('mannequin.widget.style')).toBeTruthy();
    });

    it('picks a YouTube playlist and steps through it from the bar, without a video autoplaying where the desktop has none', () => {
        const state = {
            objectId: 3,
            videoId: null,
            currentVideoState: 1,
            selectedVideo: 'b',
            hasControl: true,
            playlists: [
                { video: 'a', title: 'Party' },
                { video: 'b', title: 'Chill' }
            ],
            onClose: vi.fn(),
            previous: vi.fn(),
            next: vi.fn(),
            pause: vi.fn(),
            play: vi.fn(),
            selectVideo: vi.fn()
        };

        use('useFurnitureYoutubeWidget', state);
        phone();
        render(<FurnitureYoutubeDisplayView />);

        expect(screen.getByText('widget.furni.video_viewer.no_videos')).toBeTruthy();
        expect(button('Chill').getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(button('Party'));
        fireEvent.click(button('Next'));
        fireEvent.click(button('Previous'));

        expect(state.selectVideo).toHaveBeenCalledWith('a');
        expect(state.next).toHaveBeenCalledTimes(1);
        expect(state.previous).toHaveBeenCalledTimes(1);
        expect(state.play).not.toHaveBeenCalled();
        cleanup();

        use('useFurnitureYoutubeWidget', { ...state, selectedVideo: null });
        render(<FurnitureYoutubeDisplayView />);

        fireEvent.click(button('Next'));
        fireEvent.click(button('Previous'));
        expect(state.next).toHaveBeenCalledTimes(1);
        expect(state.previous).toHaveBeenCalledTimes(1);
        cleanup();

        use('useFurnitureYoutubeWidget', { ...state, hasControl: false });
        render(<FurnitureYoutubeDisplayView />);

        expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
        fireEvent.click(button('Party'));
        expect(state.selectVideo).toHaveBeenCalledTimes(1);
    });

    it('saves a Vimeo id on Enter for whoever may edit, and keeps the same sandboxed frame', () => {
        const state = { objectId: 3, videoId: 76979871, canEdit: true, onClose: vi.fn(), saveVideoId: vi.fn() };

        use('useFurnitureVimeoWidget', state);
        phone();
        render(<FurnitureVimeoDisplayView />);

        expect(document.querySelector('.octane-handheld-fw-sheet--vimeo iframe')?.getAttribute('sandbox')).not.toContain('allow-top-navigation');

        const field = screen.getByRole('textbox', { name: 'Video id' });

        fireEvent.change(field, { target: { value: '12a34' } });
        fireEvent.keyDown(field, { key: 'Enter' });

        expect(state.saveVideoId).toHaveBeenCalledWith('1234');
    });

    it('edits the jukebox playlist from its two tabs', () => {
        const state = {
            objectId: 8,
            currentPlayingIndex: -1,
            playlist: [
                { name: 'Sunrise', creator: 'DJ', songData: '' },
                { name: 'Night', creator: 'DJ', songData: '' }
            ],
            diskInventory: { getKeys: () => [11, 12], getKey: (i: number) => 11 + i, getWithIndex: (i: number) => 100 + i },
            onClose: vi.fn(),
            togglePlayPause: vi.fn(),
            removeFromPlaylist: vi.fn(),
            addToPlaylist: vi.fn()
        };

        use('useFurniturePlaylistEditorWidget', state);
        phone();
        render(<FurniturePlaylistEditorWidgetView />);

        fireEvent.click(button('Add to playlist: Song 101'));
        expect(state.addToPlaylist).toHaveBeenCalledWith(12, 2);

        fireEvent.click(screen.getByRole('tab', { name: /playlist.editor.playlist/ }));
        fireEvent.click(button('Sunrise'));
        fireEvent.click(button('Remove from playlist: Night'));
        fireEvent.click(button('playlist.editor.button.play.now'));

        expect(state.removeFromPlaylist).toHaveBeenCalledWith(1);
        expect(state.togglePlayPause).toHaveBeenCalledWith(8, 0);
    });

    it('browses, reports and (for owners only) removes a wall photo', () => {
        const help = { report: vi.fn() };
        const state = {
            objectId: 3,
            currentPhotoIndex: 0,
            browse: vi.fn(),
            currentPhotos: [
                { w: 'a.png', t: 0, u: 5 },
                { w: 'b.png', t: 0 }
            ],
            currentObjectIds: [3, 4],
            onClose: vi.fn()
        };

        use('useFurnitureExternalImageWidget', state);
        use('useHelp', help);
        use('useRoom', { roomSession: { roomId: 1, isRoomOwner: false, controllerLevel: 0 } });
        phone();
        render(<FurnitureExternalImageView />);

        fireEvent.click(button('Next'));
        fireEvent.click(button(/help.report.photo.button/));

        expect(state.browse).toHaveBeenCalledWith(1);
        expect(help.report).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ extraData: '5', reportedUserId: 7, roomObjectId: 3 }));
        expect(screen.queryByRole('button', { name: /inventory.remove.external_image_wallitem_delete/ })).toBeNull();
    });

    it('switches between the room high score boards and folds them away', () => {
        use('useFurnitureHighScoreWidget', {
            stuffDatas: new Map([
                [3, { scoreType: 2, clearType: 0, entries: [{ users: ['Alice'], score: 10 }] }],
                [4, { scoreType: 3, clearType: 0, entries: [{ users: ['Bob', 'Carol'], score: 75 }] }]
            ]),
            getScoreType,
            getClearType,
            isConfigured,
            isTimeScore,
            formatScore
        });
        phone();
        render(<FurnitureHighScoreView />);

        expect(screen.getByText('Bob, Carol')).toBeTruthy();
        expect(screen.getByText('01:15')).toBeTruthy();

        fireEvent.click(button('1'));
        expect(screen.getByText('Alice')).toBeTruthy();

        fireEvent.click(button('Show less'));
        expect(screen.queryByText('Alice')).toBeNull();
    });

    it('picks a recipe, lays ingredients in the mixer and asks once more before crafting', () => {
        const recipe = { name: 'throne', iconUrl: 't.png', localizedName: 'Throne' };
        const state = {
            objectId: 3,
            recipes: [recipe],
            ingredients: [{ name: 'gold', iconUrl: 'g.png', count: 2 }],
            selectedRecipe: null as unknown,
            requiredIngredients: null as unknown,
            isCrafting: false,
            mixerItems: [],
            mixerVerdict: null,
            craft: vi.fn(),
            selectRecipe: vi.fn(),
            addToMixer: vi.fn(),
            removeFromMixer: vi.fn(),
            craftMixer: vi.fn(),
            onClose: vi.fn()
        };

        use('useFurnitureCraftingWidget', state);
        phone();
        const { rerender } = render(<FurnitureCraftingView />);

        fireEvent.click(button('Throne'));
        fireEvent.click(button('gold'));

        expect(state.selectRecipe).toHaveBeenCalledWith(recipe);
        expect(state.addToMixer).toHaveBeenCalledWith(state.ingredients[0]);

        use('useFurnitureCraftingWidget', { ...state, selectedRecipe: recipe, requiredIngredients: [{ itemName: 'gold', count: 1 }] });
        rerender(<FurnitureCraftingView />);

        const bar = document.querySelector('.octane-handheld-fw-sheet__bar') as HTMLElement;

        fireEvent.click(within(bar).getByRole('button', { name: 'crafting.btn.craft' }));
        expect(state.craft).not.toHaveBeenCalled();

        fireEvent.click(within(bar).getByRole('button', { name: 'generic.confirm' }));
        expect(state.craft).toHaveBeenCalledTimes(1);
    });
});
