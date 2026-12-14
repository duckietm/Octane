/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exchangeReadMoreUrl, FurnitureExchangeCreditView } from './FurnitureExchangeCreditView';

const mocks = vi.hoisted(() => ({
    texts: new Map<string, string>(),
    widget: { objectId: 5, value: 200, currency: -1, isNft: false, onClose: vi.fn(), redeem: vi.fn() },
    openUrl: vi.fn()
}));

const fill = (text: string, names: string[] = [], values: string[] = []) =>
    names.reduce((result, name, index) => result.replace(`%${name}%`, values[index]), text);

vi.mock('../../../../api', () => ({
    LocalizeText: (key: string, names?: string[], values?: string[]) => fill(mocks.texts.get(key) ?? key, names, values),
    localizeWithFallback: (key: string, fallback: string, names?: string[], values?: string[]) => fill(mocks.texts.get(key) ?? fallback, names, values),
    OpenUrl: mocks.openUrl,
    getActivityPointName: (type: number) => (({ 0: 'Ducket', 5: 'Diamanti' }) as Record<number, string>)[type] ?? 'Punti'
}));

vi.mock('../../../../hooks', () => ({
    useFurnitureExchangeWidget: () => mocks.widget
}));

describe('FurnitureExchangeCreditView', () => {
    beforeEach(() => {
        mocks.texts = new Map([
            ['catalog.redeem.dialog.title', 'Scambio Crediti'],
            ['widgets.furniture.credit.redeem.value', 'Questo Furni di Credito vale %value% Crediti, puoi convertirlo subito cliccando su Scambia'],
            ['catelog.redeem.dialog.readmore.description', 'Scopri di più! >>'],
            ['widget.furni.info.url', 'https://help.example.test/credits'],
            ['generic.cancel', 'Annulla'],
            ['catalog.redeem.dialog.button.exchange', 'Scambia']
        ]);
        mocks.widget = { objectId: 5, value: 200, currency: -1, isNft: false, onClose: vi.fn(), redeem: vi.fn() };
        mocks.openUrl.mockClear();
    });

    afterEach(cleanup);

    it('lays out the official credit_redeem window: the value, the read-more link, cancel and exchange', () => {
        render(<FurnitureExchangeCreditView />);

        expect(screen.getByText('Questo Furni di Credito vale 200 Crediti, puoi convertirlo subito cliccando su Scambia')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Scopri di più! >>' }));
        expect(mocks.openUrl).toHaveBeenCalledWith('https://help.example.test/credits');

        fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
        expect(mocks.widget.onClose).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Scambia' }));
        expect(mocks.widget.redeem).toHaveBeenCalled();
    });

    it('falls back to the older description when the hotel lacks the official text', () => {
        mocks.texts.delete('widgets.furniture.credit.redeem.value');
        mocks.texts.set('creditfurni.description', 'Questo Furni può essere convertito in %credits% crediti.');
        render(<FurnitureExchangeCreditView />);

        expect(screen.getByText('Questo Furni può essere convertito in 200 crediti.')).toBeInTheDocument();
    });

    it('names the currency a furni pays in when it is not credits', () => {
        mocks.texts.set('widgets.furniture.credit.redeem.value.currency', 'Questo Furni vale %value% %currency%, puoi convertirlo subito cliccando su Scambia');
        mocks.widget = { ...mocks.widget, value: 1000, currency: 5 };
        render(<FurnitureExchangeCreditView />);

        expect(screen.getByText('Questo Furni vale 1000 Diamanti, puoi convertirlo subito cliccando su Scambia')).toBeInTheDocument();
    });

    it('shows no read-more link for an emerald furni', () => {
        mocks.widget = { ...mocks.widget, isNft: true, value: 50 };
        render(<FurnitureExchangeCreditView />);

        expect(screen.getByText('This item contains 50 emeralds. Do you want to redeem it for emeralds?')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Scopri di più! >>' })).toBeNull();
    });

    it('links only to a web address', () => {
        expect(exchangeReadMoreUrl('https://help.example.test')).toBe('https://help.example.test');
        expect(exchangeReadMoreUrl('widget.furni.info.url')).toBeNull();
        expect(exchangeReadMoreUrl('')).toBeNull();
    });
});
