// Message states: 0 and 1 are visible, 10 is hidden by a group administrator, 20 deleted by Hotel staff.
export const MESSAGE_VISIBLE = 1;
export const MESSAGE_HIDDEN_BY_ADMIN = 10;
export const MESSAGE_DELETED_BY_STAFF = 20;

export interface ForumMessageLook {
    /** The state the message is drawn in: -1 for one not read yet, else its own state. */
    state: number;
    panelColor: number;
    textColor: number;
    /** The moderation notice replaces the text. */
    isModerationMessage: boolean;
    hideAction: 'hide' | 'unhide' | null;
}

/**
 * MessageListView.createListItem / getMessageColor / handleButtonVisibility. A message after the last one read is "new":
 * cream text panel, its own text and the hide button, whatever its state.
 */
export const forumMessageLook = (messageState: number, isNew: boolean, canModerate: boolean, isStaff: boolean): ForumMessageLook => {
    const state = isNew ? -1 : messageState;
    const isHiddenByAdmin = state === MESSAGE_HIDDEN_BY_ADMIN;
    const isDeleted = state === MESSAGE_DELETED_BY_STAFF;
    const getTextColor = () => {
        if (isDeleted) return 0xffc6ba;
        if (isHiddenByAdmin) return 0xe9e9e0;

        return isNew ? 0xfff9d9 : 0xffffff;
    };
    const getPanelColor = () => {
        if (isDeleted) return 0xffdfd2;

        return isHiddenByAdmin ? 0xd7d7cf : 0xc6eff9;
    };
    const getHideAction = (): 'hide' | 'unhide' | null => {
        if (!canModerate) return null;
        if (isHiddenByAdmin) return 'unhide';
        if (isDeleted) return isStaff ? 'unhide' : null;

        return 'hide';
    };

    return {
        state,
        panelColor: getPanelColor(),
        textColor: getTextColor(),
        isModerationMessage: (isDeleted && !isStaff) || (state > 1 && !canModerate),
        hideAction: getHideAction()
    };
};

/** MessageListView.update: the messages of a page that come after the last one read. */
export const newForumMessageIds = (messages: ReadonlyArray<{ messageId: number; messageIndex: number }>, lastReadMessageIndex: number): Set<number> =>
    new Set(messages.filter((message) => message.messageIndex > lastReadMessageIndex).map((message) => message.messageId));

// MessageListView: a line that starts with ">" (and the one space after it) is quoted text.
export const FORUM_QUOTE_LINE = /^>(?: ?|$)/;

/** A run of lines of a message that belong together: what the author wrote, or what is quoted from somebody else. */
export interface ForumMessageBlock {
    quote: boolean;
    lines: string[];
}

/**
 * The text of a message as the blocks a phone card draws: the lines in their order, runs of quoted lines (the ">" rule
 * the composer writes quotes with) set apart from the author's own. Blank lines at the edges of a block are dropped,
 * since the gap between two blocks stands for them. forumTextRuns reads the markup inside the lines.
 */
export const forumMessageBlocks = (text: string): ForumMessageBlock[] => {
    const blocks: ForumMessageBlock[] = [];

    for (const line of (text ?? '').split(/\r\n|\r|\n/)) {
        const quote = FORUM_QUOTE_LINE.test(line);
        const last = blocks[blocks.length - 1];
        const content = quote ? line.replace(FORUM_QUOTE_LINE, '') : line;

        if (last && last.quote === quote) last.lines.push(content);
        else blocks.push({ quote, lines: [content] });
    }

    for (const block of blocks) {
        while (block.lines.length && block.lines[0].trim() === '') block.lines.shift();
        while (block.lines.length && block.lines[block.lines.length - 1].trim() === '') block.lines.pop();
    }

    return blocks.filter((block) => block.lines.length > 0);
};

/** A piece of a message in one look. */
export interface ForumTextRun {
    text: string;
    bold: boolean;
    italic: boolean;
    underline: boolean;
}

/** MessageListView.LINE_PATTERN: *bold*, _italic_ or @name, the first of a line; a backslash before one keeps it as typed. */
const FORUM_MARKUP = /\\?(?:(?:\*([^*]+)\*)|(?:_([^_]+)_)|(?:@\S+))/;

type ForumTextLook = Omit<ForumTextRun, 'text'>;

/** MessageListView.parseMessageChunk: bold and italic get a space on both sides, a name loses its "@" and is underlined. */
const parseForumChunk = (chunk: string, look: ForumTextLook, add: (text: string, look: ForumTextLook) => void) => {
    let rest = chunk;

    for (let match = FORUM_MARKUP.exec(rest); match; match = FORUM_MARKUP.exec(rest)) {
        const { index } = match;
        const found = match[0];
        const sign = rest.charAt(index);
        const inner = found.slice(1, -1);

        add(rest.slice(0, index), look);

        if (sign === '*' || sign === '_') {
            add(' ', look);
            parseForumChunk(inner, sign === '*' ? { ...look, bold: true } : { ...look, italic: true }, add);
            add(' ', look);
            rest = rest.slice(index + found.length);
        } else if (sign === '@' && (index === 0 || rest.charAt(index - 1) === ' ')) {
            add(found.slice(1), { ...look, underline: true });
            rest = rest.slice(index + found.length);
        } else {
            add(sign === '@' ? rest.slice(index, index + 2) : rest.charAt(index + 1), look);
            rest = rest.slice(index + 2);
        }
    }

    add(rest, look);
};

/** One line of a message as runs of one look each; a line without markup is one run. */
export const forumTextRuns = (line: string): ForumTextRun[] => {
    const runs: ForumTextRun[] = [];

    parseForumChunk(line, { bold: false, italic: false, underline: false }, (text, look) => {
        if (!text) return;

        const last = runs[runs.length - 1];

        if (last && last.bold === look.bold && last.italic === look.italic && last.underline === look.underline) last.text += text;
        else runs.push({ text, ...look });
    });

    return runs;
};
