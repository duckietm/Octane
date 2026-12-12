import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RegisterDialog } from './RegisterDialog';

vi.mock('../TurnstileWidget', () => ({
    TurnstileWidget: ({ onToken, resetSignal }: { onToken: (token: string) => void; resetSignal: number }) => {
        useEffect(() => onToken(`token-${resetSignal}`), [onToken, resetSignal]);

        return <div data-testid="turnstile" />;
    }
}));

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const submitStep = async (indicator: string) => {
    await act(async () => {
        fireEvent.submit(screen.getByText(indicator).closest('form'));
    });
};

describe('the register dialog', () => {
    it('goes back to the security check when finishing fails, since the failed try spent the token', async () => {
        const onSubmit = vi.fn(async (_body: unknown, onDialogReset: () => void) => onDialogReset());

        render(
            <RegisterDialog
                onCancel={vi.fn()}
                onSubmit={onSubmit}
                onCheckEmail={vi.fn(async () => ({ available: true }))}
                onCheckUsername={vi.fn(async () => ({ available: true }))}
                onCheckServer={vi.fn(async () => true)}
                submitting={false}
                error={null}
                info={null}
                turnstileEnabled={true}
                turnstileSiteKey="site-key"
                roomTemplatesUrl=""
            />
        );

        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-pass' } });
        fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'secret-pass' } });
        await submitStep('1/3');

        fireEvent.change(screen.getByPlaceholderText('HabboName'), { target: { value: 'Ada' } });
        await submitStep('2/3');
        await submitStep('3/3');

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ username: 'Ada', turnstileToken: 'token-0' }), expect.any(Function));
        expect(screen.getByText('2/3')).toBeTruthy();
        expect(screen.getByTestId('turnstile')).toBeTruthy();
    });
});
