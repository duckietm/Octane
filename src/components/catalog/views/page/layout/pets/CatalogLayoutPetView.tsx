import {
    ApproveNameMessageComposer,
    ApproveNameMessageEvent,
    ColorConverter,
    GetRoomContentLoader,
    GetRoomEngine,
    PurchaseFromCatalogComposer,
    RoomContentLoadedEvent,
    type SellablePetPaletteData
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaCheck, FaLock, FaTimes } from 'react-icons/fa';
import {
    DispatchUiEvent,
    GetPetAvailableColors,
    GetPetIndexFromLocalization,
    LocalizeText,
    localizeWithFallback,
    SendMessageComposer
} from '../../../../../../api';
import { LayoutPetImageView } from '../../../../../../common';
import { BaseButton } from '../../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../../../common/Select';
import { ToggleButton } from '../../../../../../common/ToggleButton';
import { Hint } from '../../../../../../common/Tooltip';
import { CatalogPurchaseFailureEvent } from '../../../../../../events';
import {
    useCatalogData,
    useCatalogSkipPurchaseConfirmation,
    useCatalogUiState,
    useMessageEvent,
    useNotificationActions,
    useOctaneEvent,
    useSellablePetPalette,
    useUserDataSnapshot
} from '../../../../../../hooks';
import { CatalogConfirmedPurchaseView } from '../../../CatalogConfirmedPurchaseView';
import { CatalogScrollAreaView } from '../../common/CatalogScrollAreaView';
import { CatalogAddOnBadgeWidgetView } from '../../widgets/CatalogAddOnBadgeWidgetView';
import { CatalogTotalPriceWidget } from '../../widgets/CatalogTotalPriceWidget';
import type { CatalogLayoutProps } from '../CatalogLayout.types';
import {
    buildNewPetPaletteChoices,
    buildPalettelessPetChoices,
    buildPetPurchaseExtraData,
    derivePetPalettes,
    filterPetPalettes,
    getPetNameMaxLength,
    isLegacyPetType,
    type PetPaletteLike,
    petProductCode
} from './petCatalog.helpers';

interface PendingPetPurchase {
    extraData: string;
    offerId: number;
    pageId: number;
}

