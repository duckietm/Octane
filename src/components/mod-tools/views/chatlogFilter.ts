/** Whether a line said by `username` matches what the moderator typed (speaker or message, any case). An empty query matches everything. */
export const chatlineMatches = (username: string, message: string, query: string): boolean => {
    const needle = query.trim().toLowerCase();

    if (!needle.length) return true;

    return (message ?? '').toLowerCase().includes(needle) || (username ?? '').toLowerCase().includes(needle);
};
