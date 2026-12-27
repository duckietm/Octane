import { type FC, useCallback, useEffect, useId, useRef } from 'react';
import { FaCubes, FaSave, FaSpinner, FaTrash, FaUndo } from 'react-icons/fa';
import { CatalogType, GetConfigurationValue, type IPurchasableOffer, LocalizeText, localizeWithFallback, ProductTypeEnum } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useCatalogData, useCatalogUiState, usePurse } from '../../../../hooks';
import type { CatalogStudioOfferSnapshot } from '../../admin/studio/CatalogStudioTypes';
import { useCatalogStudio } from '../../admin/studio/useCatalogStudio';
import { type IEditingOfferDetails, type IOfferEditData, useCatalogAdmin } from '../../CatalogAdminContext';
import { claimCatalogAdminHydration } from './CatalogAdminFormHydration';
import { CatalogAdminModalView } from './CatalogAdminModalView';
import { CatalogAdminOfferPriceView } from './CatalogAdminOfferPriceView';
import { useCatalogAdminSmartSave } from './useCatalogAdminSmartSave';

export const isCatalogAdminNewOffer = (offer: IPurchasableOffer | null): boolean => offer?.offerId === -1;

export const getOfferIconUrl = (offer: IPurchasableOffer | null): string | null => {
    const product = offer?.product;
    if (!product) return null;

    if (product.productType === ProductTypeEnum.FLOOR || product.productType === ProductTypeEnum.WALL) {
        const className = product.furnitureData?.className;

        if (className?.length) {
            let param = '';

            if (product.productType === ProductTypeEnum.WALL && product.extraParam?.length) {
                param = `_${product.extraParam}`;
            } else if (product.productType === ProductTypeEnum.FLOOR && product.furnitureData?.hasIndexedColor && product.furnitureData.colorIndex > 0) {
                param = `_${product.furnitureData.colorIndex}`;
            }

            const configuredIconUrl = GetConfigurationValue<string>('furni.asset.icon.url', '');
            if (configuredIconUrl?.length) return configuredIconUrl.replace('%libname%', className).replace('%param%', param);
        }
    }

    if (typeof product.getIconUrl !== 'function') return null;

    return product.getIconUrl(offer) ?? null;
};

export const createCatalogAdminOfferFormState = (details: IEditingOfferDetails): IOfferEditData => ({
    offerId: details.offerId,
    pageId: details.pageId,
    itemIds: details.itemIds,
    catalogName: details.catalogName,
    costCredits: details.costCredits,
    costPoints: details.costPoints,
    pointsType: details.pointsType,
    amount: details.amount,
    clubOnly: details.clubOnly ? '1' : '0',
    extradata: details.extradata,
    haveOffer: details.haveOffer ? '1' : '0',
    offerId_group: details.offerIdGroup,
    songId: details.songId,
    limitedStack: details.limitedStack,
    orderNumber: details.orderNumber
});

export const createCatalogAdminNewOfferFormState = (pageId: number, orderNumber = 0): IOfferEditData => ({
    pageId,
    itemIds: '',
    catalogName: '',
    costCredits: 0,
    costPoints: 0,
    pointsType: 0,
    amount: 1,
    clubOnly: '0',
    extradata: '',
    haveOffer: '1',
    offerId_group: -1,
    songId: 0,
    limitedStack: 0,
    orderNumber
});

export const validateCatalogAdminOfferForm = (data: IOfferEditData, builderCatalog: boolean, limitedSells: number): string | null => {
    if (data.pageId <= 0) return localizeWithFallback('octane.catalog.select_a_valid_catalog_page', 'Select a valid catalog page.');
    if (!data.catalogName.trim()) return localizeWithFallback('octane.catalog.offer_name_is_required', 'Offer name is required.');

    const cleanItemIds = data.itemIds.replace(/\s+/g, '');
    if (!builderCatalog && !cleanItemIds) return localizeWithFallback('octane.catalog.item_ids_are_required', 'Item IDs are required.');
    if (cleanItemIds) {
        const entries = cleanItemIds.split(/[;,]/);
        // "@123" names a catalogue offer: the bundle sells what that offer sells and follows it.
        if (entries.some((entry) => !/^@?\d+(?::[1-9]\d*)?$/.test(entry) || Number(entry.replace('@', '').split(':')[0]) <= 0)) {
            return localizeWithFallback(
                'octane.catalog.item_ids_must_use_the_format',
                'Item IDs must use the format 123 or 123:2, separated by semicolons. Use @123 to add what catalogue offer 123 sells.'
            );
        }
    }

    if (data.costCredits < 0 || data.costPoints < 0 || data.pointsType < 0)
        return localizeWithFallback('octane.catalog.prices_and_currency_type_cannot_be', 'Prices and currency type cannot be negative.');
    if (data.amount < 1 || data.amount > 10000)
        return localizeWithFallback('octane.catalog.quantity_must_be_between_1_and', 'Quantity must be between 1 and 10,000.');
    if (data.songId < 0) return localizeWithFallback('octane.catalog.song_id_cannot_be_negative', 'Song ID cannot be negative.');
    if (data.limitedStack < limitedSells)
        return localizeWithFallback('octane.catalog.limited_stack_cannot_be_lower_than', 'Limited stack cannot be lower than the number already sold.');
    return null;
};

