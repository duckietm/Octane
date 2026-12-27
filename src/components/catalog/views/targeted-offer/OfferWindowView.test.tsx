/* @vitest-environment jsdom */
import type { TargetedOfferData } from '@octane/renderer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ credits: 0, points: 0, opened: [] as string[] }));
const texts = vi.hoisted(
    () =>
        ({
            'targeted.offer.test.title': 'Test 1',
            'targeted.offer.test.desc': 'Nog %itemsleft% te koop',
            'targeted.offer.minimized.timeleft': 'Resterende tijd: %timeleft%',
            'targeted.offer.button.credits': 'Haal credits',
            'catalog.alert.notenough.activitypoints.description': 'Te weinig %currencyname%',
            'name.diamonds': 'diamanten'
        }) as Record<string, string>
);

const localize = vi.hoisted(() => (key: string, names: string[] = [], values: string[] = []) => {
    let text = texts[key] ?? key;

    names?.forEach((name, index) => {
        text = text.replace(`%${name}%`, values[index]);
    });

    return text;
});
const configuration = vi.hoisted(() => (key: string, fallback: unknown) => {
    const values: Record<string, unknown> = {
        'image.library.url': 'https://img/',
        'web.shop.relativeUrl': '/shop',
        'activitypoint.name.5': 'name.diamonds'
    };

    return values[key] ?? fallback;
});

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    GetConfigurationValue: configuration,
    LocalizeText: localize,
    localizeWithFallback: (key: string, _fallback: string, names?: string[], values?: string[]) => localize(key, names, values),
    OpenUrl: (url: string) => state.opened.push(url)
}));
vi.mock('../../../../api/octane', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), GetConfigurationValue: configuration }));
vi.mock('../../../../api/utils', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), LocalizeText: localize }));
vi.mock('../../../../hooks', () => ({ usePurse: () => ({ getCurrencyAmount: (type: number) => (type === -1 ? state.credits : state.points) }) }));

import { OfferBubbleView } from './OfferBubbleView';
import { OfferWindowView } from './OfferWindowView';

const offer = {
    activityPointType: 5,
    description: 'targeted.offer.test.desc',
    iconImageUrl: '',
    imageUrl: '',
    priceInActivityPoints: 10,
    priceInCredits: 20,
    purchaseLimit: 3,
    title: 'targeted.offer.test.title'
} as unknown as TargetedOfferData;

const show = () => render(<OfferWindowView offer={offer} quantity={1} secondsLeft={null} onBuy={() => {}} onMinimize={() => {}} onQuantityChange={() => {}} />);

beforeEach(() => {
    state.credits = 100;
    state.points = 100;
    state.opened = [];
});
afterEach(cleanup);

describe('targeted offer window', () => {
    it('reads its texts by key, names what is left and falls back to the default picture', () => {
        const { container } = show();

        expect(screen.getByText('Nog 3 te koop')).toBeInTheDocument();
        expect(screen.getAllByText('Test 1').length).toBeGreaterThan(0);
        expect(container.ownerDocument.body.innerHTML).toContain('https://img/targetedoffers/offer_default.png');
        expect(screen.queryByText('Haal credits')).toBeNull();
    });

    it('offers the credits page to a purse that is short, and names the currency', () => {
        state.points = 0;
        show();

        expect(screen.getByText('Te weinig diamanten')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Haal credits'));
        expect(state.opened).toEqual(['/shop']);
    });

    it('labels the time left in the bubble', () => {
        render(<OfferBubbleView offer={offer} secondsLeft={60} onOpen={() => {}} />);

        expect(screen.getByText('Test 1')).toBeInTheDocument();
        expect(screen.getByText(/^Resterende tijd: /)).toBeInTheDocument();
    });
});
