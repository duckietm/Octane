import type { MessageEvent } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ICatalogPage, SendMessageComposer } from '../../../../../../api';
import { useCatalogData, useCatalogUiState, useMessageEvent, useOctaneEvent, useSellablePetPalette, useUiEvent } from '../../../../../../hooks';
import type { CatalogConfirmedPurchaseView } from '../../../CatalogConfirmedPurchaseView';
import { CatalogLayoutPetView } from './CatalogLayoutPetView';

const composerTypes = vi.hoisted(() => {
    class ApproveNameMessageComposer {
        public constructor(
            public readonly name: string,
            public readonly type: number
        ) {}
    }

    class PurchaseFromCatalogComposer {
        public constructor(
            public readonly pageId: number,
            public readonly offerId: number,
            public readonly extraData: string,
            public readonly amount: number
        ) {}
    }

    return { ApproveNameMessageComposer, PurchaseFromCatalogComposer };
});

const petAssetState = vi.hoisted(() => ({ colorsReady: true, downloadAsset: vi.fn() }));

vi.mock('@octane/renderer', () => ({
    ApproveNameMessageComposer: composerTypes.ApproveNameMessageComposer,
    ApproveNameMessageEvent: class {},
    ColorConverter: { int2rgb: (color: number) => `#${color.toString(16).padStart(6, '0')}` },
    GetRoomContentLoader: () => ({
        downloadAsset: petAssetState.downloadAsset,
        getPetNameForType: (type: number) => `pettype_${type}`
    }),
    NotEnoughBalanceMessageEvent: class NotEnoughBalanceMessageEvent {},
    GetRoomEngine: () => ({
        getPetColorResult: (_type: number, paletteId: number) => (petAssetState.colorsReady ? { primaryColor: paletteId, secondaryColor: paletteId + 1 } : null)
    }),
    PurchaseFromCatalogComposer: composerTypes.PurchaseFromCatalogComposer,
    RoomContentLoadedEvent: class {
        public static RCLE_SUCCESS = 'RCLE_SUCCESS';
    }
}));

vi.mock('../../../../../../api', () => ({
    DispatchUiEvent: vi.fn(),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    GetPetAvailableColors: () => [[0xabcdef]],
    GetPetIndexFromLocalization: (localization: string) => Number(localization.split('_').at(-1)),
    LocalizeText: (key: string) => key,
    SanitizeHtml: (value: string) => value,
    SanitizeHotelHtml: (value: string) => value,
    SendMessageComposer: vi.fn(),
    localizeWithFallback: (key: string, fallback: string, _names?: string[], values?: string[]) => {
        if (key === 'pet.breed.8.10') return 'Spider';

        return key.startsWith('catalog.alert.petname') ? [key, ...(values ?? [])].join(' ') : fallback;
    }
}));

vi.mock('../../../../../../common', () => ({
    LayoutGridItem: ({ children, itemColor, onClick }: { children?: React.ReactNode; itemColor?: string; onClick?: () => void }) => (
        <button data-palette-color={itemColor ?? undefined} type="button" onClick={onClick}>
            {children}
        </button>
    ),
    LayoutPetImageView: ({ direction, paletteId, petColor, scale, typeId }: Record<string, unknown>) => (
        <span
            data-direction={direction}
            data-palette-id={paletteId}
            data-pet-color={petColor}
            data-scale={scale}
            data-testid="pet-image"
            data-type-id={typeId}
        />
    ),
    LayoutRoomPreviewerView: () => <div data-testid="pet-preview" />
}));

const simpleAlert = vi.hoisted(() => vi.fn());
const userDataState = vi.hoisted(() => ({ clubLevel: 0 }));

vi.mock('../../../../../../hooks', () => ({
    useCatalogData: vi.fn(),
    useCatalogUiState: vi.fn(),
    useCatalogSkipPurchaseConfirmation: () => [false, vi.fn()],
    useMessageEvent: vi.fn(),
    useNotificationActions: () => ({ simpleAlert }),
    useOctaneEvent: vi.fn(),
    useSellablePetPalette: vi.fn(),
    useUiEvent: vi.fn(),
    useUserDataSnapshot: () => ({ clubLevel: userDataState.clubLevel })
}));

