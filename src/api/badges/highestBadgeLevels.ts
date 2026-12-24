/** An achievement badge without its level: `ACH_Xm10QuestCompleted3` is level 3 of `ACH_Xm10QuestCompleted`. */
const splitBadgeLevel = (code: string): [string, number] => {
    const [, name, level] = /^(.*?)(\d*)$/.exec(code) ?? [code, code, ''];

    return [name, Number(level)];
};

/** The badges in their own order, with of every achievement only the highest level owned. */
export const highestBadgeLevels = (codes: readonly string[]): string[] => {
    const highest = new Map<string, number>();

    for (const code of codes) {
        if (!code.startsWith('ACH_')) continue;

        const [name, level] = splitBadgeLevel(code);

        highest.set(name, Math.max(level, highest.get(name) ?? 0));
    }

    return codes.filter((code) => {
        if (!code.startsWith('ACH_')) return true;

        const [name, level] = splitBadgeLevel(code);

        return level === highest.get(name);
    });
};
