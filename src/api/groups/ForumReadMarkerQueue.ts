/** The emulator takes one mark-read packet per 2 seconds and drops the rest (GuildForumMarkAsReadEvent.getRatelimit). */
export const FORUM_READ_MARKER_INTERVAL_MS = 2000;
/** A little over the limit, so clock drift between client and server never lands a packet inside it. */
const SEND_MARGIN_MS = 100;
/** The emulator drops a packet with more forums than this (GuildForumInputGuard.MAX_MARK_READ_BATCH). */
export const FORUM_READ_MARKER_MAX_BATCH = 50;

export interface IForumReadMarker {
    groupId: number;
    messageId: number;
    read: boolean;
}

type Timer = ReturnType<typeof setTimeout>;

/**
 * Sends forum read markers so that the emulator keeps every one: markers that come in while the last packet is under
 * 2 seconds old wait and are merged (per forum the newest message, read if any marker said so), and no packet holds
 * more than 50 forums. Leaving a thread and then the forum used to send two packets at once and lose the second.
 */
export class ForumReadMarkerQueue {
    private readonly pending = new Map<number, IForumReadMarker>();
    private lastSentAt = Number.NEGATIVE_INFINITY;
    private timer: Timer | null = null;

    constructor(
        private readonly send: (markers: IForumReadMarker[]) => void,
        private readonly now: () => number = () => Date.now(),
        private readonly schedule: (callback: () => void, delay: number) => Timer = (callback, delay) => setTimeout(callback, delay),
        private readonly cancel: (timer: Timer) => void = (timer) => clearTimeout(timer)
    ) {}

    public push(...markers: IForumReadMarker[]): void {
        for (const marker of markers) {
            if (!marker || marker.groupId <= 0) continue;

            const existing = this.pending.get(marker.groupId);

            this.pending.set(
                marker.groupId,
                existing
                    ? { groupId: marker.groupId, messageId: Math.max(existing.messageId, marker.messageId), read: existing.read || marker.read }
                    : { ...marker }
            );
        }

        this.flush();
    }

    public get pendingCount(): number {
        return this.pending.size;
    }

    public reset(): void {
        if (this.timer !== null) this.cancel(this.timer);

        this.timer = null;
        this.pending.clear();
        this.lastSentAt = Number.NEGATIVE_INFINITY;
    }

    private flush(): void {
        if (!this.pending.size || this.timer !== null) return;

        const wait = this.lastSentAt + FORUM_READ_MARKER_INTERVAL_MS + SEND_MARGIN_MS - this.now();

        if (wait > 0) {
            this.timer = this.schedule(() => {
                this.timer = null;
                this.flush();
            }, wait);

            return;
        }

        const batch = [...this.pending.values()].slice(0, FORUM_READ_MARKER_MAX_BATCH);

        for (const marker of batch) this.pending.delete(marker.groupId);

        this.lastSentAt = this.now();
        this.send(batch);
        this.flush();
    }
}
