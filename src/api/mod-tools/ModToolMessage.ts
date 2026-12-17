/** The server refuses a moderation message longer than this, and with it the whole action. */
export const MOD_TOOL_MESSAGE_MAX_LENGTH = 1000;

/** The server trims a moderation message and refuses an empty one: only spaces counts as no message. */
export const isBlankModMessage = (message: string): boolean => message.trim().length === 0;