vi.mock('../../../../../../events', () => ({
    CatalogPurchasedEvent: { PURCHASE_SUCCESS: 'purchase-success' },
    CatalogPurchaseFailureEvent: Object.assign(class CatalogPurchaseFailureEvent {}, { PURCHASE_FAILED: 'purchase-failed' }),
    CatalogPurchaseNotAllowedEvent: { NOT_ALLOWED: 'purchase-not-allowed' },
    CatalogPurchaseSoldOutEvent: { SOLD_OUT: 'purchase-sold-out' }
}));

type ConfirmedPurchaseProps = React.ComponentProps<typeof CatalogConfirmedPurchaseView>;

const confirmedPurchase = vi.hoisted(() => ({ props: null as ConfirmedPurchaseProps | null }));

vi.mock('../../../CatalogConfirmedPurchaseView', () => ({
    CatalogConfirmedPurchaseView: (props: ConfirmedPurchaseProps) => {
        confirmedPurchase.props = props;

        return <div data-testid="pet-confirm">{props.preview}</div>;
    }
}));
vi.mock('../../widgets/CatalogAddOnBadgeWidgetView', () => ({ CatalogAddOnBadgeWidgetView: () => null }));
vi.mock('../../widgets/CatalogTotalPriceWidget', () => ({ CatalogTotalPriceWidget: () => <div data-testid="pet-price" /> }));
vi.mock('../../widgets/CatalogViewProductWidgetView', () => ({ CatalogViewProductWidgetView: () => <div data-testid="generic-product-preview" /> }));

const page = {
    localization: { getText: () => '' },
    offers: [],
    pageId: 91
};

const offer = (petType: number) => ({
    localizationId: `pet_${petType}`,
    offerId: 51,
    product: { productData: { type: `pet_${petType}` } }
});

const palette = (type: number, paletteId: number, sellable = true) => ({ breedId: paletteId, paletteId, rare: false, sellable, type });

const roomPreviewer = {
    addPetIntoRoom: vi.fn(),
    reset: vi.fn(),
    setAutomaticStateChange: vi.fn()
};

type CatalogData = ReturnType<typeof useCatalogData>;
type CatalogUiState = ReturnType<typeof useCatalogUiState>;
type SellablePetPalette = ReturnType<typeof useSellablePetPalette>;

let approveNameHandler: ((event: { getParser: () => { result: number; validationInfo?: string } }) => void) | null = null;
let contentLoadedHandler: ((event: { contentType: string }) => void) | null = null;
const uiEventHandlers = new Map<string, () => void>();

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
    approveNameHandler = null;
    contentLoadedHandler = null;
    uiEventHandlers.clear();
    petAssetState.colorsReady = true;
    userDataState.clubLevel = 0;
    vi.mocked(useCatalogUiState).mockReturnValue({ setCurrentOffer: vi.fn(), setPurchaseOptions: vi.fn() } as unknown as CatalogUiState);
    vi.mocked(useMessageEvent).mockImplementation((event: typeof MessageEvent, handler: (event: unknown) => void) => {
        if (event?.name !== 'NotEnoughBalanceMessageEvent') approveNameHandler = handler;
    });
    vi.mocked(useOctaneEvent).mockImplementation((_type: string | string[], handler: (event: unknown) => void) => {
        contentLoadedHandler = handler;
    });
    vi.mocked(useUiEvent).mockImplementation((event: string, handler: () => void) => {
        uiEventHandlers.set(event, handler);
    });
});

