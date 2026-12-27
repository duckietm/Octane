/* @vitest-environment jsdom */
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OfferPurchaseConfirmView } from './OfferPurchaseConfirmView';
import type { OfferWindowView } from './OfferWindowView';

const state = vi.hoisted(() => ({
    sent: [] as unknown[],
    alerts: [] as string[],
    messages: new Map<unknown, (event: unknown) => void>(),
    ui: new Map<string, (event: unknown) => void>(),
    window: null as ComponentProps<typeof OfferWindowView> | null,
    confirm: null as ComponentProps<typeof OfferPurchaseConfirmView> | null
}));

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    SendMessageComposer: (composer: unknown) => state.sent.push(composer)
}));
vi.mock('../../../../hooks/events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => state.messages.set(type, handler),
    useUiEvent: (type: string, handler: (event: unknown) => void) => state.ui.set(type, handler)
}));
vi.mock('../../../../hooks/notification', () => ({
    useNotificationActions: () => ({ simpleAlert: (message: string) => state.alerts.push(message), showConfirm: vi.fn() })
}));
vi.mock('./OfferWindowView', () => ({
    OfferWindowView: (props: ComponentProps<typeof OfferWindowView>) => {
        state.window = props;

        return <div data-testid="offer-window" />;
    }
}));
vi.mock('./OfferBubbleView', () => ({ OfferBubbleView: () => <div data-testid="offer-bubble" /> }));
vi.mock('./OfferPurchaseConfirmView', () => ({
    OfferPurchaseConfirmView: (props: ComponentProps<typeof OfferPurchaseConfirmView>) => {
        state.confirm = props;

        return <div data-testid="offer-confirm" />;
    }
}));

import { PurchaseTargetedOfferComposer, TargetedOfferEvent } from '@octane/renderer';
import { CatalogPurchaseFailureEvent } from '../../../../events';
import { OfferView } from './OfferView';

const bought = () => state.sent.filter((composer) => composer instanceof PurchaseTargetedOfferComposer);

const offer = { id: 7, trackingState: 1, purchaseLimit: 3, expirationTime: 0, priceInCredits: 10, priceInActivityPoints: 0, title: 'deal' };

describe('targeted offer', () => {
    beforeEach(() => {
        state.sent.length = 0;
        state.alerts.length = 0;
        state.messages.clear();
        state.ui.clear();
        render(<OfferView />);
        act(() => state.messages.get(TargetedOfferEvent)({ getParser: () => ({ data: offer }) }));
    });
    afterEach(cleanup);

    it('asks before it buys and goes back to its window when cancelled', () => {
        act(() => state.window.onQuantityChange(2));
        act(() => state.window.onBuy());

        expect(screen.queryByTestId('offer-window')).toBeNull();
        expect(state.confirm.quantity).toBe(2);
        expect(bought()).toHaveLength(0);

        act(() => state.confirm.onCancel());

        expect(screen.getByTestId('offer-window')).toBeTruthy();
        expect(state.window.quantity).toBe(2);
        expect(bought()).toHaveLength(0);
    });

    it('buys once and minimizes', () => {
        act(() => state.window.onBuy());
        act(() => state.confirm.onConfirm());

        expect(bought()).toHaveLength(1);
        expect(screen.getByTestId('offer-bubble')).toBeTruthy();
    });

    it('says why its own purchase was refused, and stays silent about another one', () => {
        const refuse = () => act(() => state.ui.get(CatalogPurchaseFailureEvent.PURCHASE_FAILED)({ code: 0 }));

        refuse();
        expect(state.alerts).toHaveLength(0);

        act(() => state.window.onBuy());
        act(() => state.confirm.onConfirm());
        refuse();
        refuse();

        expect(state.alerts).toHaveLength(1);
    });
});
