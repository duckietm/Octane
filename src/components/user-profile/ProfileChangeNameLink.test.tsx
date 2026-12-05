import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProfileChangeNameLink } from './ProfileChangeNameLink';

const mocks = vi.hoisted(() => ({
    send: vi.fn(),
    dispatch: vi.fn(),
    confirm: vi.fn(),
    alert: vi.fn(),
    enabled: true,
    handlers: new Map<string, (event: unknown) => void>()
}));

vi.mock('@octane/renderer', () => ({
    BuyNameChangeComposer: class BuyNameChangeComposer {},
    GetNameChangeOfferComposer: class GetNameChangeOfferComposer {},
    NameChangeBoughtEvent: class NameChangeBoughtEvent {},
    NameChangeOfferEvent: class NameChangeOfferEvent {}
}));

vi.mock('../../api', () => ({
    DispatchUiEvent: mocks.dispatch,
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'namechange.paid.enabled' ? mocks.enabled : fallback),
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.send
}));

vi.mock('../../events', () => ({
    HelpNameChangeEvent: class HelpNameChangeEvent {
        static INIT = 'HNCE_INIT';
        constructor(public readonly type: string) {}
    }
}));

vi.mock('../../hooks/events', () => ({
    useMessageEvent: (type: { name: string }, handler: (event: unknown) => void) => {
        mocks.handlers.set(type.name, handler);
    }
}));

vi.mock('../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../hooks/help/usePaidNameChange')>('../../hooks/help/usePaidNameChange');

    return { ...actual, useNotificationActions: () => ({ showConfirm: mocks.confirm, simpleAlert: mocks.alert }) };
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.enabled = true;
    mocks.handlers.clear();
});

const fire = (name: string, parser: unknown) => act(() => mocks.handlers.get(name)?.({ getParser: () => parser }));

describe('ProfileChangeNameLink', () => {
    it('buys a change after a confirm and opens the name change window', () => {
        render(<ProfileChangeNameLink className="link" />);

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('button')).toBeNull();

        fire('NameChangeOfferEvent', { credits: 50, daysLeft: 0, allowed: false });
        fireEvent.click(screen.getByRole('button', { name: 'Change name (50 credits)' }));
        expect(mocks.confirm.mock.calls[0][0]).toBe('Buy a name change for 50 credits? You pick the new name next.');

        act(() => mocks.confirm.mock.calls[0][1]());
        fire('NameChangeBoughtEvent', { result: 0 });

        expect(mocks.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'HNCE_INIT' }));
        expect(mocks.alert).not.toHaveBeenCalled();
    });

    it('reports a refused purchase and waits out the cooldown', () => {
        render(<ProfileChangeNameLink className="link" />);

        fire('NameChangeOfferEvent', { credits: 50, daysLeft: 0, allowed: false });
        fireEvent.click(screen.getByRole('button'));
        act(() => mocks.confirm.mock.calls[0][1]());
        fire('NameChangeBoughtEvent', { result: 3 });
        expect(mocks.alert.mock.calls[0][0]).toContain('enough credits');

        fire('NameChangeOfferEvent', { credits: 50, daysLeft: 4, allowed: false });
        expect((screen.getByRole('button', { name: 'Change name in 4 days' }) as HTMLButtonElement).disabled).toBe(true);
    });

    it('opens the window straight away when a change is allowed, and shows nothing while off', () => {
        const { unmount } = render(<ProfileChangeNameLink className="link" />);

        fire('NameChangeOfferEvent', { credits: -1, daysLeft: 0, allowed: true });
        fireEvent.click(screen.getByRole('button', { name: 'Change name' }));
        expect(mocks.dispatch).toHaveBeenCalledTimes(1);
        unmount();

        mocks.enabled = false;
        render(<ProfileChangeNameLink className="link" />);
        fire('NameChangeOfferEvent', { credits: 50, daysLeft: 0, allowed: false });
        expect(screen.queryByRole('button')).toBeNull();
        expect(mocks.send).toHaveBeenCalledTimes(1);
    });
});
