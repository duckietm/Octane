import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn(), revive: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@octane/renderer')>()),
    PetType: { MONSTERPLANT: 16 },
    RoomUnitGiveHandItemPetComposer: class {
        constructor(public petId: number) {}
    }
}));

vi.mock('../../../../../api/room/widgets/revivePlantOffer', () => ({ openReviveOffer: mocks.revive }));

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    GetOwnRoomObject: () => ({ model: { getValue: () => 5 } }),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.send
}));

vi.mock('../../../../../hooks', () => ({
    useHasPermission: () => false,
    useNotificationActions: () => ({ showConfirm: vi.fn() }),
    useRoom: () => ({ roomSession: { isRoomOwner: true } }),
    useSessionInfo: () => ({ petRespectRemaining: 0, chatStyleId: 0 }),
    useWiredTools: () => ({ openInspectionForUser: vi.fn(), showInspectButton: false })
}));

vi.mock('../../context-menu/ContextMenuView', () => ({
    ContextMenuView: ({ children }: { children: ReactNode }) => <div>{children}</div>
}));

import { AvatarInfoWidgetOwnPetView } from './AvatarInfoWidgetOwnPetView';
import { AvatarInfoWidgetPetView } from './AvatarInfoWidgetPetView';

const pet = (values: object = {}) =>
    ({ id: 12, roomIndex: 3, name: 'Rex', petType: 0, dead: false, energy: 1, maximumEnergy: 1, level: 1, maximumLevel: 7, ...values }) as never;

describe('pet menus', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it.each([
        ['own', AvatarInfoWidgetOwnPetView],
        ["someone else's", AvatarInfoWidgetPetView]
    ])('gives the hand item to the %s pet', (_name, View) => {
        const onClose = vi.fn();

        render(<View avatarInfo={pet()} onClose={onClose} />);
        fireEvent.click(screen.getByText('infostand.button.pass_hand_item'));

        expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ petId: 12 }));
        expect(onClose).toHaveBeenCalled();
    });

    it('opens the shop for the product that revives a dead plant', () => {
        render(<AvatarInfoWidgetOwnPetView avatarInfo={pet({ petType: 16, dead: true })} onClose={vi.fn()} />);
        fireEvent.click(screen.getByText('infostand.button.revive'));

        expect(mocks.revive).toHaveBeenCalledTimes(1);
    });
});
