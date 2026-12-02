import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForgotDialog } from './ForgotDialog';

afterEach(() => cleanup());

const dialog = (onSubmit = vi.fn()) => {
    render(<ForgotDialog error={null} info={null} submitting={false} turnstileEnabled={false} turnstileSiteKey="" onCancel={vi.fn()} onSubmit={onSubmit} />);

    return onSubmit;
};

const submit = async () => {
    await act(async () => {
        fireEvent.submit(screen.getByLabelText('Email address').closest('form'));
    });
};

describe('the forgotten password dialog', () => {
    it('asks for an address before sending anything', async () => {
        const onSubmit = dialog();

        await submit();

        expect(onSubmit).not.toHaveBeenCalled();
        expect(screen.getByText('Please enter your email address.')).toBeTruthy();
    });

    it('sends the trimmed address with the captcha token', async () => {
        const onSubmit = dialog();

        fireEvent.change(screen.getByLabelText('Email address'), { target: { value: '  ada@example.com ' } });
        await submit();

        expect(onSubmit).toHaveBeenCalledWith({ email: 'ada@example.com', turnstileToken: '' }, expect.any(Function));
    });
});
