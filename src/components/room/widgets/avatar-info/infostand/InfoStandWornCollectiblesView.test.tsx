import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InfoStandWornCollectiblesView } from './InfoStandWornCollectiblesView';

const mocks = vi.hoisted(() => ({ send: vi.fn(), enabled: true, handler: null as null | ((event: unknown) => void) }));

vi.mock('@octane/renderer', () => ({
    GetWornCollectiblesComposer: class {
        constructor(public readonly roomUnitId: number) {}
    },
    WornCollectiblesEvent: class {}
}));

vi.mock('../../../../../api', () => ({
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'infostand.collectibles.enabled' ? mocks.enabled : fallback),
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.send
}));

vi.mock('../../../../../hooks', () => ({
    getCollectibleProductName: (product: { productCode: string }) => `name:${product.productCode}`,
    useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => {
        mocks.handler = handler;
    },
    wornCollectibleSerial: (serial: number, size: number) => (size > 0 ? `#${serial}/${size}` : `#${serial}`)
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.enabled = true;
    mocks.handler = null;
});

const answer = (roomUnitId: number, items: unknown[]) => ({ getParser: () => ({ roomUnitId, items }) });

describe('InfoStandWornCollectiblesView', () => {
    const worn = [
        { avatar: true, productTypeId: 11, itemTypeId: '1', productCode: 'look', serial: 2, seriesSize: 50 },
        { avatar: false, productTypeId: 11, itemTypeId: '2', productCode: 'hat', serial: 9, seriesSize: 0 },
        { avatar: false, productTypeId: 11, itemTypeId: '3', productCode: 'cape', serial: 4, seriesSize: 10 }
    ];

    it('asks for the shown user and shows an NFT and an LTD trigger for what they wear', () => {
        render(<InfoStandWornCollectiblesView roomIndex={12} />);

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(mocks.send.mock.calls[0][0]).toMatchObject({ roomUnitId: 12 });

        act(() => mocks.handler?.(answer(3, [worn[1]])));
        expect(screen.queryByRole('button')).toBeNull();

        act(() => mocks.handler?.(answer(12, worn)));

        expect(screen.getByRole('button', { name: 'Collectible avatar' }).textContent).toBe('NFT');
        expect(screen.getByRole('button', { name: 'Numbered items' }).textContent).toBe('LTD 2');
        expect(screen.queryByTestId('worn-collectible-card')).toBeNull();
    });

    it('opens a card on hover with the items and their serials, and closes it when the pointer leaves', () => {
        vi.useFakeTimers();
        render(<InfoStandWornCollectiblesView roomIndex={12} />);
        act(() => mocks.handler?.(answer(12, worn)));

        fireEvent.mouseEnter(screen.getByRole('button', { name: 'Numbered items' }));

        const card = screen.getByTestId('worn-collectible-card');

        expect(card.textContent).toContain('name:hat');
        expect(card.textContent).toContain('#9');
        expect(card.textContent).toContain('#4/10');
        expect(card.textContent).not.toContain('name:look');

        fireEvent.mouseLeave(screen.getByRole('button', { name: 'Numbered items' }));
        act(() => vi.advanceTimersByTime(200));

        expect(screen.queryByTestId('worn-collectible-card')).toBeNull();
        vi.useRealTimers();
    });

    it('keeps a clicked card open until Esc or a click elsewhere', () => {
        render(<InfoStandWornCollectiblesView roomIndex={12} />);
        act(() => mocks.handler?.(answer(12, worn)));

        const nft = screen.getByRole('button', { name: 'Collectible avatar' });

        fireEvent.click(nft);
        fireEvent.mouseLeave(nft);
        expect(screen.getByTestId('worn-collectible-card').textContent).toContain('#2/50');
        expect(nft.getAttribute('aria-pressed')).toBe('true');

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByTestId('worn-collectible-card')).toBeNull();

        fireEvent.click(nft);
        fireEvent.pointerDown(document.body);
        expect(screen.queryByTestId('worn-collectible-card')).toBeNull();
    });

    it('asks nothing and shows nothing while switched off', () => {
        mocks.enabled = false;

        render(<InfoStandWornCollectiblesView roomIndex={12} />);
        act(() => mocks.handler?.(answer(12, [{ avatar: false, productTypeId: 11, itemTypeId: '2', productCode: 'hat', serial: 9, seriesSize: 0 }])));

        expect(mocks.send).not.toHaveBeenCalled();
        expect(screen.queryByText('name:hat')).toBeNull();
    });
});
