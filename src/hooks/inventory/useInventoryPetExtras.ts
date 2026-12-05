import type { PetLocationData } from '@octane/renderer';
import {
    GetPetLocationsComposer,
    GetPetRetirementPriceComposer,
    PetAddedToInventoryEvent,
    PetLocationsEvent,
    PetRemovedFromInventory,
    PetRetirementPriceEvent,
    PetRetirementResultEvent,
    RetirePetComposer
} from '@octane/renderer';
import { useCallback, useEffect, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback, SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';

/** Result codes of a retirement (PetRetirementResultParser). */
export const PET_RETIREMENT_OK = 0;

/** The text for a refused retirement; empty for one that went through. */
export const petRetirementErrorText = (result: number): string => {
    switch (result) {
        case PET_RETIREMENT_OK:
            return '';
        case 1:
            return localizeWithFallback('inventory.pets.retire.error.disabled', 'Retiring pets is not possible right now.');
        case 2:
            return localizeWithFallback('inventory.pets.retire.error.not_yours', 'Only a pet in your inventory can be retired.');
        case 3:
            return localizeWithFallback('inventory.pets.retire.error.credits', 'You do not have enough credits to retire this pet.');
        default:
            return localizeWithFallback('inventory.pets.retire.error.failed', 'The pet could not be retired. Please try again.');
    }
};

/** The figure string a pet image is drawn from, for a pet known only by type, palette and colour. */
export const petLocationFigure = (pet: Pick<PetLocationData, 'typeId' | 'paletteId' | 'color'>): string => `${pet.typeId} ${pet.paletteId} ${pet.color}`;

/**
 * The extras of the pets page, each behind its own switch: where the player's placed pets stand
 * (`inventory.pets.locations.enabled`) and sending an inventory pet to retirement (`inventory.pets.retire.enabled`; the
 * server names the price, -1 when the hotel does not offer it). Asked for while the page is open.
 */
export const useInventoryPetExtras = (active: boolean, onRetireFailed: (text: string) => void) => {
    const locationsEnabled = GetConfigurationValue<boolean>('inventory.pets.locations.enabled', false);
    const retireEnabled = GetConfigurationValue<boolean>('inventory.pets.retire.enabled', false);
    const [locations, setLocations] = useState<PetLocationData[]>([]);
    const [retirementPrice, setRetirementPrice] = useState(-1);
    const [retiringPetId, setRetiringPetId] = useState(-1);

    useEffect(() => {
        if (!active) return;

        if (locationsEnabled) SendMessageComposer(new GetPetLocationsComposer());
        if (retireEnabled) SendMessageComposer(new GetPetRetirementPriceComposer());
    }, [active, locationsEnabled, retireEnabled]);

    useMessageEvent<PetLocationsEvent>(PetLocationsEvent, (event) => {
        if (!locationsEnabled) return;

        setLocations([...(event.getParser()?.pets ?? [])]);
    });

    useMessageEvent<PetRetirementPriceEvent>(PetRetirementPriceEvent, (event) => {
        if (!retireEnabled) return;

        setRetirementPrice(event.getParser()?.credits ?? -1);
    });

    useMessageEvent<PetRetirementResultEvent>(PetRetirementResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.petId !== retiringPetId) return;

        setRetiringPetId(-1);

        const text = petRetirementErrorText(parser.result);

        if (text) onRetireFailed(text);
    });

    // A pet placed in a room leaves the inventory and one picked up comes back: either way the list moved.
    const refreshLocations = () => {
        if (active && locationsEnabled) SendMessageComposer(new GetPetLocationsComposer());
    };

    useMessageEvent<PetRemovedFromInventory>(PetRemovedFromInventory, refreshLocations);
    useMessageEvent<PetAddedToInventoryEvent>(PetAddedToInventoryEvent, refreshLocations);

    const retire = useCallback((petId: number) => {
        setRetiringPetId(petId);
        SendMessageComposer(new RetirePetComposer(petId));
    }, []);

    return {
        locationsEnabled,
        refreshLocations,
        locations: locationsEnabled ? locations : [],
        canRetire: retireEnabled && retirementPrice >= 0,
        retirementPrice,
        retiringPetId,
        retire
    };
};
