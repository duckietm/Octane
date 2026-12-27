import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomWidgetUpdateRentableBotChatEvent } from '../../../../api';
import { AvatarInfoRentableBotChatView } from './AvatarInfoRentableBotChatView';

const mocks = vi.hoisted(() => ({ sendMessageComposer: vi.fn() }));

vi.mock('@octane/renderer', () => ({
    BotSkillSaveComposer: class {
        public args: unknown[];

        constructor(...args: unknown[]) {
            this.args = args;
        }
    }
}));

vi.mock('../../../../api', () => ({
    BotSkillsEnum: { SETUP_CHAT: 2 },
    GetBotSkillWindowPosition: () => ({ x: 0, y: 0 }),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    GetRoomObjectBounds: () => null,
    GetRoomSession: () => null,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    OpenUrl: vi.fn(),
    SendMessageComposer: mocks.sendMessageComposer
}));

vi.mock('../../../../api/octane/GetConfigurationValue', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback
}));

vi.mock('../../../../common', () => ({
    DraggableWindow: ({ children }: { children: ReactNode }) => <div data-testid="draggable">{children}</div>,
    DraggableWindowPosition: { NOTHING: 'NOTHING' }
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const chatEvent = {
    objectId: 3,
    category: 100,
    botId: 77,
    chat: 'hello',
    automaticChat: true,
    mixSentences: false,
    chatDelay: 5
} as unknown as RoomWidgetUpdateRentableBotChatEvent;

describe('AvatarInfoRentableBotChatView', () => {
    it('draws both checkboxes in the right-hand column of their row', () => {
        render(<AvatarInfoRentableBotChatView chatEvent={chatEvent} onClose={vi.fn()} />);

        const boxes = screen.getAllByRole('checkbox');

        expect(boxes).toHaveLength(2);
        for (const box of boxes) {
            expect(box).toHaveClass('air-bot-skill-checkbox');
            expect(box.closest('.air-bot-skill-row')).not.toBeNull();
        }
    });

    it('saves the text, the two switches and the delay the emulator keeps (at least 7 seconds)', () => {
        const onClose = vi.fn();

        render(<AvatarInfoRentableBotChatView chatEvent={chatEvent} onClose={onClose} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'bot.skill.chatter.configuration.markov' }));
        fireEvent.click(screen.getByRole('button', { name: 'save' }));

        expect(mocks.sendMessageComposer.mock.calls[0][0].args).toEqual([77, 2, 'hello;#;true;#;7;#;true']);
        expect(onClose).toHaveBeenCalled();
    });
});

describe('AvatarInfoWidgetView mounts a new chat form per bot', () => {
    it("keys the form by the bot, so a second bot does not get the first bot's fields", async () => {
        const { readFileSync } = await import('node:fs');
        const { resolve } = await import('node:path');
        const source = readFileSync(resolve(__dirname, 'AvatarInfoWidgetView.tsx'), 'utf8');
        const view = source.slice(source.indexOf('<AvatarInfoRentableBotChatView'), source.indexOf('chatEvent={rentableBotChatEvent}'));

        expect(view).toContain('key={`${rentableBotChatEvent.botId}:${rentableBotChatEvent.chat}`}');
    });

    it('does not save chat over the emulator budget of 120 characters over all lines', () => {
        const onClose = vi.fn();

        render(<AvatarInfoRentableBotChatView chatEvent={chatEvent} onClose={onClose} />);
        fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: `${'a'.repeat(80)}\n${'b'.repeat(41)}` } });

        expect(screen.getByText('121 / 120')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'save' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'save' }));
        expect(mocks.sendMessageComposer).not.toHaveBeenCalled();

        fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: `${'a'.repeat(80)}\n\n${'b'.repeat(40)}` } });
        expect(screen.getByText('120 / 120')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'save' }));
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(1);
    });
});
