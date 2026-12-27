import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    sent: [] as unknown[],
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('../../../hooks/events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        mocks.handlers.set(type, handler);
    }
}));
vi.mock('../../../hooks', async () => await import('../../../hooks/hotel-view/useBadgeRequest'));
vi.mock('../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: unknown) => mocks.sent.push(composer)
}));

import { GetIsBadgeRequestFulfilledComposer, IsBadgeRequestFulfilledEvent, RequestABadgeComposer } from '@octane/renderer';
import { BADGE_REQUEST_CLAIM_TIMEOUT_MS, BADGE_REQUEST_RETRY_MS } from '../../../hooks/hotel-view/useBadgeRequest';
import { HotelViewRequestBadgeWidget } from './HotelViewRequestBadgeWidget';

const answer = (requestCode: string, fulfilled: boolean) =>
    act(() => mocks.handlers.get(IsBadgeRequestFulfilledEvent)?.({ getParser: () => ({ requestCode, fulfilled }) }));

const sentOf = (type: new (code: string) => unknown) => mocks.sent.filter((composer) => composer instanceof type);

describe('hotel view badge request', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mocks.sent.length = 0;
        mocks.handlers.clear();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('asks until the server answers and shows the button for a badge still to claim', () => {
        render(<HotelViewRequestBadgeWidget requestCode="summer" buttonText="" />);

        expect(sentOf(GetIsBadgeRequestFulfilledComposer)).toHaveLength(1);
        act(() => vi.advanceTimersByTime(BADGE_REQUEST_RETRY_MS));
        expect(sentOf(GetIsBadgeRequestFulfilledComposer)).toHaveLength(2);

        answer('winter', false);
        expect(screen.queryByRole('button')).toBeNull();

        answer('summer', false);
        expect(screen.getByRole('button', { name: 'Claim badge' })).toBeEnabled();
        act(() => vi.advanceTimersByTime(BADGE_REQUEST_RETRY_MS * 3));
        expect(sentOf(GetIsBadgeRequestFulfilledComposer)).toHaveLength(2);
    });

    it('claims once and hides when the badge is in', () => {
        render(<HotelViewRequestBadgeWidget requestCode="summer" buttonText="Get it" />);
        answer('summer', false);

        fireEvent.click(screen.getByRole('button', { name: 'Get it' }));
        fireEvent.click(screen.getByRole('button', { name: 'Get it' }));
        expect(sentOf(RequestABadgeComposer)).toHaveLength(1);
        expect(screen.getByRole('button', { name: 'Get it' })).toBeDisabled();

        answer('summer', true);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('hides for a player who has the badge and for an offer that closed', () => {
        const { unmount } = render(<HotelViewRequestBadgeWidget requestCode="summer" buttonText="Get it" />);

        answer('summer', true);
        expect(screen.queryByRole('button')).toBeNull();
        unmount();

        render(<HotelViewRequestBadgeWidget requestCode="summer" buttonText="Get it" />);
        answer('summer', false);
        fireEvent.click(screen.getByRole('button', { name: 'Get it' }));
        answer('summer', false);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('works again when a claim is never answered', () => {
        render(<HotelViewRequestBadgeWidget requestCode="summer" buttonText="Get it" />);
        answer('summer', false);
        fireEvent.click(screen.getByRole('button', { name: 'Get it' }));
        act(() => vi.advanceTimersByTime(BADGE_REQUEST_CLAIM_TIMEOUT_MS));

        expect(screen.getByRole('button', { name: 'Get it' })).toBeEnabled();
    });

    it('asks nothing and shows nothing without a code', () => {
        const { container } = render(<HotelViewRequestBadgeWidget requestCode="" buttonText="Get it" />);

        expect(mocks.sent).toHaveLength(0);
        expect(container).toBeEmptyDOMElement();
    });
});