describe('pet catalog layout', () => {
    it('renders a direct palette grid and the fifteen-character name field the server takes for new pets too', async () => {
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({
            data: { palettes: [palette(8, 10), palette(7, 11), palette(8, 12, false)] }
        } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        expect(await screen.findByTestId('pet-image')).toBeInTheDocument();
        expect(screen.queryByTestId('generic-product-preview')).not.toBeInTheDocument();
        expect(screen.getByRole('textbox')).toHaveAttribute('maxLength', '15');
        // jsdom normalises the hex stops to rgb() from 30.1 on; accept either spelling.
        expect(screen.getByRole('button', { name: 'catalog.pets.choose.color 1' }).style.background).toMatch(
            /^linear-gradient\(135deg, (#00000a|rgb\(0, 0, 10\)) 0 50%, (#00000b|rgb\(0, 0, 11\)) 50% 100%\)$/
        );
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-type-id', '8');
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-direction', '3');
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-scale', '2');
    });

    it('locks an HC-only breed for a non-HC member', async () => {
        userDataState.clubLevel = 0;
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [{ ...palette(8, 10), clubOnly: true }] } } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        const lockedSwatch = await screen.findByRole('button', { name: 'catalog.pets.choose.color 1 — Habbo Club only' });
        expect(lockedSwatch).toBeDisabled();
    });

    it('unlocks an HC-only breed for an HC member', async () => {
        userDataState.clubLevel = 2;
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [{ ...palette(8, 10), clubOnly: true }] } } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        const swatch = await screen.findByRole('button', { name: 'catalog.pets.choose.color 1' });
        expect(swatch).not.toBeDisabled();
    });

    it('downloads the pet asset and shows the palettes once its colors arrive for new pets', async () => {
        petAssetState.colorsReady = false;
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(8, 10)] } } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        expect(screen.queryByTestId('pet-image')).not.toBeInTheDocument();
        expect(petAssetState.downloadAsset).toHaveBeenCalledWith('pettype_8');

        petAssetState.colorsReady = true;
        act(() => contentLoadedHandler?.({ contentType: 'pettype_9' }));
        expect(screen.queryByTestId('pet-image')).not.toBeInTheDocument();

        act(() => contentLoadedHandler?.({ contentType: 'pettype_8' }));

        expect(await screen.findByTestId('pet-image')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'catalog.pets.choose.color 1' })).toBeInTheDocument();
    });

    it('renders the legacy breed menu and colors with the fifteen-character name field', async () => {
        const currentOffer = offer(7);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(7, 20), palette(7, 21)] } } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        fireEvent.click(await screen.findByRole('combobox'));
        const breedOptions = await screen.findAllByRole('option');

        expect(breedOptions).toHaveLength(2);
        expect(breedOptions[0]).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('combobox').textContent).toBe(breedOptions[0].textContent);
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-type-id', '7');
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-palette-id', '20');
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-pet-color', '11259375');
        expect(screen.getByTestId('pet-image')).toHaveAttribute('data-direction', '2');
        expect(screen.getByRole('textbox')).toHaveAttribute('maxLength', '15');
        expect(screen.getByRole('button', { name: 'catalog.pets.choose.color 1' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByTestId('pet-image').closest('.octane-catalog-pet-layout')).toHaveClass('octane-catalog-pet-layout--legacy');
        expect(
            screen.getByLabelText('catalog.pets.choose.color').compareDocumentPosition(screen.getByRole('combobox')) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        expect(screen.getByTestId('pet-image').closest('.octane-catalog-pet-preview')).toContainElement(screen.getByTestId('pet-price'));
    });

    it('asks for the breeds of a classic pet by pet type, whatever the product data says', async () => {
        // A hotel whose product data has no entry for the pet: nothing to read the code from.
        const currentOffer = { localizationId: 'pet_3', offerId: 51, product: { productData: null } };
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(3, 0), palette(3, 1)] } } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        expect(await screen.findByTestId('pet-image')).toHaveAttribute('data-type-id', '3');
        expect(vi.mocked(useSellablePetPalette)).toHaveBeenLastCalledWith('a0 pet3');
    });

    it('shows a classic pet from its own asset when the server lists no breeds', async () => {
        const currentOffer = { localizationId: 'pet_3', offerId: 51, product: { productData: null } };
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: null });

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        expect(await screen.findByTestId('pet-image')).toHaveAttribute('data-palette-id', '0');
        expect(screen.getByRole('combobox')).toBeInTheDocument();
    });

    it('falls back to the pet asset palettes when the server sends none for a classic pet', async () => {
        const currentOffer = offer(7);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: null });

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        const image = await screen.findByTestId('pet-image');

        expect(image).toHaveAttribute('data-type-id', '7');
        expect(image).toHaveAttribute('data-palette-id', '0');
        expect(screen.getByRole('button', { name: 'catalog.pets.choose.color 1' })).toBeInTheDocument();
    });

    it('sends one approval request and asks to buy only after the matching approval succeeds', async () => {
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(8, 10)] } } as unknown as SellablePetPalette);

        render(<CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Nova' } });
        fireEvent.click(screen.getByRole('button', { name: 'catalog.purchase_confirmation.buy' }));

        expect(vi.mocked(SendMessageComposer).mock.calls[0][0]).toBeInstanceOf(composerTypes.ApproveNameMessageComposer);
        expect(screen.getByRole('button', { name: 'catalog.pets.choose.color 1' })).toBeDisabled();
        expect(approveNameHandler).not.toBeNull();
        approveNameHandler?.({ getParser: () => ({ result: 0 }) });

        await waitFor(() => expect(screen.getByTestId('pet-confirm')).toBeInTheDocument());
        expect(vi.mocked(SendMessageComposer)).toHaveBeenCalledTimes(1);

        act(() => confirmedPurchase.props.onSend());
        expect(vi.mocked(SendMessageComposer)).toHaveBeenCalledTimes(2);
        expect(vi.mocked(SendMessageComposer).mock.calls[1][0]).toBeInstanceOf(composerTypes.PurchaseFromCatalogComposer);
        expect(vi.mocked(SendMessageComposer).mock.calls[1][0]).toMatchObject({ extraData: 'Nova\n10\nFFFFFF' });
        expect(screen.getByRole('textbox')).toBeDisabled();
        expect(screen.getByRole('button', { name: 'catalog.purchase_confirmation.buy' })).toBeDisabled();

        act(() => confirmedPurchase.props.onOutcome('bought'));

        await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
    });

    // An effect on the pending flag reset the answer in the same commit it arrived in: the error never showed.
    it('keeps a refused name on screen until the name is edited', async () => {
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(8, 10)] } } as unknown as SellablePetPalette);

        const { container } = render(
            <CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />
        );

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Bad' } });
        fireEvent.click(screen.getByRole('button', { name: 'catalog.purchase_confirmation.buy' }));
        act(() => approveNameHandler?.({ getParser: () => ({ result: 1 }) }));

        await waitFor(() => expect(container.querySelector('.octane-catalog-pet-name-error')).not.toBeNull());

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Better' } });

        expect(container.querySelector('.octane-catalog-pet-name-error')).toBeNull();
    });

    it('drops an approval result when the user has already changed catalog page', async () => {
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(8, 10)] } } as unknown as SellablePetPalette);

        const { rerender } = render(
            <CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />
        );

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Nova' } });
        fireEvent.click(screen.getByRole('button', { name: 'catalog.purchase_confirmation.buy' }));
        expect(vi.mocked(SendMessageComposer)).toHaveBeenCalledTimes(1);

        rerender(<CatalogLayoutPetView page={{ ...page, pageId: 92, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />);
        approveNameHandler?.({ getParser: () => ({ result: 0 }) });

        await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
        expect(vi.mocked(SendMessageComposer)).toHaveBeenCalledTimes(1);
    });

    it('asks for a name when it is empty, and says which part of a refused name is wrong', async () => {
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(8, 10)] } } as unknown as SellablePetPalette);

        const { container } = render(
            <CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />
        );

        fireEvent.click(await screen.findByRole('button', { name: 'catalog.purchase_confirmation.buy' }));
        expect(simpleAlert).toHaveBeenCalledWith('catalog.alert.petname.empty', null, null, null, 'catalog.alert.purchaseerror.title');
        expect(SendMessageComposer).not.toHaveBeenCalled();

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Test 1' } });
        fireEvent.click(screen.getByRole('button', { name: 'catalog.purchase_confirmation.buy' }));
        act(() => approveNameHandler?.({ getParser: () => ({ result: 3, validationInfo: '_' }) }));

        expect(container.querySelector('.octane-catalog-pet-name-error')).toHaveTextContent('catalog.alert.petname.chars.additionalInfo _');
    });

    it('names the breed of a newer pet when the hotel has a name for it', async () => {
        const currentOffer = offer(8);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer, roomPreviewer } as unknown as CatalogData);
        vi.mocked(useSellablePetPalette).mockReturnValue({ data: { palettes: [palette(8, 10)] } } as unknown as SellablePetPalette);

        const { container } = render(
            <CatalogLayoutPetView page={{ ...page, offers: [currentOffer] } as unknown as ICatalogPage} hideNavigation={() => undefined} />
        );

        await waitFor(() => expect(container.querySelector('.octane-catalog-pet-breed-name')).toHaveTextContent('Spider'));
    });
});
