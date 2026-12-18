/* @vitest-environment jsdom */

import { RoomChatSettings } from '@octane/renderer';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatBubbleMessage } from '../../../../api/room/widgets/ChatBubbleMessage';
import { ChatWidgetMessageView } from './ChatWidgetMessageView';

vi.mock('@octane/renderer', () => ({
    GetRoomEngine: () => ({ selectRoomObject: vi.fn() }),
    RoomChatSettings: { CHAT_BUBBLE_WIDTH_WIDE: 0, CHAT_BUBBLE_WIDTH_NORMAL: 1, CHAT_BUBBLE_WIDTH_THIN: 2 },
    RoomObjectCategory: { UNIT: 100 }
}));

vi.mock('../../../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    GetServerMentionAliases: () => null
}));

vi.mock('../../../../common', () => ({
    UserIdentityView: ({ username }: { username: string }) => <span className="username">{username}: </span>
}));

vi.mock('../../../../hooks', () => ({
    useOnClickChat: () => ({ onClickChat: vi.fn() })
}));

vi.mock('../../../../hooks/session/useSessionSnapshots', () => ({
    useUserDataSnapshot: () => ({ userName: 'Viewer' })
}));

const renderBubble = (chat: ChatBubbleMessage) =>
    render(<ChatWidgetMessageView chat={chat} makeRoom={vi.fn()} bubbleWidth={RoomChatSettings.CHAT_BUBBLE_WIDTH_NORMAL} />);

describe('ChatWidgetMessageView speech visibility indicator', () => {
    afterEach(() => cleanup());

    it.each([
        [0, '#64B5F6'],
        [4, '#EF8F8F'],
        [8, '#E5E9EF']
    ])('draws the badge in colour %i at the top left of the bubble', (color, hex) => {
        const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 });
        chat.speechIndicatorColor = color;
        const { container } = renderBubble(chat);
        const badge = container.querySelector<HTMLElement>('.chat-bubble > .octane-speech-indicator');

        expect(badge).not.toBeNull();
        expect(badge.getAttribute('aria-hidden')).toBe('true');
        expect(badge.style.getPropertyValue('--speech-indicator-color')).toBe(hex);
    });

    it.each([-1, 9])('draws no badge for colour %i', (color) => {
        const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 });
        chat.speechIndicatorColor = color;
        const { container } = renderBubble(chat);

        expect(container.querySelector('.octane-speech-indicator')).toBeNull();
        expect(container.querySelector('.message')?.textContent).toBe('hello');
    });

    it('draws no badge on a plain chat message', () => {
        const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 });
        const { container } = renderBubble(chat);

        expect(container.querySelector('.octane-speech-indicator')).toBeNull();
    });
});
