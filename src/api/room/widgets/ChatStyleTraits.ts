import { isNotificationChatStyle } from './NotificationChatStyles';

/** The generic system bubble ("!"): like the notices it has no speaker of its own. */
const GENERIC_CHAT_STYLE = 1;

/** The bubbles whose text is light (Chats.css): colour tags use the light palette on them, as AIR does. */
export const LIGHT_TEXT_CHAT_STYLES: ReadonlySet<number> = new Set([
    2, 8, 10, 14, 15, 24, 25, 27, 31, 251, 1006, 1007, 1010, 1015, 1019, 1020, 1021, 1023, 1024, 1026
]);

/** AIR chatstyles_xml systemStyle="true": these always show the whole message, a player style has a maximum height. */
const SYSTEM_CHAT_STYLES: ReadonlySet<number> = new Set([1, 2, 8, 28, 30, 31, 32, 33, 34, 35, 36, 38, 120, 121, 130, 131, 132, 133]);

export const isLightTextChatStyle = (styleId: number): boolean => LIGHT_TEXT_CHAT_STYLES.has(styleId);

/** AIR's `anonymous` styles: no name, no pointer to a speaker and never faded. */
export const isAnonymousChatStyle = (styleId: number): boolean => styleId === GENERIC_CHAT_STYLE || isNotificationChatStyle(styleId);

export const isSystemChatStyle = (styleId: number): boolean => SYSTEM_CHAT_STYLES.has(styleId) || isNotificationChatStyle(styleId);
