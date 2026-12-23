/** The chat bubbles of wired notices (AIR's `notification_*` styles and the WIRED Link speaker): no speaker, no name, no pointer. */
const NOTIFICATION_CHAT_STYLES = new Set([34, 200, 201, 202, 210, 211, 212, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229, 250, 251, 252, 253]);

export const isNotificationChatStyle = (styleId: number): boolean => NOTIFICATION_CHAT_STYLES.has(styleId);
