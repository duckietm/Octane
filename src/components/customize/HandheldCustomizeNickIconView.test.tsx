import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';

const h = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    sent: [] as { name: string; args: unknown[] }[],
    tracker: null as null | { linkReceived: (url: string) => void }
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const composer = (name: string) =>
        class {
            name = name;
            args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...(await importOriginal<Record<string, unknown>>()),
        AddLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => {
            h.tracker = tracker;
        },
        RemoveLinkEventTracker: () => undefined,
        CustomPrefixPurchaseFailedEvent: class CustomPrefixPurchaseFailedEvent {},
        UserNickIconsEvent: class UserNickIconsEvent {},
        PurchaseCatalogPrefixComposer: composer('buyCatalogPrefix'),
        PurchaseNickIconComposer: composer('buyIcon'),
        PurchasePrefixComposer: composer('buyCustomPrefix'),
        RequestNickIconsComposer: composer('request'),
        SetActiveNickIconComposer: composer('activeIcon'),
        SetActivePrefixComposer: composer('activePrefix'),
        SetDisplayOrderComposer: composer('order')
    };
});

vi.mock('../../api', async () => ({
    ...(await vi.importActual<typeof import('../../api')>('../../api')),
    SendMessageComposer: (composer: { name: string; args: unknown[] }) => h.sent.push({ name: composer.name, args: composer.args })
}));

vi.mock('../../assets/images/user_custom/nick_icons', () => ({ GetNickIconUrl: (key: string) => `icon-${key}.png` }));

vi.mock('../../common/layout/LayoutCurrencyIcon', () => ({ LayoutCurrencyIcon: () => <i /> }));

vi.mock('../../common/LazyEmojiPicker', () => ({
    LazyEmojiPicker: (props: { onEmojiSelect: (emoji: { native: string }) => void }) => (
        <button type="button" onClick={() => props.onEmojiSelect({ native: '🔥' })}>
            pick-fire
        </button>
    )
}));

vi.mock('../../hooks', async () => ({
    ...(await vi.importActual<typeof import('../../hooks')>('../../hooks')),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        h.handlers.set(type, handler);
    }
}));

import { UserNickIconsEvent } from '@octane/renderer';
import { PRESET_PREFIX_EFFECTS, PRESET_PREFIX_FONTS } from '../../api';
import { CustomizeNickIconView } from './CustomizeNickIconView';
import { HandheldCustomizeNickIconView } from './HandheldCustomizeNickIconView';

const ICON = { id: 3, iconKey: 'star', displayName: 'Star', points: 10, pointsType: 5, owned: false, active: false };
const PREFIX = {
    id: 8,
    displayName: 'King',
    text: 'King',
    color: '#D62828',
    icon: '',
    effect: '',
    font: '',
    active: false,
    isCustom: false,
    points: 5,
    pointsType: 0,
    catalogPrefixId: 8,
    owned: true,
    ownedPrefixId: 21
};

const baseProps = (): ComponentProps<typeof HandheldCustomizeNickIconView> => ({
    activeTab: 'icons',
    prefixSubTab: 'library',
    isLoading: false,
    purchaseError: '',
    displayOrder: 'icon-prefix-name',
    orderLabels: { 'icon-prefix-name': 'Icon / Prefix / Name', 'name-icon-prefix': 'Name / Icon / Prefix' },
    preview: { nickIcon: '', prefixText: '', prefixColor: '#FFFFFF', prefixIcon: '', prefixEffect: '', prefixFont: '' },
    activeIconKey: '',
    icons: [ICON],
    prefixes: [PREFIX],
    custom: {
        text: 'Pro',
        maxLength: 15,
        color: '#D62828',
        icon: '',
        effect: '',
        font: '',
        presetColors: ['#D62828', '#0077B6'],
        basicEffects: PRESET_PREFIX_EFFECTS.filter((effect) => effect.tier === 'basic'),
        premiumEffects: PRESET_PREFIX_EFFECTS.filter((effect) => effect.tier === 'premium'),
        basicFonts: PRESET_PREFIX_FONTS.filter((font) => font.tier === 'basic'),
        premiumFonts: PRESET_PREFIX_FONTS.filter((font) => font.tier === 'premium'),
        selectedEffect: PRESET_PREFIX_EFFECTS[0],
        selectedFont: PRESET_PREFIX_FONTS[0],
        fontStyle: {},
        previewStyle: {},
        totalCredits: 0,
        totalPoints: 25,
        pointsType: 5,
        fontPointsType: 5,
        fontPricePoints: 0,
        isValid: true
    },
    emojiOpen: false,
    ownershipLabel: (owned, active) => (owned ? (active ? 'Owned - Active' : 'Owned') : 'Locked'),
    actionLabel: (owned, active) => (owned ? (active ? 'Deactivate' : 'Activate') : 'Buy'),
    onTab: vi.fn(),
    onPrefixSubTab: vi.fn(),
    onIconAction: vi.fn(),
    onPrefixAction: vi.fn(),
    onCustomText: vi.fn(),
    onCustomColor: vi.fn(),
    onCustomIcon: vi.fn(),
    onCustomEffect: vi.fn(),
    onCustomFont: vi.fn(),
    onEmojiOpen: vi.fn(),
    onBuyCustom: vi.fn(),
    onDisplayOrder: vi.fn(),
    onRefresh: vi.fn(),
    onClose: vi.fn()
});

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

