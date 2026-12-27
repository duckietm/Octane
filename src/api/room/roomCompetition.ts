/** One stretch of a competition text; `linked` when the text underlines it. */
export interface CompetitionTextPart {
    /** Where the part starts in the text, which tells the parts apart. */
    start: number;
    text: string;
    linked: boolean;
}

/** Where the underlined words of a competition text go. */
export type CompetitionLink = 'catalog' | 'hotel' | 'talent';

export const COMPETITION_SUBMIT_DONE = 0;
export const COMPETITION_SUBMIT_MISSING_FURNI = 3;
export const COMPETITION_SUBMIT_ROOM_TOO_OLD = 5;
/** The visitor lacks what the talent track gives. */
const VOTE_PERK_MISSING = 1;
/** The visitor voted for this room before (Octane servers). */
export const COMPETITION_VOTE_CAST = 3;

/** The hotel's competition texts carry `<b>` and `<u>`: only their words are shown. */
export const plainCompetitionText = (text: string): string => (text ?? '').replace(/<[^>]*>/g, '');

/** Splits a text at its `<u>` words, which AIR draws as the link. */
export const splitCompetitionText = (text: string): CompetitionTextPart[] => {
    const parts: CompetitionTextPart[] = [];
    const source = text ?? '';
    let position = 0;

    const add = (start: number, end: number, linked: boolean) => {
        const words = plainCompetitionText(source.slice(start, end));

        if (words) parts.push({ start, text: words, linked });
    };

    for (const match of source.matchAll(/<u>(.*?)<\/u>/gis)) {
        add(position, match.index, false);
        add(match.index, match.index + match[0].length, true);
        position = match.index + match[0].length;
    }

    add(position, source.length, false);

    return parts;
};

/**
 * The info text's link per result, as AIR's RoomCompetitionController sets it: what is still missing is for sale, the
 * rules and the prizes are on the hotel view, and a visitor who may not vote yet sees the talent track. The vote's
 * "all entries" does nothing in AIR either.
 */
export const getCompetitionLink = (mode: 'submit' | 'vote', result: number): CompetitionLink | null => {
    if (mode === 'vote') return result === VOTE_PERK_MISSING ? 'talent' : null;

    switch (result) {
        case COMPETITION_SUBMIT_MISSING_FURNI:
            return 'catalog';
        case COMPETITION_SUBMIT_DONE:
        case 1:
        case 6:
            return 'hotel';
        default:
            return null;
    }
};
