import { act, cleanup, render, screen } from '@testing-library/react';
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
    it('asks for the shown user and lists what they wear, the avatar collectible marked', () => {
        render(<InfoStandWornCollectiblesView roomIndex={12} />);

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(mocks.send.mock.calls[0][0]).toMatchObject({ roomUnitId: 12 });

        act(() => mocks.handler?.(answer(3, [{ avatar: false, productTypeId: 11, itemTypeId: '1', productCode: 'other', serial: 1, seriesSize: 0 }])));
        expect(screen.queryByText('Collectibles')).toBeNull();

        act(() =>
            mocks.handler?.(
                answer(12, [
                    { avatar: true, productTypeId: 11, itemTypeId: '1', productCode: 'look', serial: 2, seriesSize: 50 },
                    { avatar: false, productTypeId: 11, itemTypeId: '2', productCode: 'hat', serial: 9, seriesSize: 0 }
                ])
            )
        );

        expect(screen.getAllByText('Collectibles').length).toBeGreaterThan(0);
        expect(screen.getByText('name:look')).toBeTruthy();
        expect(screen.getByText('Avatar:', { exact: false })).toBeTruthy();
        expect(screen.getByText('#2/50', { exact: false })).toBeTruthy();
        expect(screen.getByText('#9', { exact: false })).toBeTruthy();
    });

    it('asks nothing and shows nothing while switched off', () => {
        mocks.enabled = false;

        render(<InfoStandWornCollectiblesView roomIndex={12} />);
        act(() => mocks.handler?.(answer(12, [{ avatar: false, productTypeId: 11, itemTypeId: '2', productCode: 'hat', serial: 9, seriesSize: 0 }])));

        expect(mocks.send).not.toHaveBeenCalled();
        expect(screen.queryByText('name:hat')).toBeNull();
    });
});
