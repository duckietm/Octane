import { describe, expect, it } from 'vitest';
import { FORUM_READ_MARKER_MAX_BATCH, ForumReadMarkerQueue, type IForumReadMarker } from './ForumReadMarkerQueue';

const createQueue = () => {
    let time = 10_000;
    const sent: IForumReadMarker[][] = [];
    const timers: { at: number; callback: () => void }[] = [];
    const queue = new ForumReadMarkerQueue(
        (markers) => sent.push(markers),
        () => time,
        (callback, delay) => {
            const timer = { at: time + delay, callback };
            timers.push(timer);
            return timer as unknown as ReturnType<typeof setTimeout>;
        },
        (timer) => {
            const index = timers.indexOf(timer as unknown as { at: number; callback: () => void });
            if (index >= 0) timers.splice(index, 1);
        }
    );
    const advance = (ms: number) => {
        time += ms;
        for (const timer of timers.filter((entry) => entry.at <= time)) {
            timers.splice(timers.indexOf(timer), 1);
            timer.callback();
        }
    };

    return { queue, sent, advance };
};

describe('ForumReadMarkerQueue', () => {
    it('sends at once, then holds a second marker until the emulator takes it again', () => {
        const { queue, sent, advance } = createQueue();

        queue.push({ groupId: 1, messageId: 5, read: false });
        queue.push({ groupId: 1, messageId: 9, read: true });

        expect(sent).toEqual([[{ groupId: 1, messageId: 5, read: false }]]);

        advance(1999);
        expect(sent).toHaveLength(1);

        advance(200);
        expect(sent[1]).toEqual([{ groupId: 1, messageId: 9, read: true }]);
    });

    it('merges waiting markers of one forum into the newest message, read if any said so', () => {
        const { queue, sent, advance } = createQueue();

        queue.push({ groupId: 7, messageId: 1, read: false });
        queue.push({ groupId: 2, messageId: 4, read: true }, { groupId: 3, messageId: 8, read: false });
        queue.push({ groupId: 2, messageId: 3, read: false });
        advance(2100);

        expect(sent[1]).toEqual([
            { groupId: 2, messageId: 4, read: true },
            { groupId: 3, messageId: 8, read: false }
        ]);
    });

    it('never puts more than 50 forums in one packet', () => {
        const { queue, sent, advance } = createQueue();

        queue.push(...Array.from({ length: 60 }, (_, index) => ({ groupId: index + 1, messageId: 1, read: true })));

        expect(sent[0]).toHaveLength(FORUM_READ_MARKER_MAX_BATCH);
        expect(queue.pendingCount).toBe(10);

        advance(2100);
        expect(sent[1]).toHaveLength(10);
        expect(queue.pendingCount).toBe(0);
    });

    it('drops what waits when the session ends', () => {
        const { queue, sent, advance } = createQueue();

        queue.push({ groupId: 1, messageId: 1, read: false });
        queue.push({ groupId: 2, messageId: 1, read: false });
        queue.reset();
        advance(5000);

        expect(sent).toHaveLength(1);
        queue.push({ groupId: 3, messageId: 1, read: false });
        expect(sent).toHaveLength(2);
    });
});
