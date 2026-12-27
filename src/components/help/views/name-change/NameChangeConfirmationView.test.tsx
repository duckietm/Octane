/* @vitest-environment jsdom */

import { CheckUserNameResultMessageEvent, UserNameChangeMessageEvent } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NameChangeConfirmationView } from './NameChangeConfirmationView';

const { handlers, simpleAlert } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), simpleAlert: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ChangeUserNameMessageComposer: class {},
    CheckUserNameResultMessageEvent: class {},
    UserNameChangeMessageEvent: class {},
    GetSessionDataManager: () => ({ userId: 7 })
}));
vi.mock('../../../../api', () => ({ LocalizeText: (key: string) => key, SendMessageComposer: vi.fn() }));
vi.mock('../../../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler),
    useNotificationActions: () => ({ simpleAlert })
}));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

describe('NameChangeConfirmationView', () => {
    afterEach(cleanup);

    it('goes back to choosing a name when the server refuses it, and says so when it changed', () => {
        const onAction = vi.fn();

        render(<NameChangeConfirmationView username="abc" onAction={onAction} />);

        fireEvent.click(screen.getByText('generic.ok'));
        act(() => handlers.get(CheckUserNameResultMessageEvent)({ getParser: () => ({ resultCode: 5, nameSuggestions: [] }) }));

        expect(onAction).toHaveBeenLastCalledWith('refused', 'abc');

        act(() => handlers.get(UserNameChangeMessageEvent)({ getParser: () => ({ webId: 7, newName: 'abc' }) }));

        expect(simpleAlert).toHaveBeenCalledWith('help.tutorial.name.changed');
        expect(onAction).toHaveBeenLastCalledWith('close');
    });
});
