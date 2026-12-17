/** The server cuts a guide chat line after this many characters. */
export const GUIDE_CHAT_MAX_LENGTH = 255;

/** The server drops a guide chat line sent sooner than this after the sender's last one. */
export const GUIDE_CHAT_MIN_INTERVAL_MS = 500;

/** Whether a line may go out now: a line the server would drop stays in the field instead of vanishing. */
export const canSendGuideChat = (lastSentAt: number | null, now: number): boolean => lastSentAt === null || now - lastSentAt >= GUIDE_CHAT_MIN_INTERVAL_MS;
