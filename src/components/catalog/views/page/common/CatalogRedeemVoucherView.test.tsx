import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sent = vi.hoisted(() => [] as unknown[]);

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@octane/renderer')>()),
    RedeemVoucherMessageComposer: class {},
    VoucherRedeemErrorMessageEvent: class {},
    VoucherRedeemOkMessageEvent: class {}
}));
vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
vi.mock('../../../../../hooks', () => ({
    useMessageEvent: () => {},
    useNotificationActions: () => ({ simpleAlert: vi.fn() }),
    useUiEvent: () => {}
}));

import { CatalogRedeemVoucherView } from './CatalogRedeemVoucherView';

afterEach(cleanup);

describe('voucher field', () => {
    it('redeems on Enter, once until the answer', () => {
        render(<CatalogRedeemVoucherView text="code" />);

        const field = screen.getByPlaceholderText('code');

        fireEvent.change(field, { target: { value: 'TEST1' } });
        fireEvent.keyDown(field, { key: 'a' });
        expect(sent).toHaveLength(0);

        fireEvent.keyDown(field, { key: 'Enter' });
        fireEvent.keyDown(field, { key: 'Enter' });
        expect(sent).toHaveLength(1);
    });
});
