export const CHAT_MODE_FREE_FLOW = 0;
export const CHAT_MODE_LINE_BY_LINE = 1;
/** The player's own choice of free flow; a stored 0 means "Room default". */
export const CHAT_MODE_OWN_FREE_FLOW = 2;

/** The player's own choice goes before the room's; "Room default" (0) follows the room. */
export const resolveChatMode = (roomMode: number, userMode: number): number => {
    if (userMode === CHAT_MODE_OWN_FREE_FLOW) return CHAT_MODE_FREE_FLOW;
    if (userMode === CHAT_MODE_LINE_BY_LINE || roomMode === CHAT_MODE_LINE_BY_LINE) return CHAT_MODE_LINE_BY_LINE;

    return CHAT_MODE_FREE_FLOW;
};
