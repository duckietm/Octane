/* @vitest-environment jsdom */

import { cleanup, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HandheldModActionView } from './HandheldModSanctionViews';

// Both pages sit in one window, as the phone mod tools keep them in one sheet.
const page = (title: string, sanctionIndex: number, onSanction = vi.fn()) => (
    <HandheldModActionView
        title={title}
        topicLabel="Topic"
        topicCaption=""
        topics={[]}
        topicIndex={-1}
        onTopic={vi.fn()}
        sanctionLabel="Sanction"
        sanctionCaption=""
        sanctions={['Alert', 'Mute', 'Ban']}
        sanctionIndex={sanctionIndex}
        onSanction={onSanction}
        infoText=""
        message=""
        onMessage={vi.fn()}
        templates={[]}
        templateCaption=""
        onTemplate={vi.fn()}
        defaultLabel="Default"
        defaultText=""
        defaultEnabled={false}
        onDefault={vi.fn()}
        customLabel="Custom"
        onCustom={vi.fn()}
        applied={[]}
        appliedTitle=""
        onClose={vi.fn()}
    />
);

describe('HandheldModActionView', () => {
    afterEach(cleanup);

    it('takes no longer a message than the server accepts, so a sanction is not dropped', () => {
        const { getByTestId } = render(page('Action for anna', 1));

        expect(getByTestId('mod-action-text').getAttribute('maxLength')).toBe('1000');
    });

    it('gives each mod action page its own radio group', () => {
        const { container } = render(
            <div className="draggable-window">
                {page('Action for anna', 1)}
                {page('Action for bob', -1)}
            </div>
        );
        const [first, second] = Array.from(container.querySelectorAll('section'));
        const names = (section: Element) =>
            within(section as HTMLElement)
                .getAllByRole('radio')
                .map((radio) => radio.getAttribute('data-radio-name'));

        expect(names(first)).toHaveLength(3);
        expect(new Set(names(first)).size).toBe(1);
        expect(names(first)[0]).toBeTruthy();
        expect(names(first)[0]).not.toBe(names(second)[0]);
        // The second page has nothing checked: its first radio is reachable with Tab.
        expect(
            within(second as HTMLElement)
                .getAllByRole('radio')[0]
                .getAttribute('tabindex')
        ).not.toBe('-1');
    });
});
