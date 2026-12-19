import { PetAddedToInventoryEvent, type PetData, PetInventoryEvent, PetRemovedFromInventory, RequestPetsComposer } from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { addSinglePetItem, type IPetItem, mergePetFragments, processPetFragment, removePetItemById, SendMessageComposer, UnseenItemCategory } from '../../api';
import { onSessionReset } from '../../api/octane/session/SessionLifecycle';
import { useMessageEvent } from '../events';
import { useSharedVisibility } from '../useSharedVisibility';
import { useInventoryUnseenTracker } from './useInventoryUnseenTracker';

let petMsgFragments: Map<number, PetData>[] = null;

// A pet list half received when the session ended is never completed: the next session starts a new one.
onSessionReset(() => {
    petMsgFragments = null;
});

const useInventoryPetsState = () => {
    const [needsUpdate, setNeedsUpdate] = useState(true);
    // AIR shows its loading view until the first list arrives, and the empty view only after it.
    const [isLoaded, setIsLoaded] = useState(false);
    const [petItems, setPetItems] = useState<IPetItem[]>([]);
    const [selectedPet, setSelectedPet] = useState<IPetItem>(null);
    const { isVisible = false, activate = null, deactivate = null } = useSharedVisibility();
    const { isUnseen = null, resetCategory = null } = useInventoryUnseenTracker('isUnseen', 'resetCategory');

    // Each change is worked out from the latest list and committed once: removing the pet being placed cancels the
    // placement and opens the inventory, and inside a state updater (which React may run twice) that ran twice.
    const petItemsRef = useRef(petItems);
    petItemsRef.current = petItems;

    const commitPetItems = (next: IPetItem[]) => {
        petItemsRef.current = next;
        setPetItems(next);
    };

    useMessageEvent<PetInventoryEvent>(PetInventoryEvent, (event) => {
        const parser = event.getParser();

        if (!petMsgFragments) petMsgFragments = new Array(parser.totalFragments);

        const fragment = mergePetFragments(parser.fragment, parser.totalFragments, parser.fragmentNumber, petMsgFragments);

        if (!fragment) return;

        const newValue = [...petItemsRef.current];

        processPetFragment(newValue, fragment, isUnseen);

        commitPetItems(newValue);

        petMsgFragments = null;
        setIsLoaded(true);
    });

    useMessageEvent<PetAddedToInventoryEvent>(PetAddedToInventoryEvent, (event) => {
        const parser = event.getParser();

        const newValue = [...petItemsRef.current];

        addSinglePetItem(parser.pet, newValue, isUnseen(UnseenItemCategory.PET, parser.pet.id));

        commitPetItems(newValue);
    });

    useMessageEvent<PetRemovedFromInventory>(PetRemovedFromInventory, (event) => {
        const parser = event.getParser();

        const newValue = [...petItemsRef.current];

        removePetItemById(parser.petId, newValue);

        commitPetItems(newValue);
    });

    useEffect(() => {
        if (!petItems || !petItems.length) {
            setSelectedPet(null);

            return;
        }

        setSelectedPet((prevValue) => {
            let newValue = prevValue;

            if (newValue && petItems.indexOf(newValue) === -1) newValue = null;

            if (!newValue) newValue = petItems[0];

            return newValue;
        });
    }, [petItems]);

    useEffect(() => {
        if (!isVisible) return;

        return () => {
            resetCategory(UnseenItemCategory.PET);
        };
    }, [isVisible, resetCategory]);

    useEffect(() => {
        if (!isVisible || !needsUpdate) return;

        SendMessageComposer(new RequestPetsComposer());

        setNeedsUpdate(false);
    }, [isVisible, needsUpdate]);

    return { petItems, isLoaded, selectedPet, setSelectedPet, activate, deactivate };
};

export const useInventoryPets = () => useSharedHook(useInventoryPetsState);

registerSharedHook(useInventoryPetsState);
