/* @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils', async (importOriginal) => ({ ...(await importOriginal<object>()), LocalizeText: (key: string) => key }));

import { getTradeInfoText, otherOfferText, ownOfferTitle } from './TradeDisplay';
import { TradeState } from './TradeState';

describe('trade titles', () => {
    it('does not say "you" twice, nor two colons', () => {
        expect(ownOfferTitle('Jij', 'Jij biedt:')).toEqual({ user: 'Jij', text: 'biedt:' });
        expect(ownOfferTitle('You', 'are offering')).toEqual({ user: 'You', text: 'are offering:' });
        expect(otherOfferText('biedt aan')).toBe('biedt aan:');
        expect(otherOfferText('is offering:')).toBe('is offering:');
    });
});

describe('getTradeInfoText', () => {
    it('warns to check the items before confirming', () => {
        expect(getTradeInfoText(TradeState.TRADING_STATE_RUNNING)).toBe('inventory.trading.info.add');
        expect(getTradeInfoText(TradeState.TRADING_STATE_COUNTDOWN)).toBe('inventory.trading.info.confirm');
        expect(getTradeInfoText(TradeState.TRADING_STATE_CONFIRMING)).toBe('inventory.trading.info.confirm');
        expect(getTradeInfoText(TradeState.TRADING_STATE_CONFIRMED)).toBe('inventory.trading.info.waiting');
    });
});
