import { cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const links = vi.hoisted(() => [] as string[]);

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@octane/renderer')>()),
    CreateLinkEvent: (link: string) => links.push(link)
}));

import { HtmlContent } from './HtmlContent';
import { Text } from './Text';

describe('HtmlContent', () => {
    beforeEach(() => {
        links.length = 0;
    });

    afterEach(cleanup);

    it('puts the HTML in a span when no element is given', () => {
        const { container } = render(<HtmlContent html="<b>bold</b> text" policy="text" />);

        expect(container.innerHTML).toBe('<span><b>bold</b> text</span>');
    });

    it('keeps the element it is given, with its props and its ref', () => {
        const ref = createRef<HTMLDivElement>();
        const { container } = render(<HtmlContent html="<i>page</i>" policy="text" render={<div ref={ref} className="page" data-testid="host" />} />);

        expect(container.innerHTML).toBe('<div class="page" data-testid="host"><i>page</i></div>');
        expect(ref.current).toBe(container.firstElementChild);
    });

    it('renders through a component that forwards its props', () => {
        const { container } = render(<HtmlContent html="<b>1</b> group" policy="text" render={<Text center className="count" />} />);
        const host = container.firstElementChild;

        expect(host.tagName).toBe('DIV');
        expect(host.className).toContain('text-center');
        expect(host.className).toContain('count');
        expect(host.innerHTML).toBe('<b>1</b> group');
    });

    it('drops images, classes and handlers from a text anyone can write', () => {
        const { container } = render(
            <HtmlContent html={'<span class="fixed inset-0" onclick="x()">hi</span><img src="https://x/y.png"><script>bad()</script>'} policy="text" />
        );

        expect(container.firstElementChild.innerHTML).toBe('<span>hi</span>');
    });

    it('keeps the classes of a hotel text', () => {
        const { container } = render(<HtmlContent html={'<span class="note">hi</span>'} policy="hotel" />);

        expect(container.firstElementChild.innerHTML).toBe('<span class="note">hi</span>');
    });

    it('opens an event: link of a links text in the client', () => {
        const { getByText } = render(<HtmlContent html={'<a href="event:habbopages/rules.html">Rules</a>'} policy="links" render={<div />} />);

        fireEvent.click(getByText('Rules'));

        expect(links).toEqual(['habbopages/rules.html']);
    });

    it('leaves a web link of a links text to the browser', () => {
        const { getByText } = render(<HtmlContent html={'<a href="https://example.org/">Site</a>'} policy="links" render={<div />} />);

        fireEvent.click(getByText('Site'));

        expect(links).toEqual([]);
    });

    it('does not hand link clicks on for the other policies', () => {
        const { getByText } = render(<HtmlContent html={'<a href="#octane-event:habbopages/rules.html">Rules</a>'} policy="formatted" render={<div />} />);

        fireEvent.click(getByText('Rules'));

        expect(links).toEqual([]);
    });

    it('renders formatted markup as it is', () => {
        const markup = '<span style="display: table-cell; padding: 0 4px">a</span><br />b';
        const { container } = render(<HtmlContent html={markup} policy="formatted" render={<div />} />);

        expect(container.firstElementChild.innerHTML).toBe('<span style="display: table-cell; padding: 0 4px">a</span><br>b');
    });
});
