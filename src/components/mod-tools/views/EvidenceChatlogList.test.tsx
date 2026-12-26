/* @vitest-environment jsdom */
import { ChatRecordData } from '@octane/renderer';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ sent: [] as { name: string; args: unknown[] }[], links: [] as string[] }));

vi.mock('@octane/renderer', async () => {
    const make = (name: string) =>
        class {
            name = name;
            args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...(await vi.importActual<Record<string, unknown>>('@octane/renderer')),
        ChatRecordData: Object.assign(make('ChatRecordData'), {
            TYPE_ROOM_CHAT: 1,
            TYPE_IM_SESSION: 2,
            TYPE_DISCUSSION_THREAD: 3,
            TYPE_DISCUSSION_MESSAGE: 4,
            TYPE_SELFIE: 5,
            TYPE_PHOTO: 6
        }),
        ModerateThreadMessageComposer: make('thread'),
        ModerateMessageMessageComposer: make('message'),
        CreateLinkEvent: (link: string) => state.links.push(link)
    };
});
vi.mock('../../../api', async () => ({
    ...(await vi.importActual<Record<string, unknown>>('../../../api')),
    SendMessageComposer: (composer: { name: string; args: unknown[] }) => state.sent.push(composer),
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

import { HandheldModChatlogList } from '../handheld/HandheldModChatlogView';
import { type Evidence, EvidenceChatlogList, headerOf } from './EvidenceChatlogList';

const post = (recordType: number) =>
    ({ recordType, groupId: 4, threadId: 5, messageId: 6, messageIndex: 27, roomId: 0, context: new Map(), chatlog: [] }) as unknown as ChatRecordData;
const options = { onOpenRoomTool: () => undefined, onEnterRoom: () => undefined };

const evidence = (serial: number, picked: number): Evidence => ({
    serial,
    subject: `cfh:${serial}`,
    caption: '',
    highlights: new Map(),
    records: [
        {
            recordType: ChatRecordData.TYPE_ROOM_CHAT,
            roomId: 1,
            roomName: 'Lobby',
            context: new Map(),
            chatlog: Array.from({ length: 60 }, (_, index) => ({
                timestamp: '12:00',
                userId: 8,
                userName: 'someone',
                message: `line ${index}`,
                hasHighlighting: index >= picked
            }))
        } as unknown as ChatRecordData
    ]
});

describe('the evidence of a report', () => {
    beforeEach(() => {
        state.sent.length = 0;
        state.links.length = 0;
    });
    afterEach(cleanup);

    it('opens the reported thread itself, and hides it as staff', () => {
        const onHidden = vi.fn();
        const header = headerOf(post(ChatRecordData.TYPE_DISCUSSION_THREAD), { ...options, onHidden });

        header.action2.onClick();
        header.action.onClick();

        expect(state.links).toEqual(['groupforum/4/5']);
        expect(state.sent.map(({ name, args }) => ({ name, args }))).toEqual([{ name: 'thread', args: [4, 5, 20] }]);
        expect(onHidden).toHaveBeenCalledOnce();
    });

    it('opens the reported message in its thread, and hides that message alone', () => {
        const header = headerOf(post(ChatRecordData.TYPE_DISCUSSION_MESSAGE), options);

        header.action2.onClick();
        header.action.onClick();

        expect(state.links).toEqual(['groupforum/4/5/27']);
        expect(state.sent.map(({ name, args }) => ({ name, args }))).toEqual([{ name: 'message', args: [4, 5, 6, 20] }]);
    });

    it('starts at the first line the reporter picked', () => {
        const list = (data: Evidence) => (
            <EvidenceChatlogList
                evidence={data}
                listWidth={400}
                scrollbarHeight={200}
                scrollbarX={400}
                viewHeight={200}
                onOpenUserInfo={() => undefined}
                {...options}
            />
        );
        const { container, rerender } = render(list(evidence(1, 99)));
        const top = () => Number.parseFloat((container.querySelector('.native0-list > div') as HTMLElement).style.top);

        expect(top()).toBeCloseTo(0);
        rerender(list(evidence(2, 20)));
        expect(top()).toBeLessThan(-300);
        rerender(list(evidence(3, 99)));
        expect(top()).toBeCloseTo(0);
    });

    it('scrolls to that line on a phone', () => {
        const scrolled: string[] = [];

        Element.prototype.scrollIntoView = function (this: Element) {
            scrolled.push(this.textContent ?? '');
        };
        render(<HandheldModChatlogList evidence={evidence(4, 20)} onOpenUserInfo={() => undefined} {...options} />);

        expect(screen.getByTestId('mod-chatlog')).toBeInTheDocument();
        expect(scrolled).toHaveLength(1);
        expect(scrolled[0]).toContain('line 20');
    });
});