export const resolveCatalogAdminOfferInteraction = (sessionReady: boolean, detailsReady: boolean, loading: boolean, error: string | null) => {
    if (error) return { canSave: false, message: error };
    if (!sessionReady)
        return { canSave: false, message: localizeWithFallback('octane.catalog.connecting_to_catalog_studio', 'Connecting to Catalog Studio...') };
    if (!detailsReady) return { canSave: false, message: localizeWithFallback('octane.catalog.loading_offer_details', 'Loading offer details...') };
    if (loading) return { canSave: false, message: localizeWithFallback('octane.catalog.saving_offer', 'Saving offer...') };
    return { canSave: true, message: null };
};

export const CatalogAdminOfferEditView: FC = () => {
    const uid = useId();
    const { currentPage = null } = useCatalogData();
    const { currentType } = useCatalogUiState();
    const { purse } = usePurse('purse');
    const catalogAdmin = useCatalogAdmin();
    const studio = useCatalogStudio();
    const editingOffer = catalogAdmin?.editingOffer ?? null;
    const editingOfferDetails = catalogAdmin?.editingOfferDetails ?? null;
    const setEditingOffer = catalogAdmin?.setEditingOffer;
    const saveOffer = catalogAdmin?.saveOffer;
    const deleteOffer = catalogAdmin?.deleteOffer;
    const createOffer = catalogAdmin?.createOffer;
    const loading = catalogAdmin?.loading ?? false;
    const lastError = catalogAdmin?.lastError ?? null;
    const lastMutationResult = catalogAdmin?.lastMutationResult ?? null;
    const studioSessionReady = catalogAdmin?.studioSessionReady ?? false;

    const initializationClaimRef = useRef({ current: null as string | null });
    const detailsClaimRef = useRef({ current: null as string | null });
    const catalogNameInputRef = useRef<HTMLInputElement>(null);
    const itemIdsInputRef = useRef<HTMLInputElement>(null);
    const limitedStackInputRef = useRef<HTMLInputElement>(null);
    const formTargetKey = editingOffer
        ? `offer:${currentType}:${editingOffer.offerId}:${editingOffer.offerId === -1 ? currentPage?.pageId || 0 : editingOffer.offerId}`
        : null;
    const closeForm = useCallback(() => setEditingOffer?.(null), [setEditingOffer]);
    const smartSave = useCatalogAdminSmartSave<IOfferEditData>({
        initial: createCatalogAdminNewOfferFormState(0),
        acknowledgement: lastMutationResult,
        submit: (draft) => (draft.offerId == null ? (createOffer?.(draft) ?? null) : (saveOffer?.(draft) ?? null)),
        canSubmit: (draft) => {
            const builderCatalog = currentType === CatalogType.BUILDER;
            const sold = draft.offerId == null ? 0 : editingOfferDetails?.limitedSells || 0;
            return studioSessionReady && !validateCatalogAdminOfferForm(draft, builderCatalog, sold);
        },
        toCommitted: (acknowledgement) => {
            if (!acknowledgement.entity) return null;
            const offer = acknowledgement.entity as CatalogStudioOfferSnapshot;
            return {
                offerId: offer.offerId,
                pageId: offer.pageId,
                itemIds: offer.itemIds,
                catalogName: offer.catalogName,
                costCredits: offer.costCredits,
                costPoints: offer.costPoints,
                pointsType: offer.pointsType,
                amount: offer.amount,
                clubOnly: offer.clubOnly ? '1' : '0',
                extradata: offer.extradata,
                haveOffer: offer.haveOffer ? '1' : '0',
                offerId_group: offer.offerIdClient,
                songId: offer.songId,
                limitedStack: offer.limitedStack,
                orderNumber: offer.orderNumber
            };
        },
        onClose: closeForm
    });
    const {
        itemIds,
        catalogName,
        costCredits,
        costPoints,
        pointsType,
        amount,
        clubOnly,
        extradata,
        haveOffer,
        offerId_group: offerId,
        songId = 0,
        limitedStack,
        orderNumber
    } = smartSave.draft;
    const patchForm = smartSave.patch;
    const setItemIds = (value: string) => patchForm({ itemIds: value });
    const setCatalogName = (value: string) => patchForm({ catalogName: value });
    const setCostCredits = (value: number) => patchForm({ costCredits: value });
    const setCostPoints = (value: number) => patchForm({ costPoints: value });
    const setPointsType = (value: number) => patchForm({ pointsType: value });
    const setAmount = (value: number) => patchForm({ amount: value });
    const setClubOnly = (value: string) => patchForm({ clubOnly: value });
    const setExtradata = (value: string) => patchForm({ extradata: value });
    const setHaveOffer = (value: string) => patchForm({ haveOffer: value });
    const setOfferIdGroup = (value: number) => patchForm({ offerId_group: value });
    const setSongId = (value: number) => patchForm({ songId: value });
    const setLimitedStack = (value: number) => patchForm({ limitedStack: value });
    const setOrderNumber = (value: number) => patchForm({ orderNumber: value });
    const effectiveOfferId = smartSave.draft.offerId ?? editingOffer?.offerId ?? -1;
    const isNewOffer = isCatalogAdminNewOffer(editingOffer) && smartSave.baseline.offerId == null;

    useEffect(() => {
        if (!editingOffer) {
            claimCatalogAdminHydration(initializationClaimRef.current, null);
            claimCatalogAdminHydration(detailsClaimRef.current, null);
            return;
        }

        if (editingOffer.offerId === -1 && !studio.session) return;
        if (!claimCatalogAdminHydration(initializationClaimRef.current, formTargetKey)) return;

        claimCatalogAdminHydration(detailsClaimRef.current, null);

        if (editingOffer.offerId === -1) {
            const pageId = currentPage?.pageId || 0;
            const catalogType = currentType === CatalogType.BUILDER ? 'BUILDER' : 'NORMAL';
            const siblingOrders = (studio.session?.offers ?? [])
                .filter((offer) => offer.catalogType === catalogType && offer.pageId === pageId)
                .map((offer) => offer.orderNumber);
            const form = createCatalogAdminNewOfferFormState(pageId, siblingOrders.length ? Math.max(...siblingOrders) + 1 : 0);
            smartSave.hydrate(form);
        } else {
            smartSave.hydrate({
                offerId: editingOffer.offerId,
                pageId: currentPage?.pageId || 0,
                itemIds: editingOffer.itemIds || '',
                catalogName: editingOffer.localizationName || '',
                costCredits: editingOffer.priceInCredits,
                costPoints: editingOffer.priceInActivityPoints,
                pointsType: editingOffer.activityPointType,
                amount: editingOffer.product?.productCount || 1,
                clubOnly: editingOffer.clubLevel > 0 ? '1' : '0',
                extradata: editingOffer.product?.extraParam || '',
                haveOffer: editingOffer.haveOffer ? '1' : '0',
                offerId_group: 0,
                songId: 0,
                limitedStack: 0,
                orderNumber: 0
            });
        }
    }, [editingOffer, currentPage?.pageId, currentType, formTargetKey, smartSave.hydrate, studio.session]);

    useEffect(() => {
        if (!editingOfferDetails) return;
        if (!editingOffer || editingOfferDetails.offerId !== editingOffer.offerId) return;
        if (!claimCatalogAdminHydration(detailsClaimRef.current, `${formTargetKey}:details`)) return;

        const form = createCatalogAdminOfferFormState(editingOfferDetails);
        smartSave.hydrate(form);
    }, [editingOffer, editingOfferDetails, formTargetKey, smartSave.hydrate]);

    useEffect(() => {
        if (smartSave.fieldErrors.catalogName) catalogNameInputRef.current?.focus();
        else if (smartSave.fieldErrors.itemIds) itemIdsInputRef.current?.focus();
        else if (smartSave.fieldErrors.limitedStack) limitedStackInputRef.current?.focus();
    }, [smartSave.fieldErrors]);

    if (!editingOffer) return null;

    const detailsReady = isNewOffer || editingOfferDetails?.offerId === effectiveOfferId;
    const smartSaveError = lastMutationResult?.success === false ? null : lastError;
    const interaction = resolveCatalogAdminOfferInteraction(studioSessionReady, detailsReady, loading && smartSave.status !== 'saving', smartSaveError);
    const limitedSells = isNewOffer ? 0 : editingOfferDetails?.limitedSells || 0;
    const formData = smartSave.draft;
    const validationError = detailsReady ? validateCatalogAdminOfferForm(formData, currentType === CatalogType.BUILDER, limitedSells) : null;
    const currencyTypes = Array.from(new Set([0, 5, 101, pointsType, ...Array.from(purse?.activityPoints?.keys?.() || [])]))
        .filter((type) => type >= 0)
        .sort((left, right) => left - right);

    const saveStatusText =
        smartSave.status === 'saving'
            ? 'Saving...'
            : smartSave.status === 'dirty'
              ? localizeWithFallback('octane.catalog.unsaved_changes', 'Unsaved changes')
              : smartSave.status === 'conflict'
                ? smartSave.message || 'The catalog changed. Review and save again.'
                : smartSave.status === 'error'
                  ? smartSave.message || 'Save failed'
                  : smartSave.lastSavedAt
                    ? localizeWithFallback(
                          'octane.catalog.saved_at',
                          'Saved · %time%',
                          ['time'],
                          [new Date(smartSave.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })]
                      )
                    : 'Saved';
    const canSubmit = interaction.canSave && !validationError && (smartSave.isDirty || !!smartSave.inFlight);

    const handleSave = (closeAfter = false) => {
        if (!saveOffer || !createOffer || !interaction.canSave) return;
        if (validationError) return;
        smartSave.save(closeAfter);
    };

    const handleDelete = () => {
        if (isNewOffer || !deleteOffer || !confirm(LocalizeText('catalog.admin.delete.offer.confirm'))) return;

        deleteOffer(effectiveOfferId);
    };

    const inputClass = 'octane-catalog-admin-input';
    const previewIconUrl = isNewOffer ? null : getOfferIconUrl(editingOffer);
    const previewName =
        catalogName || editingOffer.localizationName || (isNewOffer ? localizeWithFallback('catalog.admin.offer.new', 'New offer') : `#${effectiveOfferId}`);
    const previewFallbackIcon = !isNewOffer && typeof editingOffer.product?.getIconUrl === 'function' ? editingOffer.product.getIconUrl(editingOffer) : null;

    return (
        <NativeTextTree>
            <CatalogAdminModalView
                title={isNewOffer ? LocalizeText('catalog.admin.offer.new') : localizeWithFallback('catalog.admin.edit.offer', 'Edit offer')}
                widthClassName="w-125"
                onClose={smartSave.requestClose}
            >
                <div className="octane-catalog-admin-form">
                    <div className="octane-catalog-admin-form-sheet">
                        <div className="octane-catalog-admin-form-scroll">
                            <div className="octane-catalog-admin-form-hero">
                                <span className="octane-catalog-admin-offer-preview-icon">
                                    {previewIconUrl ? (
                                        <img
                                            alt=""
                                            draggable={false}
                                            src={previewIconUrl}
                                            onError={(event) => {
                                                if (previewFallbackIcon && event.currentTarget.src !== previewFallbackIcon)
                                                    event.currentTarget.src = previewFallbackIcon;
                                                else event.currentTarget.style.visibility = 'hidden';
                                            }}
                                        />
                                    ) : (
                                        <FaCubes className="octane-catalog-admin-offer-preview-icon-empty" />
                                    )}
                                </span>
                                <div className="octane-catalog-admin-offer-preview-info">
                                    <span className="octane-catalog-admin-offer-preview-name" title={previewName}>
                                        {previewName}
                                    </span>
                                    <span className="octane-catalog-admin-offer-preview-sub">
                                        {isNewOffer
                                            ? localizeWithFallback('catalog.admin.offer.new', 'New offer')
                                            : `${localizeWithFallback('catalog.admin.offer.id', 'Offer ID')} #${effectiveOfferId}`}
                                        {amount > 1 ? ` · x${amount}` : ''}
                                    </span>
                                    <span className="octane-catalog-admin-offer-preview-price">
                                        <CatalogAdminOfferPriceView credits={costCredits} points={costPoints} pointsType={pointsType} />
                                        {costCredits <= 0 && costPoints <= 0 && <span className="is-free">{localizeWithFallback('generic.free', 'Free')}</span>}
                                    </span>
                                </div>
                            </div>

                            <section className="octane-catalog-admin-form-section">
                                <div className="octane-catalog-admin-section-title">
                                    {localizeWithFallback('catalog.admin.offer.section.details', 'Details')}
                                </div>
                                <div className="octane-catalog-admin-form-field">
                                    <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-catalogName`}>
                                        {LocalizeText('catalog.admin.offer.name')}
                                    </label>
                                    <input
                                        id={`${uid}-catalogName`}
                                        ref={catalogNameInputRef}
                                        aria-invalid={!!smartSave.fieldErrors.catalogName}
                                        className={inputClass}
                                        placeholder={localizeWithFallback('catalog.admin.offer.name.placeholder', 'e.g. rare_dragon_lamp')}
                                        type="text"
                                        value={catalogName}
                                        onChange={(e) => setCatalogName(e.target.value)}
                                    />
                                    {smartSave.fieldErrors.catalogName && (
                                        <span className="octane-catalog-admin-field-error">{smartSave.fieldErrors.catalogName}</span>
                                    )}
                                </div>
                                <div className="octane-catalog-admin-form-grid is-3col">
                                    <div className="octane-catalog-admin-form-field is-span-3">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-itemIds`}>
                                            {localizeWithFallback('catalog.admin.offer.item.ids', 'Item IDs')}
                                        </label>
                                        <input
                                            id={`${uid}-itemIds`}
                                            ref={itemIdsInputRef}
                                            aria-invalid={!!smartSave.fieldErrors.itemIds}
                                            className={inputClass}
                                            placeholder={localizeWithFallback('catalog.admin.offer.item.ids.placeholder', '1234 or 100;200')}
                                            type="text"
                                            value={itemIds}
                                            onChange={(e) => setItemIds(e.target.value)}
                                        />
                                        {smartSave.fieldErrors.itemIds && (
                                            <span className="octane-catalog-admin-field-error">{smartSave.fieldErrors.itemIds}</span>
                                        )}
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-quantity`}>
                                            {LocalizeText('catalog.admin.offer.quantity')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-quantity`}
                                            ref={limitedStackInputRef}
                                            aria-invalid={!!smartSave.fieldErrors.limitedStack}
                                            className={inputClass}
                                            min={1}
                                            value={amount}
                                            onChange={(e) => setAmount(parseInt(e.target.value, 10) || 1)}
                                        />
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-order`}>
                                            {LocalizeText('catalog.admin.order')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-order`}
                                            className={inputClass}
                                            value={orderNumber}
                                            onChange={(e) => setOrderNumber(parseInt(e.target.value, 10) || 0)}
                                        />
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-offerId`}>
                                            {localizeWithFallback('catalog.admin.offer.id', 'Offer ID')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-offerId`}
                                            className={inputClass}
                                            value={offerId}
                                            onChange={(e) => setOfferIdGroup(parseInt(e.target.value, 10) || -1)}
                                        />
                                    </div>
                                </div>
                            </section>

                            <section className="octane-catalog-admin-form-section">
                                <div className="octane-catalog-admin-section-title">{LocalizeText('catalog.admin.offer.prices')}</div>
                                <div className="octane-catalog-admin-form-grid is-3col">
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-credits`}>
                                            {LocalizeText('catalog.admin.offer.credits')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-credits`}
                                            className={inputClass}
                                            min={0}
                                            value={costCredits}
                                            onChange={(e) => setCostCredits(parseInt(e.target.value, 10) || 0)}
                                        />
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-points`}>
                                            {LocalizeText('catalog.admin.offer.points')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-points`}
                                            className={inputClass}
                                            min={0}
                                            value={costPoints}
                                            onChange={(e) => setCostPoints(parseInt(e.target.value, 10) || 0)}
                                        />
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-pointsType`}>
                                            {LocalizeText('catalog.admin.offer.points.type')}
                                        </label>
                                        <Select
                                            id={`${uid}-pointsType`}
                                            className={inputClass}
                                            value={pointsType}
                                            onChange={(e) => setPointsType(parseInt(e.target.value, 10))}
                                        >
                                            {currencyTypes.map((type) => (
                                                <option key={type} value={type}>
                                                    {localizeWithFallback(`purse.seasonal.currency.${type}`, `Currency ${type}`)} ({type})
                                                </option>
                                            ))}
                                        </Select>
                                    </div>
                                </div>
                            </section>

                            <section className="octane-catalog-admin-form-section">
                                <div className="octane-catalog-admin-section-title">{LocalizeText('catalog.admin.offer.options')}</div>
                                <div className="octane-catalog-admin-form-grid is-3col">
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-clubOnly`}>
                                            {LocalizeText('catalog.admin.offer.club.only')}
                                        </label>
                                        <Select id={`${uid}-clubOnly`} className={inputClass} value={clubOnly} onChange={(e) => setClubOnly(e.target.value)}>
                                            <option value="0">{localizeWithFallback('generic.no', 'No')}</option>
                                            <option value="1">{localizeWithFallback('generic.yes', 'Yes')}</option>
                                        </Select>
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-limitedStack`}>
                                            {localizeWithFallback('catalog.admin.offer.limited.stack', 'Limited stack')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-limitedStack`}
                                            className={inputClass}
                                            min={0}
                                            value={limitedStack}
                                            onChange={(e) => setLimitedStack(parseInt(e.target.value, 10) || 0)}
                                        />
                                        {smartSave.fieldErrors.limitedStack && (
                                            <span className="octane-catalog-admin-field-error">{smartSave.fieldErrors.limitedStack}</span>
                                        )}
                                    </div>
                                    {!isNewOffer && (
                                        <div className="octane-catalog-admin-form-field">
                                            <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-limitedSold`}>
                                                {localizeWithFallback('catalog.admin.offer.limited.sold', 'Already sold')}
                                            </label>
                                            <NumberInput id={`${uid}-limitedSold`} className={inputClass} readOnly value={limitedSells} />
                                        </div>
                                    )}
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-extradata`}>
                                            {LocalizeText('catalog.admin.offer.extradata')}
                                        </label>
                                        <input
                                            id={`${uid}-extradata`}
                                            className={inputClass}
                                            placeholder={LocalizeText('catalog.admin.offer.extradata')}
                                            type="text"
                                            value={extradata}
                                            onChange={(e) => setExtradata(e.target.value)}
                                        />
                                    </div>
                                    <div className="octane-catalog-admin-form-field">
                                        <label className="octane-catalog-admin-label is-field" htmlFor={`${uid}-songId`}>
                                            {localizeWithFallback('catalog.admin.offer.song.id', 'Song ID')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-songId`}
                                            className={inputClass}
                                            min={0}
                                            value={songId}
                                            onChange={(e) => setSongId(parseInt(e.target.value, 10) || 0)}
                                        />
                                    </div>
                                </div>
                                <label className="octane-catalog-admin-form-toggle">
                                    <Checkbox checked={haveOffer === '1'} onCheckedChange={(nextChecked) => setHaveOffer(nextChecked ? '1' : '0')} />
                                    <span>{LocalizeText('catalog.admin.offer.have.offer')}</span>
                                </label>
                            </section>
                        </div>

                        <div className={`octane-catalog-admin-savebar is-${smartSave.status}`}>
                            <div className="octane-catalog-admin-savebar-status" aria-live="polite">
                                <span>{validationError || smartSave.message || interaction.message || saveStatusText}</span>
                                <small>Ctrl+S</small>
                            </div>
                            <div className="octane-catalog-admin-savebar-actions">
                                {!isNewOffer && (
                                    <BaseButton className="octane-catalog-admin-button is-danger" type="button" onClick={handleDelete}>
                                        <FaTrash className="text-[8px]" /> {LocalizeText('catalog.admin.delete')}
                                    </BaseButton>
                                )}
                                <BaseButton
                                    className="octane-catalog-admin-button is-muted"
                                    disabled={!smartSave.isDirty || !!smartSave.inFlight}
                                    type="button"
                                    onClick={smartSave.reset}
                                >
                                    <FaUndo className="text-[8px]" /> {localizeWithFallback('octane.catalog.reset', 'Reset')}
                                </BaseButton>
                                <BaseButton
                                    className="octane-catalog-admin-button is-muted"
                                    disabled={!canSubmit}
                                    type="button"
                                    onClick={() => handleSave(true)}
                                >
                                    Save and close
                                </BaseButton>
                                <BaseButton
                                    className="octane-catalog-admin-button is-primary"
                                    disabled={!canSubmit}
                                    type="button"
                                    onClick={() => handleSave(false)}
                                >
                                    {smartSave.status === 'saving' ? <FaSpinner className="text-[8px] animate-spin" /> : <FaSave className="text-[8px]" />}{' '}
                                    {isNewOffer ? LocalizeText('catalog.admin.create') : LocalizeText('catalog.admin.save')}
                                </BaseButton>
                            </div>
                        </div>
                    </div>
                </div>
            </CatalogAdminModalView>
        </NativeTextTree>
    );
};
