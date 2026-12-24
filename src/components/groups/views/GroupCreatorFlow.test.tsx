import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, sendMessage, customize } = vi.hoisted(() => ({
    handlers: new Map<unknown, (event?: unknown) => void>(),
    sendMessage: vi.fn(),
    customize: { value: null as unknown }
}));

vi.mock('@octane/renderer', () => ({
    CreateLinkEvent: vi.fn(),
    FlatCreatedEvent: class {},
    GroupBadgePartsComposer: class {},
    GroupBuyComposer: class {},
    GroupBuyDataComposer: class {},
    GroupBuyDataEvent: class {},
    GroupInformationComposer: class {},
    GroupPurchasedEvent: class {},
    GroupSaveBadgeComposer: class {},
    GroupSaveColorsComposer: class {},
    GroupSaveInformationComposer: class {},
    GuildEditFailedMessageEvent: class {},
    PurchaseErrorMessageEvent: class {}
}));

vi.mock('../../../api', async () => {
    const { GroupBadgePart } = await vi.importActual<typeof import('../../../api/groups/GroupBadgePart')>('../../../api/groups/GroupBadgePart');

    return {
        CreateLinkEvent: vi.fn(),
        GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
        GetGroupMembers: vi.fn(),
        GetLocalStorage: () => null,
        SetLocalStorage: vi.fn(),
        GroupBadgePart,
        HasHabboClub: () => true,
        LocalizeText: (key: string) => key,
        SendMessageComposer: sendMessage,
        localizeWithFallback: (key: string, fallback: string) => fallback ?? key
    };
});

vi.mock('../../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event?: unknown) => void) => handlers.set(type, handler),
    useGroup: () => ({ groupCustomize: customize.value }),
    useNotificationActions: () => ({ simpleAlert: vi.fn() })
}));

// The badge preview needs the renderer's badge textures, which the step-by-step flow does not check.
vi.mock('../../../common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../common')>()),
    LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <i data-code={badgeCode} data-testid="badge" />
}));

import { FlatCreatedEvent, GroupBuyComposer, GroupBuyDataEvent } from '@octane/renderer';
import { selectOption } from '../../../test-utils/selectOption';
import { GroupCreatorView } from './GroupCreatorView';

// The shape GroupBuyDataParser builds: a room map and the server's default badge layers.
const buyDataParser = () => ({
    groupCost: 10,
    availableRooms: new Map<number, string>([[5, 'Mijn kamer']]),
    badgeParts: [
        { isBase: true, key: 1, color: 1, position: 4 },
        { isBase: false, key: 10, color: 1, position: 4 },
        { isBase: false, key: 0, color: 1, position: 4 },
        { isBase: false, key: 0, color: 1, position: 4 },
        { isBase: false, key: 0, color: 1, position: 4 }
    ]
});

const buyCount = () => sendMessage.mock.calls.filter(([composer]) => composer instanceof GroupBuyComposer).length;

describe('group creator purchase flow', () => {
    beforeEach(() => {
        sendMessage.mockClear();
        handlers.clear();
        customize.value = {
            badgeBases: [{ id: 1, images: ['a', 'b'] }],
            badgeSymbols: [{ id: 10, images: ['a', 'b'] }],
            badgePartColors: [
                { id: 1, color: 'ffffff' },
                { id: 2, color: '000000' }
            ],
            groupColorsA: [{ id: 0, color: 'ffffff' }],
            groupColorsB: [{ id: 0, color: 'ffffff' }]
        };
    });

    afterEach(() => cleanup());

    it('walks identity, badge, colors and confirmation and sends the buy', () => {
        render(<GroupCreatorView onClose={vi.fn()} />);

        act(() => handlers.get(GroupBuyDataEvent)({ getParser: buyDataParser }));

        fireEvent.change(screen.getByRole('textbox', { name: 'group.edit.name' }), { target: { value: 'Mijn groep' } });
        selectOption(screen.getByRole('combobox', { name: 'group.edit.base' }), 'Mijn kamer');

        fireEvent.click(screen.getByRole('button', { name: 'group.create.nextstep' }));
        fireEvent.click(screen.getByRole('button', { name: 'group.create.nextstep' }));
        fireEvent.click(screen.getByRole('button', { name: 'group.create.nextstep' }));

        const buy = screen.getByRole('button', { name: 'group.create.confirm.buy' });

        expect(buy).toBeEnabled();

        fireEvent.click(buy);

        expect(buyCount()).toBe(1);
    });

    const openCreator = (parser: object = buyDataParser()) => {
        render(<GroupCreatorView onClose={vi.fn()} />);
        act(() => handlers.get(GroupBuyDataEvent)({ getParser: () => parser }));
        fireEvent.change(screen.getByRole('textbox', { name: 'group.edit.name' }), { target: { value: 'Mijn groep' } });
    };
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'group.create.nextstep' }));
    const isOnIdentity = () => screen.queryByRole('textbox', { name: 'group.edit.name' }) !== null;

    it('warns once about a room with rights and goes on the second time', () => {
        openCreator({ ...buyDataParser(), roomsWithRights: new Set([5]) });
        selectOption(screen.getByRole('combobox', { name: 'group.edit.base' }), 'Mijn kamer');

        next();
        expect(isOnIdentity()).toBe(true);
        expect(screen.getByText(/Someone has rights in this room/)).toBeInTheDocument();

        next();
        expect(isOnIdentity()).toBe(false);
    });

    it('lists a room made meanwhile first and asks the home room again', () => {
        openCreator();
        selectOption(screen.getByRole('combobox', { name: 'group.edit.base' }), 'Mijn kamer');
        act(() => handlers.get(FlatCreatedEvent)({ getParser: () => ({ roomId: 9, roomName: 'Nieuwe kamer' }) }));

        expect(screen.getByRole('textbox', { name: 'group.edit.name' })).toHaveValue('Mijn groep');
        next();
        expect(isOnIdentity()).toBe(true);

        selectOption(screen.getByRole('combobox', { name: 'group.edit.base' }), 'Nieuwe kamer');
        next();
        expect(isOnIdentity()).toBe(false);
    });

    it('shows a part on the badge while it is pointed at', () => {
        customize.value = {
            ...(customize.value as object),
            badgeSymbols: [
                { id: 10, images: ['a', 'b'] },
                { id: 12, images: ['a', 'b'] }
            ]
        };
        openCreator();
        selectOption(screen.getByRole('combobox', { name: 'group.edit.base' }), 'Mijn kamer');
        next();

        const codes = () => screen.getAllByTestId('badge').map((badge) => badge.getAttribute('data-code'));

        fireEvent.click(document.querySelectorAll('.octane-group-native__layer-part')[3]);
        expect(codes()[0]).toBe('b01014s10014');

        const items = document.querySelectorAll('.octane-group-native__part-item');
        fireEvent.pointerEnter(items[2]);
        expect(codes()[0]).toBe('b01014s12014');
        fireEvent.pointerLeave(items[2]);
        expect(codes()[0]).toBe('b01014s10014');
    });
});
