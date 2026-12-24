import { DeletePetMessageComposer, type IRoomSession, PetType, type RoomPreviewer } from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import { FaTrashAlt } from 'react-icons/fa';
import { attemptPetPlacement, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { LayoutRarityLevelView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ClassicScrollAreaView } from '../../../../common/scroll-area/ClassicScrollAreaView';
import { useInventoryPetExtras, useInventoryPets, useNotificationActions, usePlayTestRestricted } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useInventoryFilter } from '../../../../hooks/inventory/useInventoryFilter';
import { useActiveRoomSessionSnapshot } from '../../../../hooks/session/useSessionSnapshots';
import { OctaneButton } from '../../../../layout';
import { HandheldInventorySelectionView } from '../HandheldInventorySelectionView';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryCategoryLoadingView } from '../InventoryCategoryLoadingView';
import { InventoryFilterSelect } from '../InventoryFilterSelect';
import { InventoryPetImageView } from './InventoryPetImageView';
import { InventoryPetItemView } from './InventoryPetItemView';
import { InventoryPetLocationsView } from './InventoryPetLocationsView';

export const InventoryPetView: FC<{
    roomSession: IRoomSession;
    roomPreviewer: RoomPreviewer;
}> = (props) => {
    const { roomSession = null } = props;
    const [isVisible, setIsVisible] = useState(false);
    const { petItems = null, isLoaded = false, selectedPet = null, setSelectedPet, activate = null, deactivate = null } = useInventoryPets();
    const { showConfirm = null, simpleAlert = null } = useNotificationActions();
    const playTestRestricted = usePlayTestRestricted();
    const isHandheld = useIsHandheld();
    const retireTitle = localizeWithFallback('inventory.pets.retire.title', 'Retire pet');
    const extras = useInventoryPetExtras(isVisible, (text) => simpleAlert?.(text, null, null, null, retireTitle));
    const [showLocations, setShowLocations] = useState(false);
    const currentRoomId = useActiveRoomSessionSnapshot()?.roomId ?? 0;

    const [search, setSearch] = useInventoryFilter('pets.search', '');
    const [searchInput, setSearchInput] = useState(search);
    const [typeFilterValue, setTypeFilterValue] = useInventoryFilter('pets.type', '-1');
    const typeFilter = Number(typeFilterValue);
    const availableTypes = useMemo(() => [...new Set((petItems ?? []).map(({ petData }) => petData.typeId))].sort((a, b) => a - b), [petItems]);
    const activeType = availableTypes.includes(typeFilter) ? typeFilter : -1;
    // Like the official client, only monster plants can be filtered by rarity.
    const [rarityFilterValue, setRarityFilterValue] = useInventoryFilter('pets.rarity', '-1');
    const rarityFilter = Number(rarityFilterValue);
    const rarityFilterEnabled = activeType === PetType.MONSTERPLANT;
    const availableRarities = useMemo(
        () =>
            [
                ...new Set(
                    (petItems ?? [])
                        .filter(({ petData }) => petData.typeId === PetType.MONSTERPLANT && petData.rarityLevel >= 0)
                        .map(({ petData }) => petData.rarityLevel)
                )
            ].sort((a, b) => a - b),
        [petItems]
    );
    const activeRarity = rarityFilterEnabled && availableRarities.includes(rarityFilter) ? rarityFilter : -1;
    const visiblePets = useMemo(
        () =>
            (petItems ?? []).filter(
                ({ petData }) =>
                    (activeType === -1 || petData.typeId === activeType) &&
                    (activeRarity === -1 || petData.rarityLevel === activeRarity) &&
                    (!search || petData.name.toLowerCase().includes(search) || LocalizeText(`pet.type.${petData.typeId}`).toLowerCase().includes(search))
            ),
        [petItems, activeType, activeRarity, search]
    );

    useEffect(() => {
        if (!visiblePets.includes(selectedPet)) setSelectedPet(visiblePets[0] ?? null);
    }, [visiblePets, selectedPet, setSelectedPet]);

    const attemptDeletePet = () => {
        if (!selectedPet?.petData) return;

        showConfirm(
            localizeWithFallback(
                'inventory.delete.confirm_delete.info',
                `Delete ${selectedPet.petData.name}?`,
                ['furniname', 'amount'],
                [selectedPet.petData.name, '1']
            ),
            () => SendMessageComposer(new DeletePetMessageComposer(selectedPet.petData.id)),
            null,
            null,
            null,
            localizeWithFallback('inventory.delete.confirm_delete.title', 'Delete pet')
        );
    };

    const attemptRetirePet = () => {
        if (!selectedPet?.petData || !extras.canRetire) return;

        const pet = selectedPet.petData;
        const text =
            extras.retirementPrice > 0
                ? localizeWithFallback(
                      'inventory.pets.retire.confirm.price',
                      `Send ${pet.name} to retirement for ${extras.retirementPrice} credits? The pet leaves for good.`,
                      ['name', 'price'],
                      [pet.name, String(extras.retirementPrice)]
                  )
                : localizeWithFallback('inventory.pets.retire.confirm', `Send ${pet.name} to retirement? The pet leaves for good.`, ['name'], [pet.name]);

        showConfirm(text, () => extras.retire(pet.id), null, null, null, retireTitle);
    };

    // The server stores a placed pet's room a moment after placing it, so the list is asked again when it opens.
    const toggleLocations = () => {
        if (!showLocations) extras.refreshLocations();
        setShowLocations(!showLocations);
    };

    const hasPets = !!petItems?.length;
    const listingLocations = extras.locationsEnabled && (showLocations || !hasPets);
    const locationsLabel = listingLocations
        ? localizeWithFallback('inventory.pets.locations.back', 'Back to inventory')
        : localizeWithFallback('inventory.pets.locations.show', `Pets in rooms (${extras.locations.length})`, ['count'], [String(extras.locations.length)]);

    const canPlace = !!selectedPet && !!(roomSession?.isRoomOwner || roomSession?.allowPets) && !playTestRestricted;
    /** AIR PetsView: in someone else's room, whether pets may come along. */
    const placeInfo =
        roomSession && !roomSession.isRoomOwner ? LocalizeText(roomSession.allowPets ? 'inventory.pets.allowed' : 'inventory.pets.forbidden') : '';

    useEffect(() => {
        if (!isVisible) return;
        const id = activate();
        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);
        return () => setIsVisible(false);
    }, []);

    if (!hasPets && !extras.locations.length) {
        if (!isLoaded) return <InventoryCategoryLoadingView />;

        return <InventoryCategoryEmptyView desc={LocalizeText('inventory.empty.pets.desc')} title={LocalizeText('inventory.empty.pets.title')} />;
    }

    const filterBar = (
        <div className="octane-inventory-filter-bar">
            <div className="octane-inventory-filter-search">
                <input
                    placeholder={isHandheld ? LocalizeText('generic.search') : undefined}
                    className="octane-inventory-filter-input"
                    aria-label={LocalizeText('generic.search')}
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') setSearch(searchInput.toLowerCase());
                        if (event.key === 'Escape') {
                            setSearchInput('');
                            setSearch('');
                        }
                    }}
                />
                {searchInput && (
                    <BaseButton
                        type="button"
                        className="octane-inventory-filter-clear"
                        aria-label={LocalizeText('generic.clear')}
                        onClick={() => {
                            setSearchInput('');
                            setSearch('');
                        }}
                    />
                )}
            </div>
            <InventoryFilterSelect
                aria-label={localizeWithFallback('octane.inventory.pet_type', 'Pet type')}
                value={activeType}
                onChange={(value) => {
                    setTypeFilterValue(value);
                    setSearch(searchInput.toLowerCase());
                }}
            >
                <option value={-1}>
                    {LocalizeText('inventory.pets.filter.type.all') === 'inventory.pets.filter.type.all'
                        ? localizeWithFallback('octane.inventory.all_types', 'All types')
                        : LocalizeText('inventory.pets.filter.type.all')}
                </option>
                {availableTypes.map((type) => (
                    <option key={type} value={type}>
                        {LocalizeText(`pet.type.${type}`)}
                    </option>
                ))}
            </InventoryFilterSelect>
            <InventoryFilterSelect
                aria-label={localizeWithFallback('octane.inventory.pet_rarity', 'Pet rarity')}
                disabled={!rarityFilterEnabled}
                value={activeRarity}
                onChange={(value) => setRarityFilterValue(value)}
            >
                <option value={-1}>
                    {LocalizeText('inventory.pets.filter.rarity.all') === 'inventory.pets.filter.rarity.all'
                        ? localizeWithFallback('octane.inventory.all_rarities', 'All rarities')
                        : LocalizeText('inventory.pets.filter.rarity.all')}
                </option>
                {rarityFilterEnabled &&
                    availableRarities.map((rarity) => (
                        <option key={rarity} value={rarity}>
                            {rarity}
                        </option>
                    ))}
            </InventoryFilterSelect>
        </div>
    );

    // Phone layout: the filters, the grid, and the chosen pet as a bar with "place in room" (delete behind "more").
    if (isHandheld) {
        return (
            <NativeTextTree>
                <div className="octane-handheld-inv__pane is-pets">
                    {filterBar}
                    <div className="octane-handheld-inv__gridbox">
                        {listingLocations ? (
                            <InventoryPetLocationsView currentRoomId={currentRoomId} locations={extras.locations} />
                        ) : (
                            <div className="octane-handheld-inv__grid">
                                {visiblePets.map((item) => (
                                    <InventoryPetItemView key={item.petData.id} petItem={item} />
                                ))}
                            </div>
                        )}
                    </div>
                    {extras.locationsEnabled && hasPets && (
                        <BaseButton className="octane-inventory-pet-locations__toggle" onClick={toggleLocations}>
                            {locationsLabel}
                        </BaseButton>
                    )}
                    {selectedPet && !listingLocations && (
                        <HandheldInventorySelectionView
                            actions={[
                                ...(extras.canRetire
                                    ? [{ key: 'retire', label: retireTitle, disabled: extras.retiringPetId !== -1, onClick: attemptRetirePet }]
                                    : []),
                                { key: 'delete', label: LocalizeText('generic.delete'), danger: true, onClick: attemptDeletePet }
                            ]}
                            meta={placeInfo || LocalizeText(`pet.type.${selectedPet.petData.typeId}`)}
                            name={selectedPet.petData.name}
                            preview={
                                <>
                                    <InventoryPetImageView pet={selectedPet.petData} preview />
                                    {selectedPet.petData.rarityLevel >= 0 && (
                                        <LayoutRarityLevelView className="octane-handheld-inv__plate" level={selectedPet.petData.rarityLevel} />
                                    )}
                                </>
                            }
                            primary={{
                                key: 'place',
                                label: LocalizeText('inventory.pets.placetoroom'),
                                disabled: !canPlace,
                                onClick: () => attemptPetPlacement(selectedPet)
                            }}
                            thumb={<InventoryPetImageView pet={selectedPet.petData} />}
                        />
                    )}
                </div>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-inventory-animals is-pets">
                {filterBar}
                <div className="octane-inventory-animal-grid">
                    <ClassicScrollAreaView className="size-full">
                        {listingLocations ? (
                            <InventoryPetLocationsView currentRoomId={currentRoomId} locations={extras.locations} />
                        ) : (
                            <div className="octane-inventory-animal-cells">
                                {visiblePets.map((item) => (
                                    <InventoryPetItemView key={item.petData.id} petItem={item} />
                                ))}
                            </div>
                        )}
                    </ClassicScrollAreaView>
                </div>
                <div className="octane-inventory-animal-preview">
                    <div className="octane-inventory-animal-name">{selectedPet?.petData.name}</div>
                    <div
                        className="octane-inventory-animal-image"
                        onPointerDown={(event) => {
                            if (event.button === 0 && canPlace) attemptPetPlacement(selectedPet);
                        }}
                    >
                        {selectedPet && <InventoryPetImageView pet={selectedPet.petData} preview />}
                    </div>
                    {selectedPet?.petData.rarityLevel >= 0 && (
                        <LayoutRarityLevelView className="octane-inventory-animal-preview-rarity" level={selectedPet.petData.rarityLevel} />
                    )}
                    <div className="octane-inventory-animal-description">{selectedPet && LocalizeText(`pet.type.${selectedPet.petData.typeId}`)}</div>
                    {selectedPet && placeInfo && <div className="octane-inventory-animal-description">{placeInfo}</div>}
                    <div className="octane-inventory-animal-actions">
                        <OctaneButton className="octane-inventory-animal-place" disabled={!canPlace} onClick={() => attemptPetPlacement(selectedPet)}>
                            {LocalizeText('inventory.pets.placetoroom')}
                        </OctaneButton>
                        <OctaneButton className="octane-inventory-btn-delete" disabled={!selectedPet} onClick={attemptDeletePet}>
                            <FaTrashAlt className="fa-icon" />
                            <span>{LocalizeText('generic.delete')}</span>
                        </OctaneButton>
                        {extras.canRetire && (
                            <OctaneButton disabled={!selectedPet || extras.retiringPetId !== -1} onClick={attemptRetirePet}>
                                {retireTitle}
                            </OctaneButton>
                        )}
                        {extras.locationsEnabled && hasPets && <OctaneButton onClick={toggleLocations}>{locationsLabel}</OctaneButton>}
                    </div>
                </div>
            </div>
        </NativeTextTree>
    );
};
