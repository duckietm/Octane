/* @vitest-environment jsdom */

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    phase: 'failed',
    disconnectReason: null as number | null,
    key: 'unknown_reason',
    onBan: null as null | ((event: unknown) => void)
}));
const texts = vi.hoisted(
    () =>
        ({
            'octane.reconnect.back_to_hotel': 'Retour à l’hôtel',
            'octane.reconnect.disconnected': 'Déconnecté'
        }) as Record<string, string>
);

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (key: string, fallback: string) => texts[key] ?? fallback
}));
vi.mock('../../hooks', () => ({
    useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => {
        state.onBan = handler;
    },
    useConnectionState: () => ({ ...state, reconnectAttempt: 7, maxReconnectAttempts: 7 }),
    getReconnectPresentation: (snapshot: { phase: string }) => ({
        isReconnecting: false,
        hasFailed: snapshot.phase === 'failed',
        attempt: 7,
        maxAttempts: 7
    }),
    // A reason the client has no text of its own for.
    getDisconnectReasonKey: () => state.key
}));

const { ReconnectView } = await import('./ReconnectView');

describe('reconnect screen texts', () => {
    afterEach(() => {
        cleanup();
        state.phase = 'failed';
        state.disconnectReason = null;
        state.key = 'unknown_reason';
    });

    it('says until when and why a player is banned', () => {
        state.phase = 'disconnected';
        state.disconnectReason = 1;
        state.key = 'just_banned';

        render(<ReconnectView />);
        act(() => state.onBan({ getParser: () => ({ banExpirySeconds: 3600, reason: 'Test 1', localizedReason: '' }) }));

        expect(screen.getByText(/^for the following reason: Test 1$/)).toBeInTheDocument();
        expect(screen.getByText(/^You are banned until .*\d/)).toBeInTheDocument();

        act(() => state.onBan({ getParser: () => ({ banExpirySeconds: -1, reason: 'Test 1', localizedReason: '' }) }));
        expect(screen.queryByText(/banned until/)).toBeNull();
    });

    it('translates the way back on the session expired screen', () => {
        render(<ReconnectView />);

        expect(screen.getByRole('link').textContent).toBe('Retour à l’hôtel');
    });

    it('translates the title of a disconnect without a text of its own', () => {
        state.phase = 'disconnected';
        state.disconnectReason = 99;

        render(<ReconnectView />);

        expect(screen.getByText('Déconnecté')).toBeInTheDocument();
    });
});
