/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { clampCatalogPurchaseQuantity, getCatalogMaxPurchaseSize } from './CatalogSpinnerWidgetView';

describe('catalog purchase quantity', () => {
    it('clamps typed quantities to the supported 1 through 100 range', () => {
        expect(clampCatalogPurchaseQuantity(Number.NaN)).toBe(1);
        expect(clampCatalogPurchaseQuantity(0)).toBe(1);
        expect(clampCatalogPurchaseQuantity(37)).toBe(37);
        expect(clampCatalogPurchaseQuantity(37.8)).toBe(37);
        expect(clampCatalogPurchaseQuantity(101)).toBe(100);
    });

    it('never offers more than the server buys at once', () => {
        expect(getCatalogMaxPurchaseSize(250)).toBe(100);
        expect(getCatalogMaxPurchaseSize(40)).toBe(40);
        expect(getCatalogMaxPurchaseSize(null)).toBe(100);
        expect(getCatalogMaxPurchaseSize(0)).toBe(1);
    });
});
