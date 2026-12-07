/* @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WiredMessageEditor } from './WiredMessageEditor';

vi.mock('../../../../common', async () => {
    const { createElement, Fragment } = await import('react');
    const box = ({ children }: { children?: unknown }) => createElement('div', null, children as never);

    return {
        DraggableWindowPosition: { CENTER: 'center' },
        OctaneCardView: box,
        OctaneCardContentView: box,
        OctaneCardHeaderView: ({ headerText, onCloseClick }: { headerText: string; onCloseClick: () => void }) =>
            createElement('button', { type: 'button', 'data-testid': 'close', onClick: onCloseClick }, headerText),
        Text: ({ children }: { children?: unknown }) => createElement(Fragment, null, children as never)
    };
});

const trigger = { contexts: [{ type: 7, placeholderNames: ['score'] }] } as never;

const Harness = ({ limit = 400 }: { limit?: number }) => {
    const [value, setValue] = useState('hello world');

    return (
        <WiredMessageEditor
            count={value.length}
            limit={limit}
            normalize={(text) => text.slice(0, limit)}
            preview={{ styleId: 34, bubbleWidth: 1 }}
            trigger={trigger}
            value={value}
            onChange={setValue}
        />
    );
};

const open = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Open the message editor' }));

    return screen.getByRole('textbox', { name: 'Message editor' }) as HTMLTextAreaElement;
};

afterEach(cleanup);

describe('the wired message editor pop-out', () => {
    it('stays closed until its button is used and closes again', () => {
        render(<Harness />);

        expect(screen.queryByRole('textbox', { name: 'Message editor' })).toBeNull();

        open();
        fireEvent.click(screen.getByTestId('close'));

        expect(screen.queryByRole('textbox', { name: 'Message editor' })).toBeNull();
    });

    it('wraps the selection in a tag, in the field and the pop-out alike', () => {
        render(<Harness />);

        const editor = open();

        editor.setSelectionRange(6, 11);
        fireEvent.click(screen.getByRole('button', { name: 'Bold' }));

        expect(editor.value).toBe('hello [b]world[/b]');
        expect(screen.getAllByRole('textbox').map((box) => (box as HTMLTextAreaElement).value)).toEqual(['hello [b]world[/b]', 'hello [b]world[/b]']);
        expect([editor.selectionStart, editor.selectionEnd]).toEqual([9, 14]);
        expect(screen.getByText('18/400')).toBeTruthy();
    });

    it('inserts the align marker at the caret and shows the result in the preview', () => {
        const { container } = render(<Harness />);
        const editor = open();

        editor.setSelectionRange(5, 5);
        fireEvent.click(screen.getByRole('button', { name: 'Align' }));

        expect(editor.value).toBe('hello[a] world');
        expect(container.querySelector('.chat-bubble.bubble-34 .message')?.textContent).toBe('hello world');
    });

    it('leaves the text alone when a tag would not fit', () => {
        render(<Harness limit={12} />);

        const editor = open();

        editor.setSelectionRange(0, 5);
        fireEvent.click(screen.getByRole('button', { name: 'Italic' }));

        expect(editor.value).toBe('hello world');
    });

    it('typing in the pop-out changes the field', () => {
        render(<Harness />);

        const editor = open();

        fireEvent.change(editor, { target: { value: 'new text' } });

        expect((screen.getAllByRole('textbox')[0] as HTMLTextAreaElement).value).toBe('new text');
    });
});