export const CatalogLayoutPetView: FC<CatalogLayoutProps> = ({ page = null }) => {
    const [petIndex, setPetIndex] = useState(-1);
    const [selectedPaletteIndex, setSelectedPaletteIndex] = useState(-1);
    const [selectedColorIndex, setSelectedColorIndex] = useState(-1);
    const [petName, setPetName] = useState('');
    const [approvalPending, setApprovalPending] = useState(false);
    const [purchaseToConfirm, setPurchaseToConfirm] = useState<PendingPetPurchase | null>(null);
    const [approvalResult, setApprovalResult] = useState(-1);
    const [approvalDetail, setApprovalDetail] = useState('');
    const pendingPurchaseRef = useRef<PendingPetPurchase | null>(null);
    const activePageIdRef = useRef(page?.pageId ?? -1);
    activePageIdRef.current = page?.pageId ?? -1;
    const { currentOffer = null } = useCatalogData();
    const { setCurrentOffer = null } = useCatalogUiState();
    const [catalogSkipPurchaseConfirmation] = useCatalogSkipPurchaseConfirmation();
    // Asked by pet type, not by the product data's entry: see petProductCode.
    const breed = currentOffer ? petProductCode(petIndex) : '';
    const { data: petPalette = null } = useSellablePetPalette(breed);
    const legacyPet = isLegacyPetType(petIndex);
    const clubLevel = useUserDataSnapshot().clubLevel;
    const isHc = clubLevel > 0;
    // A club_only breed is shown to everyone but only selectable/buyable by HC members.
    const isBreedLocked = (palette: { clubOnly?: boolean } | null | undefined) => !!palette?.clubOnly && !isHc;
    const hcOnlyLabel = localizeWithFallback('catalog.pets.breed.hc_only', 'Habbo Club only');
    const { simpleAlert = null } = useNotificationActions();
    const [petAssetRefreshKey, setPetAssetRefreshKey] = useState(0);
    const petTypeName = petIndex >= 0 ? (GetRoomContentLoader().getPetNameForType(petIndex) ?? null) : null;

    const sellablePalettes = useMemo(() => filterPetPalettes(petIndex, petPalette?.palettes ?? []), [petIndex, petPalette]);

    const legacyBreeds = useMemo(() => {
        if (!legacyPet) return [];

        // re-run once the pet asset finishes downloading and its palettes are known
        void petAssetRefreshKey;

        const existing = sellablePalettes.filter((palette) => !!GetRoomEngine().getPetColorResult(petIndex, palette.paletteId));

        if (existing.length) return existing;
        if (sellablePalettes.length) return sellablePalettes;

        // The server listed no breeds: offer the ones the pet's asset holds, as the newer pets do.
        return derivePetPalettes(petIndex, (type, paletteId) => !!GetRoomEngine().getPetColorResult(type, paletteId)) as typeof sellablePalettes;
    }, [legacyPet, petAssetRefreshKey, petIndex, sellablePalettes]);

    useEffect(() => {
        if (!petTypeName) return;

        GetRoomContentLoader().downloadAsset(petTypeName);
    }, [petTypeName]);

    useOctaneEvent<RoomContentLoadedEvent>(
        RoomContentLoadedEvent.RCLE_SUCCESS,
        (event) => {
            if (event.contentType !== petTypeName) return;

            setPetAssetRefreshKey((key) => key + 1);
        },
        !!petTypeName
    );

    const newPetChoices = useMemo(() => {
        if (legacyPet) return [];

        void petAssetRefreshKey;

        let palettes: PetPaletteLike[] = sellablePalettes as unknown as PetPaletteLike[];

        if (!palettes.length) {
            palettes = derivePetPalettes(petIndex, (type, paletteId) => !!GetRoomEngine().getPetColorResult(type, paletteId));
        }

        const choices = buildNewPetPaletteChoices(petIndex, palettes, (type, paletteId) => GetRoomEngine().getPetColorResult(type, paletteId));

        if (choices.length || !petTypeName) return choices;

        // Loaded, but the asset has no palettes (bunnies, pigeons): the pet has one look and is offered as it is.
        const paletteNames = GetRoomContentLoader().getCollection?.(petTypeName)?.getPaletteNames?.();

        return paletteNames && !paletteNames.length ? buildPalettelessPetChoices(petIndex, sellablePalettes as unknown as PetPaletteLike[]) : choices;
    }, [legacyPet, petAssetRefreshKey, petIndex, petTypeName, sellablePalettes]);

    const selectablePalettes = useMemo(
        () => (legacyPet ? legacyBreeds : newPetChoices.map((choice) => choice.palette)),
        [legacyPet, legacyBreeds, newPetChoices]
    );

    const legacyColors = useMemo(
        () => (legacyPet ? GetPetAvailableColors(petIndex, sellablePalettes as SellablePetPaletteData[]) : []),
        [legacyPet, petIndex, sellablePalettes]
    );

    const selectedPalette = selectedPaletteIndex >= 0 ? selectablePalettes[selectedPaletteIndex] : null;
    const selectedColor = legacyPet ? (legacyColors[selectedColorIndex]?.[0] ?? 0xffffff) : (newPetChoices[selectedPaletteIndex]?.colors[0] ?? 0xffffff);

    const canChoosePet = !!selectedPalette && !(legacyPet && selectedColorIndex < 0) && !((selectedPalette as { clubOnly?: boolean }).clubOnly && !isHc);

    const purchaseExtraData = useMemo(() => {
        if (!petName || !canChoosePet) return '';

        return buildPetPurchaseExtraData(petName, petIndex, selectedPalette, selectedColor);
    }, [canChoosePet, petIndex, petName, selectedColor, selectedPalette]);

    const validationErrorMessage = useMemo(() => {
        const errorKeys: Record<number, string> = {
            1: 'catalog.alert.petname.long',
            2: 'catalog.alert.petname.short',
            3: 'catalog.alert.petname.chars',
            4: 'catalog.alert.petname.bobba'
        };
        const key = errorKeys[approvalResult];

        if (!key) return '';

        /** NewPetsCatalogWidget.constructErrorMessage: the text that names the limit or the characters, when the server gave them. */
        return approvalDetail ? localizeWithFallback(`${key}.additionalInfo`, LocalizeText(key), ['additional_info'], [approvalDetail]) : LocalizeText(key);
    }, [approvalDetail, approvalResult]);

    const requestPurchase = useCallback(() => {
        if (approvalPending || purchaseToConfirm || !page || !currentOffer) return;

        if (canChoosePet && !petName.trim()) {
            simpleAlert?.(
                localizeWithFallback('catalog.alert.petname.empty', 'Give your pet a name first.'),
                null,
                null,
                null,
                LocalizeText('catalog.alert.purchaseerror.title')
            );

            return;
        }

        if (!purchaseExtraData) return;

        pendingPurchaseRef.current = {
            extraData: purchaseExtraData,
            offerId: currentOffer.offerId,
            pageId: page.pageId
        };
        setApprovalPending(true);
        setApprovalResult(-1);
        SendMessageComposer(new ApproveNameMessageComposer(petName, 1));
    }, [approvalPending, canChoosePet, currentOffer, page, petName, purchaseExtraData, purchaseToConfirm, simpleAlert]);

    useMessageEvent<ApproveNameMessageEvent>(ApproveNameMessageEvent, (event) => {
        const pendingPurchase = pendingPurchaseRef.current;

        if (!pendingPurchase) return;

        if (pendingPurchase.pageId !== activePageIdRef.current) {
            pendingPurchaseRef.current = null;
            setApprovalPending(false);
            return;
        }

        const parser = event.getParser();

        pendingPurchaseRef.current = null;
        setApprovalPending(false);
        setApprovalResult(parser.result);
        setApprovalDetail(parser.validationInfo ?? '');

        if (parser.result === 0) {
            setPurchaseToConfirm(pendingPurchase);
        } else {
            DispatchUiEvent(new CatalogPurchaseFailureEvent(-1));
        }
    });

    useEffect(() => {
        if (!page?.offers.length) return;

        const offer = page.offers[0];

        setCurrentOffer(offer);
        setPetIndex(GetPetIndexFromLocalization(offer.localizationId));
    }, [page, setCurrentOffer]);

    useEffect(() => {
        pendingPurchaseRef.current = null;
        setApprovalPending(false);
        setPurchaseToConfirm(null);
        setApprovalResult(-1);
        setPetName('');
    }, [page?.pageId]);

    useEffect(() => {
        setSelectedPaletteIndex(selectablePalettes.length ? 0 : -1);
    }, [selectablePalettes]);

    useEffect(() => {
        setSelectedColorIndex(legacyColors.length ? 0 : -1);
    }, [legacyColors]);

    if (!currentOffer) return null;

    const controlsDisabled = approvalPending || !!purchaseToConfirm;
    const colorLabel = LocalizeText('catalog.pets.choose.color');
    const breedName = !legacyPet && selectedPalette ? localizeWithFallback(`pet.breed.${petIndex}.${selectedPalette.breedId}`, '') : '';

    return (
        <NativeTextTree>
            <div className={`octane-catalog-pet-layout ${legacyPet ? 'octane-catalog-pet-layout--legacy' : 'octane-catalog-pet-layout--new'}`}>
                <div className="octane-catalog-pet-preview relative h-60 min-h-60 overflow-hidden">
                    {selectedPalette && (
                        <div className="octane-catalog-pet-preview-image">
                            <LayoutPetImageView
                                direction={legacyPet || petIndex === 15 ? 2 : 3}
                                paletteId={selectedPalette.paletteId}
                                petColor={legacyPet ? selectedColor : 0xffffff}
                                scale={petIndex === 15 ? 1 : 2}
                                typeId={petIndex}
                            />
                        </div>
                    )}
                    {breedName && <span className="octane-catalog-pet-breed-name">{breedName}</span>}
                    <CatalogAddOnBadgeWidgetView className="octane-catalog-pet-preview-badge" />
                    <div className="octane-catalog-pet-preview-price">
                        <CatalogTotalPriceWidget />
                    </div>
                </div>

                <div className="octane-catalog-pet-editor">
                    {legacyPet ? (
                        <>
                            <div className="octane-catalog-pet-field">
                                <span>{colorLabel}</span>
                                <CatalogScrollAreaView
                                    className="octane-catalog-pet-color-grid"
                                    contentClassName="octane-catalog-pet-color-grid-content"
                                    aria-label={colorLabel}
                                    role="group"
                                >
                                    {legacyColors.map((colors, index) => (
                                        <ToggleButton
                                            // biome-ignore lint/suspicious/noArrayIndexKey: the swatches are positions of the pet type's colour table, and the selection is that position
                                            key={`${colors[0]}-${index}`}
                                            aria-label={`${colorLabel} ${index + 1}`}
                                            pressed={selectedColorIndex === index}
                                            className="octane-catalog-pet-color-swatch"
                                            disabled={controlsDisabled}
                                            style={{ backgroundColor: ColorConverter.int2rgb(colors[0]) }}
                                            type="button"
                                            onClick={() => setSelectedColorIndex(index)}
                                        />
                                    ))}
                                </CatalogScrollAreaView>
                            </div>
                            {selectablePalettes.length > 1 && (
                                <label className="octane-catalog-pet-breed-selector">
                                    <span>{LocalizeText('catalog.pets.choose.breed')}</span>
                                    <Select
                                        value={selectedPaletteIndex}
                                        disabled={controlsDisabled}
                                        onChange={(event) => setSelectedPaletteIndex(Number(event.target.value))}
                                    >
                                        {selectablePalettes.map((palette, index) => {
                                            const locked = isBreedLocked(palette);

                                            return (
                                                <option key={palette.paletteId} disabled={locked} value={index}>
                                                    {LocalizeText(`pet.breed.${petIndex}.${palette.breedId}`)}
                                                    {locked ? ` (${hcOnlyLabel})` : ''}
                                                </option>
                                            );
                                        })}
                                    </Select>
                                </label>
                            )}
                        </>
                    ) : (
                        <div className="octane-catalog-pet-field">
                            <span>{colorLabel}</span>
                            <CatalogScrollAreaView
                                className="octane-catalog-pet-color-grid"
                                contentClassName="octane-catalog-pet-color-grid-content"
                                aria-label={colorLabel}
                                role="group"
                            >
                                {newPetChoices.map((choice, index) => {
                                    const colors = choice.colors.map((color) => ColorConverter.int2rgb(color));
                                    const style = {
                                        background: colors.length > 1 ? `linear-gradient(135deg, ${colors[0]} 0 50%, ${colors[1]} 50% 100%)` : colors[0]
                                    };
                                    const locked = isBreedLocked(choice.palette);

                                    return (
                                        <Hint key={choice.palette.paletteId} content={locked ? hcOnlyLabel : undefined}>
                                            <ToggleButton
                                                aria-label={locked ? `${colorLabel} ${index + 1} — ${hcOnlyLabel}` : `${colorLabel} ${index + 1}`}
                                                pressed={selectedPaletteIndex === index}
                                                className={`octane-catalog-pet-color-swatch${locked ? ' octane-catalog-pet-color-swatch--locked' : ''}`}
                                                disabled={controlsDisabled || locked}
                                                style={style}
                                                type="button"
                                                onClick={() => setSelectedPaletteIndex(index)}
                                            >
                                                {locked && <FaLock className="octane-catalog-pet-swatch-lock" />}
                                            </ToggleButton>
                                        </Hint>
                                    );
                                })}
                            </CatalogScrollAreaView>
                        </div>
                    )}

                    <div className="octane-catalog-pet-purchase mt-auto">
                        <label className="octane-catalog-pet-name-field">
                            <span>{LocalizeText('widgets.petpackage.name.title')}</span>
                            <span className="relative flex-1">
                                <input
                                    disabled={controlsDisabled}
                                    maxLength={getPetNameMaxLength()}
                                    placeholder={LocalizeText('widgets.petpackage.name.title')}
                                    type="text"
                                    value={petName}
                                    onChange={(event) => {
                                        // A new name drops the old verdict; the answer itself stays (an effect on the
                                        // pending flag cleared it the moment it arrived).
                                        setPetName(event.target.value);
                                        setApprovalResult(-1);
                                    }}
                                />
                                {approvalResult === 0 && <FaCheck className="octane-catalog-pet-name-status text-success" />}
                                {approvalResult > 0 && <FaTimes className="octane-catalog-pet-name-status text-danger" />}
                            </span>
                        </label>
                        {approvalResult > 0 && <span className="octane-catalog-pet-name-error">{validationErrorMessage}</span>}
                        {isBreedLocked(selectedPalette) && (
                            <span className="octane-catalog-pet-hc-note">
                                <FaLock /> {hcOnlyLabel}
                            </span>
                        )}
                        <div className="octane-catalog-pet-purchase-row">
                            <BaseButton
                                className="octane-catalog-standard-button octane-catalog-standard-buy-button"
                                disabled={controlsDisabled || !canChoosePet}
                                onClick={requestPurchase}
                            >
                                {LocalizeText('catalog.purchase_confirmation.buy')}
                            </BaseButton>
                        </div>
                    </div>
                </div>
                {purchaseToConfirm && (
                    <CatalogConfirmedPurchaseView
                        offer={currentOffer}
                        preview={
                            selectedPalette && (
                                <LayoutPetImageView
                                    direction={legacyPet || petIndex === 15 ? 2 : 3}
                                    paletteId={selectedPalette.paletteId}
                                    petColor={legacyPet ? selectedColor : 0xffffff}
                                    typeId={petIndex}
                                />
                            )
                        }
                        skipConfirmation={catalogSkipPurchaseConfirmation}
                        onOutcome={() => setPurchaseToConfirm(null)}
                        onSend={() =>
                            SendMessageComposer(
                                new PurchaseFromCatalogComposer(purchaseToConfirm.pageId, purchaseToConfirm.offerId, purchaseToConfirm.extraData, 1)
                            )
                        }
                    />
                )}
            </div>
        </NativeTextTree>
    );
};
