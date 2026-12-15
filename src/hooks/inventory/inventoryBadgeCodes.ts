/** The code another badge with this id is listed under (an achievement's previous level); null when there is none. */
export const findBadgeCodeWithId = (badgeIds: ReadonlyMap<string, number>, badgeId: number, badgeCode: string): string | null => {
    if (!badgeId) return null;

    for (const [code, id] of badgeIds) {
        if (id === badgeId && code !== badgeCode) return code;
    }

    return null;
};

/** The list with a received badge: in the place of its previous code when it had one, else first (unseen) or last; never twice. */
export const replaceBadgeCode = (codes: readonly string[], previousCode: string | null, badgeCode: string, unseen: boolean): string[] => {
    const index = previousCode ? codes.indexOf(previousCode) : -1;
    const newValue = codes.filter((code) => code !== badgeCode);

    if (index !== -1) {
        const at = newValue.indexOf(previousCode);

        newValue[at] = badgeCode;

        return newValue;
    }

    if (unseen) newValue.unshift(badgeCode);
    else newValue.push(badgeCode);

    return newValue;
};