describe('HandheldCustomizeNickIconView', () => {
    afterEach(() => {
        cleanup();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('buys an icon, switches tabs and closes', () => {
        const props = baseProps();
        phone();
        render(<HandheldCustomizeNickIconView {...props} />);

        fireEvent.click(screen.getByRole('button', { name: 'Buy: Star' }));
        expect(props.onIconAction).toHaveBeenCalledWith(ICON);

        fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
        expect(props.onTab).toHaveBeenCalledWith('settings');

        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close'));
        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it('activates a library prefix and opens the custom form', () => {
        const props = { ...baseProps(), activeTab: 'prefix' as const };
        phone();
        render(<HandheldCustomizeNickIconView {...props} />);

        fireEvent.click(screen.getByRole('button', { name: 'Activate: King' }));
        expect(props.onPrefixAction).toHaveBeenCalledWith(PREFIX);

        fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
        expect(props.onPrefixSubTab).toHaveBeenCalledWith('custom');
    });

    it('edits and buys a custom prefix, and picks its emoji from a card', () => {
        const props = { ...baseProps(), activeTab: 'prefix' as const, prefixSubTab: 'custom' as const, emojiOpen: true };
        phone();
        render(<HandheldCustomizeNickIconView {...props} />);

        fireEvent.change(screen.getByRole('textbox', { name: 'Enter your prefix' }), { target: { value: 'Ace' } });
        expect(props.onCustomText).toHaveBeenCalledWith('Ace');

        fireEvent.click(screen.getByRole('button', { name: '#0077B6' }));
        expect(props.onCustomColor).toHaveBeenCalledWith('#0077B6');
        expect(screen.getByRole('button', { name: '#D62828' })).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(screen.getByRole('button', { name: 'Emoji' }));
        expect(props.onEmojiOpen).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByText('pick-fire'));
        expect(props.onCustomIcon).toHaveBeenCalledWith('🔥');
        expect(props.onEmojiOpen).toHaveBeenCalledWith(false);

        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
        expect(props.onRefresh).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Buy custom prefix' }));
        expect(props.onBuyCustom).toHaveBeenCalledTimes(1);
    });

    it('keeps Buy off for an invalid custom prefix', () => {
        const base = baseProps();
        render(<HandheldCustomizeNickIconView {...base} activeTab="prefix" custom={{ ...base.custom, isValid: false }} prefixSubTab="custom" />);

        expect(screen.getByRole('button', { name: 'Buy custom prefix' })).toBeDisabled();
    });

    it('changes the display order and shows a refused purchase', () => {
        const props = { ...baseProps(), activeTab: 'settings' as const, purchaseError: 'Not enough diamonds' };
        phone();
        render(<HandheldCustomizeNickIconView {...props} />);

        expect(screen.getByRole('alert')).toHaveTextContent('Not enough diamonds');
        expect(screen.getByRole('button', { name: 'Icon / Prefix / Name' })).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(screen.getByRole('button', { name: 'Name / Icon / Prefix' }));
        expect(props.onDisplayOrder).toHaveBeenCalledWith('name-icon-prefix');
    });
});

describe('CustomizeNickIconView on a phone', () => {
    afterEach(() => {
        cleanup();
        h.sent.length = 0;
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    const open = () => {
        render(<CustomizeNickIconView />);
        act(() => h.tracker?.linkReceived('customize/show'));
        act(() =>
            h.handlers.get(UserNickIconsEvent)?.({
                getParser: () => ({ nickIcons: [ICON], ownedPrefixes: [], prefixCatalog: [], displayOrder: 'icon-prefix-name' })
            })
        );
    };

    it('takes the phone sheet and sends the desktop packets', () => {
        phone();
        open();

        expect(screen.getByTestId('handheld-customize')).toBeTruthy();
        expect(document.querySelector('.customize-nick-icon-window')).toBeNull();
        expect(h.sent[0]).toEqual({ name: 'request', args: [] });

        fireEvent.click(screen.getByRole('button', { name: 'Buy: Star' }));
        expect(h.sent.at(-1)).toEqual({ name: 'buyIcon', args: ['star'] });
    });

    it('keeps the desktop window off the phone', () => {
        open();

        expect(screen.queryByTestId('handheld-customize')).toBeNull();
        expect(document.querySelector('.customize-nick-icon-window')).not.toBeNull();
    });
});
