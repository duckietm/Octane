/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IRoomData } from '../../../../api';
import { selectOption } from '../../../../test-utils/selectOption';
import { NavigatorRoomSettingsBasicTabView } from './NavigatorRoomSettingsBasicTabView';

const sendMessageComposer = vi.fn();
const setSoundboardRoomMode = vi.fn();
const showConfirm = vi.fn();
const simpleAlert = vi.fn();
let homeRoomId = 0;
let activeRoomId = 1;
let safetyLocked = false;

vi.mock('@octane/renderer', () => ({
    GetSessionDataManager: () => ({ isSafetyLocked: safetyLocked }),
    RoomDeleteComposer: class {},
    RoomSettingsSaveErrorEvent: class {},
    RoomSettingsSaveErrorParser: class {},
    YouTubeRoomSettingsComposer: class {
        constructor(public enabled: boolean) {}
    },
    YouTubeRoomSettingsEvent: class {}
}));

vi.mock('../../../../api', () => ({
    CreateLinkEvent: vi.fn(),
    GetMaxVisitorsList: [25, 50],
    getYoutubeRoomEnabled: () => false,
    LocalizeText: (key: string) =>
        ({
            'widget.room.youtube.shared': 'YouTube is being shared',
            'soundboard.room.allow': 'Allow Soundboard use in this room',
            'soundboard.room.mode.rights': 'Only people with rights'
        })[key] || key,
    SendMessageComposer: (composer: unknown) => sendMessageComposer(composer),
    setYoutubeRoomEnabled: vi.fn(),
    withoutTagHash: (tag: string) => tag.replace(/^#/, '')
}));

vi.mock('../../../../common', () => ({
    Column: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
    Flex: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <div onClick={onClick}>{children}</div>,
    Text: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>
}));

vi.mock('../../../../hooks', () => ({
    useActiveRoomSessionSnapshot: () => ({ roomId: activeRoomId }),
    useMessageEvent: vi.fn(),
    useNavigatorData: () => ({ categories: [], navigatorData: { enteredGuestRoom: null, homeRoomId } }),
    useNotificationActions: () => ({ showConfirm: (...args: unknown[]) => showConfirm(...args), simpleAlert: (...args: unknown[]) => simpleAlert(...args) }),
    useSoundboard: () => ({ roomMode: 1, setRoomMode: setSoundboardRoomMode })
}));

const roomData = {
    roomId: 1,
    roomName: 'Test room',
    roomDescription: '',
    categoryId: 1,
    userCount: 25,
    tradeState: 0,
    tags: [],
    allowWalkthrough: false,
    allowUnderpass: false
} as unknown as IRoomData;

describe('NavigatorRoomSettingsBasicTabView room toggles', () => {
    afterEach(() => {
        cleanup();
        sendMessageComposer.mockClear();
    });

    it('renders the shared-YouTube toggle and reports changes to the server', () => {
        render(<NavigatorRoomSettingsBasicTabView handleChange={vi.fn()} roomData={roomData} onClose={vi.fn()} />);

        const toggle = screen.getByRole('checkbox', { name: 'YouTube is being shared' });

        expect(toggle).not.toBeChecked();

        fireEvent.click(toggle);

        expect(sendMessageComposer).toHaveBeenCalledTimes(1);
        expect((sendMessageComposer.mock.calls[0][0] as { enabled: boolean }).enabled).toBe(true);
    });

    it('offers the soundboard as one whole-room choice and no per-sound controls', () => {
        const { container } = render(<NavigatorRoomSettingsBasicTabView handleChange={vi.fn()} roomData={roomData} onClose={vi.fn()} />);

        const select = screen.getByRole('combobox', { name: 'Allow Soundboard use in this room' });

        expect(select.textContent).toContain('soundboard.room.mode.everyone');

        selectOption(select, 'Only people with rights');

        expect(setSoundboardRoomMode).toHaveBeenCalledWith(2);
        expect(container.textContent).not.toContain('Block');
        expect(container.textContent).not.toContain('Minimum rank');
        expect(container.textContent).not.toContain('Save catalog');
    });
});

describe('NavigatorRoomSettingsBasicTabView tags', () => {
    afterEach(() => cleanup());

    // The room name, then the two tags.
    const tagInputs = (container: HTMLElement) => Array.from(container.querySelectorAll('input.form-control-sm'));

    it('saves nothing when an empty tag field of a room without tags loses focus', () => {
        const handleChange = vi.fn();
        const { container } = render(<NavigatorRoomSettingsBasicTabView handleChange={handleChange} roomData={roomData} onClose={vi.fn()} />);
        const [, firstTag] = tagInputs(container);

        fireEvent.blur(firstTag);

        expect(handleChange).not.toHaveBeenCalledWith('tags', expect.anything());
    });

    it('sends only the tags that are filled in', () => {
        const handleChange = vi.fn();
        const { container } = render(<NavigatorRoomSettingsBasicTabView handleChange={handleChange} roomData={roomData} onClose={vi.fn()} />);
        const [, firstTag] = tagInputs(container);

        fireEvent.change(firstTag, { target: { value: 'games' } });
        fireEvent.blur(firstTag);

        expect(handleChange).toHaveBeenCalledWith('tags', ['games']);
    });

    it('leaves the YouTube switch and the soundboard out of the settings of a room the player is not in', () => {
        activeRoomId = 2;

        try {
            render(<NavigatorRoomSettingsBasicTabView roomData={roomData} handleChange={vi.fn()} onClose={vi.fn()} />);

            // Both name no room: the server changes the room the player stands in.
            expect(screen.queryByText('YouTube is being shared')).toBeNull();
            expect(screen.queryByText('Allow Soundboard use in this room')).toBeNull();
        } finally {
            activeRoomId = 1;
        }
    });
});

describe('NavigatorRoomSettingsBasicTabView delete', () => {
    afterEach(() => {
        cleanup();
        showConfirm.mockClear();
        simpleAlert.mockClear();
        homeRoomId = 0;
    });

    const clickDelete = (changes: Record<string, unknown> = {}) => {
        render(<NavigatorRoomSettingsBasicTabView handleChange={vi.fn()} roomData={{ ...roomData, ...changes }} onClose={vi.fn()} />);
        fireEvent.click(screen.getByText('navigator.roomsettings.delete'));
    };

    it('asks before an ordinary room is deleted', () => {
        clickDelete();

        expect(showConfirm).toHaveBeenCalledTimes(1);
        expect(simpleAlert).not.toHaveBeenCalled();
    });

    it("refuses a group's room and the player's home room, and says why", () => {
        clickDelete({ groupId: 12 });
        cleanup();
        homeRoomId = 1;
        clickDelete();

        expect(showConfirm).not.toHaveBeenCalled();
        expect(simpleAlert.mock.calls.map((call) => call[0])).toEqual(['group.deletebase.body', 'navigator.delete.homeroom.body']);
    });

    it('tells an account with a safety lock why it cannot delete a room', () => {
        safetyLocked = true;
        showConfirm.mockClear();
        simpleAlert.mockClear();
        render(<NavigatorRoomSettingsBasicTabView handleChange={vi.fn()} roomData={roomData} onClose={vi.fn()} />);

        fireEvent.click(screen.getByText('navigator.roomsettings.delete'));
        safetyLocked = false;

        expect(showConfirm).not.toHaveBeenCalled();
        expect(simpleAlert.mock.calls[0][0]).toBe('notifications.text.safety_locked');
    });

    it('saves a tag without the hash typed in front of it', () => {
        const handleChange = vi.fn();
        render(<NavigatorRoomSettingsBasicTabView handleChange={handleChange} roomData={roomData} onClose={vi.fn()} />);
        const tag = screen.getAllByRole('textbox').at(-2);

        fireEvent.change(tag, { target: { value: '#party' } });
        fireEvent.blur(tag);

        expect(handleChange).toHaveBeenCalledWith('tags', ['party']);
    });
});
