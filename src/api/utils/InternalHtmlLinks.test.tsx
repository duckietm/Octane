import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const links = vi.hoisted(() => [] as string[]);

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@octane/renderer')>()),
    CreateLinkEvent: (link: string) => links.push(link)
}));

import { HtmlContent } from '../../common/HtmlContent';
import { SanitizeHtmlWithInternalLinks } from './InternalHtmlLinks';

describe('internal html links (AIR link_target internal)', () => {
    beforeEach(() => {
        links.length = 0;
    });

    afterEach(cleanup);

    it('keeps event: links and opens them in the client', () => {
        const html = '1. <a href="event:habbopages/wired_actie.html" style="color:#000;font-weight:bold;" >Wired Acties</a>.';
        const { getByText } = render(<HtmlContent html={html} policy="links" render={<div />} />);

        fireEvent.click(getByText('Wired Acties'));

        expect(links).toEqual(['habbopages/wired_actie.html']);
    });

    it('still removes scripts and handlers', () => {
        const html = SanitizeHtmlWithInternalLinks('<a href="javascript:alert(1)" onclick="x()">x</a><script>bad()</script>');

        expect(html).not.toContain('javascript:');
        expect(html).not.toContain('onclick');
        expect(html).not.toContain('<script');
    });

    it('leaves ordinary links alone', () => {
        const { getByText } = render(<HtmlContent html={'<a href="https://hotel.example/">site</a>'} policy="links" render={<div />} />);

        fireEvent.click(getByText('site'));

        expect(links).toEqual([]);
    });
});
