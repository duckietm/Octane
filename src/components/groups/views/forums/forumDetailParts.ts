// The texts reach the client cut at their first quote ("<a href"); the v75 html fields drop the stray bracket and show "a href".
export const stripTags = (text: string) => text.replace(/<[^>]*>/g, '').replace(/</g, '');

/** A piece of a details line: plain text, or a name that links to its profile. */
export interface ForumDetailPart {
    text: string;
    /** The client link of the anchor, without its "event:". */
    link: string | null;
}

/** The "By <a href="event:friendbar/user/...">name</a> ..." texts as plain pieces and links; other tags are dropped. */
export const forumDetailParts = (html: string): ForumDetailPart[] => {
    const parts: ForumDetailPart[] = [];
    const anchors = /<a\b[^>]*?href="event:([^"]*)"[^>]*>(.*?)<\/a>/gi;
    let end = 0;

    const add = (text: string, link: string | null) => {
        const clean = stripTags(text);

        if (clean) parts.push({ text: clean, link });
    };

    for (const match of html.matchAll(anchors)) {
        add(html.slice(end, match.index), null);
        add(match[2], match[1]);
        end = match.index + match[0].length;
    }

    add(html.slice(end), null);

    return parts;
};
