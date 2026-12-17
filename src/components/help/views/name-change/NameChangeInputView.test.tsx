/* @vitest-environment jsdom */

import { CheckUserNameResultMessageEvent } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NameChangeInputView } from './NameChangeInputView';

const { handlers } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    CheckUserNameMessageComposer: class {},
    CheckUserNameResultMessageEvent: class {}
}));
vi.mock('../../../../api', () => ({ LocalizeText: (key: string) => key, SendMessageComposer: vi.fn() }));
vi.mock('../../../../hooks', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler) }));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));
vi.mock('./NameChangePreviewView', () => ({ NameChangePreviewView: () => null }));

const answer = (resultCode: number, name = '') =>
    act(() => handlers.get(CheckUserNameResultMessageEvent)({ getParser: () => ({ resultCode, name, nameSuggestions: [] }) }));

describe('NameChangeInputView check answers', () => {
    afterEach(cleanup);

    it('ignores the answer for a name the player changed after checking', () => {
        render(<NameChangeInputView onAction={vi.fn()} />);
        const field = screen.getByRole('textbox');

        fireEvent.change(field, { target: { value: 'abc' } });
        fireEvent.click(screen.getByText('tutorial.name_change.check'));
        fireEvent.change(field, { target: { value: 'abcd' } });
        answer(0);

        // The free answer was for "abc": "abcd" was never checked, and the server would ignore its confirm.
        expect(screen.queryByText('help.tutorial.name.available')).toBeNull();

        fireEvent.click(screen.getByText('tutorial.name_change.check'));
        answer(0);

        expect(screen.getByText('help.tutorial.name.available')).toBeTruthy();
    });

    it('matches a late answer to the name it is for', () => {
        render(<NameChangeInputView onAction={vi.fn()} />);
        const field = screen.getByRole('textbox');

        fireEvent.change(field, { target: { value: 'abc' } });
        fireEvent.click(screen.getByText('tutorial.name_change.check'));
        fireEvent.change(field, { target: { value: 'abcd' } });
        fireEvent.click(screen.getByText('tutorial.name_change.check'));

        // The answer for "abc" lands after "abcd" was sent: it said free, while "abcd" is taken.
        answer(0, 'abc');
        expect(screen.queryByText('help.tutorial.name.available')).toBeNull();

        answer(5, 'abcd');
        expect(screen.queryByText('help.tutorial.name.available')).toBeNull();
        expect(screen.getByText('tutorial.name_change.pick').closest('button')).toBeDisabled();
    });
});
