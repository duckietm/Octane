import type { PetLocationData } from '@octane/renderer';
import { CreateLinkEvent } from '@octane/renderer';
import { type FC, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { Select } from '../../../../common/Select';
import { petLocationFigure } from '../../../../hooks';
import { InventoryPetImageView } from './InventoryPetImageView';

/** The rooms the pets stand in, each once, by name, for the room filter. */
export const petLocationRooms = (locations: readonly PetLocationData[]): { roomId: number; name: string }[] => {
    const rooms = new Map<number, string>();

    for (const pet of locations ?? []) {
        if (!rooms.has(pet.roomId)) rooms.set(pet.roomId, pet.roomName || `#${pet.roomId}`);
    }

    return [...rooms].map(([roomId, name]) => ({ roomId, name })).sort((a, b) => a.name.localeCompare(b.name));
};

/**
 * The player's pets that stand in rooms: each with its room and a way there. As in client build 128 the list can be
 * narrowed to one room once the pets stand in more than one, and a pet in the room the player is in has no way there.
 */
export const InventoryPetLocationsView: FC<{ locations: PetLocationData[]; currentRoomId?: number }> = ({ locations, currentRoomId = 0 }) => {
    const [roomFilter, setRoomFilter] = useState('');
    const rooms = petLocationRooms(locations);
    const filter = rooms.some((room) => String(room.roomId) === roomFilter) ? roomFilter : '';
    const shown = filter ? locations.filter((pet) => String(pet.roomId) === filter) : locations;

    if (!locations.length) {
        return (
            <div className="octane-inventory-pet-locations__empty">
                {localizeWithFallback('inventory.pets.locations.none', 'None of your pets stand in a room.')}
            </div>
        );
    }

    return (
        <>
            {rooms.length > 1 && (
                <Select
                    aria-label={localizeWithFallback('inventory.pets.locations.filter', 'Room')}
                    className="octane-inventory-pet-locations__filter"
                    value={filter}
                    onChange={(event) => setRoomFilter(event.target.value)}
                >
                    <option value="">{localizeWithFallback('inventory.pets.locations.filter.all', 'All rooms')}</option>
                    {rooms.map((room) => (
                        <option key={room.roomId} value={String(room.roomId)}>
                            {room.name}
                        </option>
                    ))}
                </Select>
            )}
            <ul className="octane-inventory-pet-locations" aria-label={localizeWithFallback('inventory.pets.locations.title', 'Pets in rooms')}>
                {shown.map((pet) => (
                    <li key={pet.petId} className="octane-inventory-pet-locations__row">
                        <span className="octane-inventory-pet-locations__image">
                            <InventoryPetImageView pet={{ figureString: petLocationFigure(pet), typeId: pet.typeId, level: 7 }} />
                        </span>
                        <span className="octane-inventory-pet-locations__text">
                            <span className="octane-inventory-pet-locations__name">{pet.name}</span>
                            <span className="octane-inventory-pet-locations__room">{pet.roomName || `#${pet.roomId}`}</span>
                        </span>
                        {currentRoomId > 0 && pet.roomId === currentRoomId ? (
                            <span className="octane-inventory-pet-locations__here">
                                {localizeWithFallback('inventory.pets.locations.here', 'In this room')}
                            </span>
                        ) : (
                            <BaseButton className="octane-inventory-pet-locations__go" onClick={() => CreateLinkEvent(`navigator/goto/${pet.roomId}`)}>
                                {localizeWithFallback('inventory.pets.locations.go', 'Go to pet')}
                            </BaseButton>
                        )}
                    </li>
                ))}
            </ul>
        </>
    );
};
