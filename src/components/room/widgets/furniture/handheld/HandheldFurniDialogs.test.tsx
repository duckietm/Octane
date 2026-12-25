/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ hooks: {} as Record<string, unknown>, sent: [] as unknown[], links: [] as string[] }));

vi.mock('../../../../../api/utils/LocalizeText', () => ({
    LocalizeText: (key: string, params: string[] = null, values: string[] = null) =>
        (params ?? []).reduce((text, param, index) => `${text} ${param}=${values?.[index]}`, key)
}));

vi.mock('../../../../../hooks', async (importOriginal) => {
    const original = await importOriginal<Record<string, unknown>>();
    const proxy: Record<string, unknown> = { ...original };
    for (const name of [
        'useFurnitureStickieWidget',
        'useFurnitureSpamWallPostItWidget',
        'useFurniturePresentWidget',
        'useInventoryFurni',
        'useCatalogUiState',
        'useFurnitureEcotronBoxWidget',
        'useFurnitureFriendFurniWidget',
        'useFurnitureFootballGateWidget',
        'useRoom'
    ])
        proxy[name] = () => h.hooks[name];
    return proxy;
});

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    SendMessageComposer: (composer: unknown) => h.sent.push(composer),
    ShowVipBenefits: () => h.links.push('vip-benefits')
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    CreateLinkEvent: (link: string) => h.links.push(link),
    OpenMysteryTrophyMessageComposer: class {
        constructor(
            public objectId: number,
            public text: string
        ) {}
    },
    AvatarFigurePartType: { MALE: 'M', FEMALE: 'F' }
}));

import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { useWiredRewardStore } from '../../../../../hooks/rooms/widgets/wiredRewardStore';
import { useHandheldStore } from '../../../../../state/handheldStore';
import { EffectBoxConfirmView } from '../context-menu/EffectBoxConfirmView';
import { VipRequiredView } from '../context-menu/VipRequiredView';
import { FurnitureEcotronBoxView } from '../FurnitureEcotronBoxView';
import { FurnitureFootballGateView } from '../FurnitureFootballGateView';
import { FurnitureFriendFurniView } from '../FurnitureFriendFurniView';
import { FurnitureGiftOpeningView } from '../FurnitureGiftOpeningView';
import { FurnitureMysteryTrophyOpenDialogView } from '../FurnitureMysteryTrophyOpenDialogView';
import { FurnitureSpamWallPostItView } from '../FurnitureSpamWallPostItView';
import { FurnitureStickieView } from '../FurnitureStickieView';
import { FurnitureWiredChestRewardView } from '../FurnitureWiredChestRewardView';

const goHandheld = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

const stickie = () => ({
    objectId: 3,
    color: '9CCEFF',
    text: 'Party at 8',
    type: 'post_it',
    canModify: true,
    canWrite: true,
    updateColor: vi.fn(),
    updateText: vi.fn(),
    trash: vi.fn(),
    onClose: vi.fn()
});

