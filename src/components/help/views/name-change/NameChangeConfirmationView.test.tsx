/* @vitest-environment jsdom */

import { CheckUserNameResultMessageEvent } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NameChangeConfirmationView } from './NameChangeConfirmationView';

const { handlers } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ChangeUserNameMessageComposer: class {},
    CheckUserNameResultMessageEvent: class {},
    UserNameChangeMessageEvent: class {}
}));
vi.mock('../../../../api', () => ({ LocalizeText: (key: string) => key, SendMessageComposer: vi.fn() }));
vi.mock('../../../../hooks', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler) }));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

describe('NameChangeConfirmationView refused name', () => {
    afterEach(cleanup);

    it('says the name was taken instead of waiting forever', () => {
        render(<NameChangeConfirmationView username="abc" onAction={vi.fn()} />);

        fireEvent.click(screen.getByText('generic.ok'));
        act(() => handlers.get(CheckUserNameResultMessageEvent)({ getParser: () => ({ resultCode: 5, nameSuggestions: [] }) }));

        expect(screen.getByText('help.tutorial.name.taken')).toBeTruthy();
    });
});
