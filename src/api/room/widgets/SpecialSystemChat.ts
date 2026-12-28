const SPECIAL_SYSTEM_TEXTS: Readonly<Record<number, string>> = { 67: '6666666...  77777777777777...' };

/** The fixed text of AIR's special system message (chat type 12), or null for a number AIR has no text for. */
export const specialSystemChatText = (type: number): string | null => SPECIAL_SYSTEM_TEXTS[type] ?? null;