beforeEach(() => {
    h.sent = [];
    h.links = [];
    h.hooks = {};
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('small furni dialogs on a phone', () => {
    it('keeps the desktop note when not on a phone', () => {
        h.hooks.useFurnitureStickieWidget = stickie();

        render(<FurnitureStickieView />);

        expect(document.querySelector('.octane-stickie')).not.toBeNull();
        expect(screen.queryByTestId('handheld-stickie')).toBeNull();
    });

    it('shows a note as a card: colours, tap to write (saved when the field is left), delete and close', () => {
        const hook = stickie();
        h.hooks.useFurnitureStickieWidget = hook;
        goHandheld();

        render(<FurnitureStickieView />);

        expect(screen.getByTestId('handheld-stickie')).toBeInTheDocument();
        expect(document.querySelector('.octane-stickie')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: '#FFFF33' }));
        expect(hook.updateColor).toHaveBeenCalledWith('FFFF33');

        fireEvent.click(screen.getByRole('button', { name: 'Party at 8' }));
        const field = screen.getByRole('textbox');
        fireEvent.change(field, { target: { value: 'Party at 9' } });
        fireEvent.blur(field);
        expect(hook.updateText).toHaveBeenCalledWith('Party at 9');

        fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
        expect(hook.trash).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getAllByRole('button', { name: /close|generic.close/i })[0]);
        expect(hook.onClose).toHaveBeenCalledTimes(1);
    });

    it('lets a player with rights write, without the colours and the delete of the owner', () => {
        const hook = { ...stickie(), canModify: false };
        h.hooks.useFurnitureStickieWidget = hook;
        goHandheld();

        render(<FurnitureStickieView />);

        expect(screen.queryByRole('button', { name: '#FFFF33' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Party at 8' }));
        fireEvent.blur(screen.getByRole('textbox'));
        expect(hook.updateText).toHaveBeenCalledWith('Party at 8');
    });

    it('lets nobody without rights change a note', () => {
        h.hooks.useFurnitureStickieWidget = { ...stickie(), canModify: false, canWrite: false };
        goHandheld();

        render(<FurnitureStickieView />);

        expect(screen.queryByRole('button', { name: '#FFFF33' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Party at 8' })).toBeNull();
        expect(screen.getByText('Party at 8')).toBeInTheDocument();
    });

    it('writes a spam-wall note as it is typed and posts it from the green button', () => {
        const hook = { objectId: 3, color: 'FFFF33', setColor: vi.fn(), text: '', setText: vi.fn(), canModify: true, onClose: vi.fn() };
        h.hooks.useFurnitureSpamWallPostItWidget = hook;
        goHandheld();

        render(<FurnitureSpamWallPostItView />);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hello' } });
        expect(hook.setText).toHaveBeenCalledWith('Hello');

        fireEvent.click(screen.getByRole('button', { name: 'Stick it on' }));
        expect(hook.onClose).toHaveBeenCalledTimes(1);
    });

    it('opens a gift and gives one back from the card', () => {
        const hook = {
            objectId: 5,
            text: 'Happy birthday',
            isOwnerOfFurniture: true,
            senderName: 'Henk',
            senderFigure: 'hd-1',
            trustedSender: false,
            placedItemId: -1,
            openPresent: vi.fn(),
            onClose: vi.fn()
        };
        h.hooks.useFurniturePresentWidget = hook;
        h.hooks.useInventoryFurni = { groupItems: [] };
        h.hooks.useCatalogUiState = { setGiftReceiver: vi.fn() };
        goHandheld();

        render(<FurnitureGiftOpeningView />);

        expect(screen.getByText('Happy birthday')).toBeInTheDocument();
        expect(screen.getByText(/NEVER visit websites/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'widget.furni.present.open_gift' }));
        expect(hook.openPresent).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: /widget.furni.present.give_gift/ }));
        expect(h.links).toContain('catalog/open/gift_shop');
    });

    it('engraves a mystery trophy with the same packet as the desktop', () => {
        const onClose = vi.fn();
        goHandheld();

        render(<FurnitureMysteryTrophyOpenDialogView objectId={7} onClose={onClose} />);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Champion' } });
        fireEvent.click(screen.getByRole('button', { name: 'generic.ok' }));

        expect(h.sent).toEqual([expect.objectContaining({ objectId: 7, text: 'Champion' })]);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('picks an outfit at the football gate', () => {
        const hook = { objectId: 4, setObjectId: vi.fn(), onClose: vi.fn() };
        h.hooks.useFurnitureFootballGateWidget = hook;
        goHandheld();

        render(<FurnitureFootballGateView />);
        fireEvent.click(screen.getByRole('button', { name: 'widget.furni.clothingchange.gender.female' }));

        expect(h.links).toEqual(['avatar-editor/show/F/4']);
        expect(hook.setObjectId).toHaveBeenCalledWith(-1);
    });

    it('uses an effect box from its card', () => {
        const roomSession = { activateMultistateItem: vi.fn() };
        const onClose = vi.fn();
        h.hooks.useRoom = { roomSession };
        goHandheld();

        render(<EffectBoxConfirmView objectId={9} onClose={onClose} />);
        fireEvent.click(screen.getByRole('button', { name: 'generic.ok' }));

        expect(roomSession.activateMultistateItem).toHaveBeenCalledWith(9);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('opens the HC center and closes, and leaves the card open for the benefits', () => {
        const onClose = vi.fn();
        goHandheld();

        render(<VipRequiredView kind="gate" onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', { name: /What's so great/ }));
        expect(h.links).toEqual(['vip-benefits']);
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Get HC!' }));
        expect(h.links).toContain('habboUI/open/hccenter');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('opens a surprise box only when it may', () => {
        const hook = {
            objectId: 2,
            card: 'ecotronbox_card',
            date: '1-1-2026',
            prizeName: null,
            prizeImageUrl: null,
            canOpen: true,
            open: vi.fn(),
            onClose: vi.fn()
        };
        h.hooks.useFurnitureEcotronBoxWidget = hook;
        goHandheld();

        const { rerender } = render(<FurnitureEcotronBoxView />);
        fireEvent.click(screen.getByRole('button', { name: 'Open the box' }));
        expect(hook.open).toHaveBeenCalledTimes(1);

        h.hooks.useFurnitureEcotronBoxWidget = { ...hook, canOpen: false };
        rerender(<FurnitureEcotronBoxView />);
        expect(screen.queryByRole('button', { name: 'Open the box' })).toBeNull();
    });

    it('confirms a love lock and cancels through the lock handler', () => {
        const hook = {
            objectId: 1,
            type: 0,
            stage: 1,
            partnerConfirmed: false,
            usernames: [],
            figures: [],
            date: null,
            onClose: vi.fn(),
            cancelLock: vi.fn(),
            respond: vi.fn()
        };
        h.hooks.useFurnitureFriendFurniWidget = hook;
        goHandheld();

        render(<FurnitureFriendFurniView />);

        fireEvent.click(screen.getByRole('button', { name: 'friend.furniture.confirm.lock.button.confirm' }));
        expect(hook.respond).toHaveBeenCalledWith(true);
        fireEvent.click(screen.getByRole('button', { name: 'friend.furniture.confirm.lock.button.cancel' }));
        expect(hook.cancelLock).toHaveBeenCalledTimes(1);
        expect(screen.queryByText('friend.furniture.confirm.lock.other.locked')).toBeNull();
    });

    it('shows one wired reward at a time, the newest first', () => {
        h.hooks.useRoom = { roomSession: { roomId: 1 } };
        goHandheld();

        render(<FurnitureWiredChestRewardView />);
        act(() =>
            useWiredRewardStore.setState({
                receipts: { 1: { id: 1, text: 'first', nodes: [] }, 2: { id: 2, text: 'second', nodes: [{ type: 0, amount: 5 }] } } as never,
                open: [1, 2]
            })
        );

        expect(screen.getAllByTestId('handheld-wired-reward')).toHaveLength(1);
        expect(screen.getByText('second')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: '5' }));
        expect(h.links).toEqual(['habboUI/open/vault']);

        fireEvent.click(screen.getByRole('button', { name: 'Yayy' }));
        expect(screen.getByText('first')).toBeInTheDocument();
    });
});
