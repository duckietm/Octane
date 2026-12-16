/* @vitest-environment jsdom */

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ phase: 'failed', disconnectReason: null as number | null }));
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
    useConnectionState: () => ({ ...state, reconnectAttempt: 7, maxReconnectAttempts: 7 }),
    getReconnectPresentation: (snapshot: { phase: string }) => ({
        isReconnecting: false,
        hasFailed: snapshot.phase === 'failed',
        attempt: 7,
        maxAttempts: 7
    }),
    // A reason the client has no text of its own for.
    getDisconnectReasonKey: () => 'unknown_reason'
}));

const { ReconnectView } = await import('./ReconnectView');

describe('reconnect screen texts', () => {
    afterEach(() => {
        cleanup();
        state.phase = 'failed';
        state.disconnectReason = null;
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
