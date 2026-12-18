import { GetConfigurationValue } from '../octane/GetConfigurationValue';

/** The emulator keeps at most this many characters of chat for a bot, over all its lines (`hotel.bot.max.chatlength`). */
export const BOT_CHAT_DEFAULT_MAX_LENGTH = 120;

/** The emulator clamps a bot's chat delay to these seconds (BotManager.MINIMUM_CHAT_SPEED / MAXIMUM_CHAT_SPEED). */
export const BOT_CHAT_MIN_DELAY = 7;
export const BOT_CHAT_MAX_DELAY = 604800;

/** `bot.chat.max.length`; keep it equal to the emulator's `hotel.bot.max.chatlength`. */
export const getBotChatMaxLength = (): number => {
    const configured = Math.floor(Number(GetConfigurationValue<number>('bot.chat.max.length', BOT_CHAT_DEFAULT_MAX_LENGTH)));

    return Number.isFinite(configured) && configured > 0 ? configured : BOT_CHAT_DEFAULT_MAX_LENGTH;
};

/** The characters the emulator counts against that budget: every line that is not empty. */
export const botChatLength = (text: string): number =>
    (text ?? '')
        .split(/\r\n|\r|\n/)
        .filter((line) => line.length > 0)
        .reduce((total, line) => total + line.length, 0);

/** The delay the emulator will keep, so the window sends what the bot will really use. */
export const clampBotChatDelay = (delay: number): number => {
    if (!Number.isFinite(delay)) return BOT_CHAT_MIN_DELAY;

    return Math.max(BOT_CHAT_MIN_DELAY, Math.min(BOT_CHAT_MAX_DELAY, Math.floor(delay)));
};
