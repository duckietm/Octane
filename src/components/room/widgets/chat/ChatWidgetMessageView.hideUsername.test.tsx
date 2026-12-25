/* @vitest-environment jsdom */

import { RoomChatSettings } from '@octane/renderer';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatBubbleMessage } from '../../../../api/room/widgets/ChatBubbleMessage';
import { ChatWidgetMessageView } from './ChatWidgetMessageView';

const { selectRoomObject } = vi.hoisted(() => ({ selectRoomObject: vi.fn() }));

vi.mock('@octane/renderer', () => ({
    GetRoomEngine: () => ({ selectRoomObject }),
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

describe('ChatWidgetMessageView hidden username', () => {
    afterEach(() => cleanup());

    it('shows the speaker name by default', () => {
        const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 });
        const { container } = renderBubble(chat);

        expect(container.querySelector('.username')?.textContent).toBe('Frank: ');
    });

    it('drops the name but keeps the bubble, message and pointer when the bot hides it', () => {
        const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 });
        chat.hideUsername = true;
        const { container } = renderBubble(chat);

        expect(container.querySelector('.username')).toBeNull();
        expect(container.querySelector('.chat-bubble')).not.toBeNull();
        expect(container.querySelector('.message')?.textContent).toBe('hello');
        expect(container.querySelector('.pointer')).not.toBeNull();
    });

    it('a notification bubble has no speaker: no name, no pointer, not italic, and a click selects nobody', () => {
        const bubble = (styleId: number) => {
            const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 }, 1, styleId);
            const { container } = renderBubble(chat);

            fireEvent.click(container.querySelector('.bubble-container') as Element);

            return container;
        };

        const notice = bubble(220);
        expect(notice.querySelector('.username')).toBeNull();
        expect(notice.querySelector('.pointer')).toBeNull();
        expect(notice.querySelector('.chat-bubble')).not.toHaveClass('is-aside');
        expect(selectRoomObject).not.toHaveBeenCalled();

        const whisper = bubble(24);
        expect(whisper.querySelector('.chat-bubble')).toHaveClass('is-aside');
        expect(whisper.querySelector('.pointer')).not.toBeNull();
        expect(selectRoomObject).toHaveBeenCalledTimes(1);
    });

    it('fades what is not said aloud, and gives a player bubble a maximum height', () => {
        const classes = (type: number, styleId: number) => {
            const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 }, type, styleId);

            return renderBubble(chat).container.querySelector('.chat-bubble').className;
        };

        expect(classes(0, 0)).not.toContain('is-aside');
        expect(classes(2, 0)).not.toContain('is-aside');
        expect(classes(1, 0)).toContain('is-aside');
        expect(classes(1, 1)).not.toContain('is-aside');
        expect(classes(0, 0)).toContain('is-clipped');
        expect(classes(0, 2)).not.toContain('is-clipped');
    });

    it('puts a new bubble below the chat area, where it rises from', () => {
        const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);
        const chat = new ChatBubbleMessage(1, 1, 42, 'hello', 'hello', 'Frank', { x: 100, y: 100 });

        renderBubble(chat);

        expect(chat.top).toBe(200);
        height.mockRestore();
    });
});
