import { cloneElement, type FC, type MouseEvent, type ReactElement } from 'react';
import { handleInternalLinkClick, SanitizeHtmlWithInternalLinks } from '../api/utils/InternalHtmlLinks';
import { SanitizeHotelHtml, SanitizeHtml, SanitizePageHtml } from '../api/utils/SanitizeHtml';

/**
 * Who may have written the HTML decides what is kept of it:
 * - `text`: anything a player, staff member or the server can put words into. Text formatting and web links only.
 * - `hotel`: the hotel's own texts (catalog pages, collectibles), which may carry images and classes. Never a text that
 *   holds something a player wrote or chose.
 * - `links`: a hotel text whose `event:` links open in the client.
 * - `page`: a help page, which keeps its layout.
 * - `formatted`: markup this client built from escaped text (RoomChatFormatter). It is rendered as it is, so it must
 *   never be a string that reached the client as HTML.
 */
export type HtmlPolicy = 'text' | 'hotel' | 'links' | 'page' | 'formatted';

const SANITIZERS: Record<HtmlPolicy, (html: string) => string> = {
    text: SanitizeHtml,
    hotel: SanitizeHotelHtml,
    links: SanitizeHtmlWithInternalLinks,
    page: SanitizePageHtml,
    formatted: (html) => html
};

interface HtmlHostProps {
    dangerouslySetInnerHTML?: { __html: string };
    onClick?: (event: MouseEvent<HTMLElement>) => void;
}

export interface HtmlContentProps {
    html: string;
    policy: HtmlPolicy;
    /** The element the HTML goes into, with the props it has anyway. A `span` when left out. */
    render?: ReactElement<HtmlHostProps>;
}

/**
 * Renders an HTML string inside `render`, sanitized here by `policy`. It is the one place in the client that sets
 * inner HTML: a caller hands over the string as it came and names who could have written it.
 */
export const HtmlContent: FC<HtmlContentProps> = ({ html, policy, render = <span /> }) => {
    const props: HtmlHostProps = { dangerouslySetInnerHTML: { __html: SANITIZERS[policy](html) } };

    // The links inside are the controls; the element only passes their clicks on to the client's link events.
    if (policy === 'links') props.onClick = handleInternalLinkClick;

    return cloneElement(render, props);
};
