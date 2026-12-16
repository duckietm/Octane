/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';
import { NavigatorRoomSettingsBasicTabView } from './NavigatorRoomSettingsBasicTabView';

const sendMessageComposer = vi.fn();
const setSoundboardRoomMode = vi.fn();
let activeRoomId = 1;

vi.mock('@octane/renderer', () => ({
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
    setYoutubeRoomEnabled: vi.fn()
}));

vi.mock('../../../../common', () => ({
    Column: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
    Flex: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <div onClick={onClick}>{children}</div>,
    Text: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>
}));

vi.mock('../../../../hooks', () => ({
    useActiveRoomSessionSnapshot: () => ({ roomId: activeRoomId }),
    useMessageEvent: vi.fn(),
    useNavigatorData: () => ({ categories: [] }),
    useNotificationActions: () => ({ showConfirm: vi.fn() }),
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
} as any;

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
