import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SelectHTMLAttributes } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InventoryPetLocationsView } from './InventoryPetLocationsView';

const mocks = vi.hoisted(() => ({ link: vi.fn() }));

vi.mock('@octane/renderer', () => ({ CreateLinkEvent: mocks.link }));
vi.mock('../../../../api', () => ({ localizeWithFallback: (_key: string, fallback: string) => fallback }));
vi.mock('../../../../hooks', () => ({ petLocationFigure: (pet: { typeId: number }) => `${pet.typeId} 0 FFFFFF` }));
vi.mock('./InventoryPetImageView', () => ({ InventoryPetImageView: () => null }));
vi.mock('../../../../common/Select', () => ({
    Select: ({
        children,
        value,
        onChange,
        ...rest
    }: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { onChange: (event: { target: { value: string } }) => void }) => (
        <select value={value} onChange={(event) => onChange({ target: { value: event.target.value } })} {...rest}>
            {children}
        </select>
    )
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('InventoryPetLocationsView', () => {
    it('lists each placed pet with its room and goes there', () => {
        render(
            <InventoryPetLocationsView
                locations={[
                    { petId: 7, name: 'Rex', typeId: 0, paletteId: 3, color: 'FFFFFF', roomId: 55, roomName: 'Garden' },
                    { petId: 8, name: 'Tom', typeId: 1, paletteId: 0, color: 'CCCCCC', roomId: 56, roomName: '' }
                ]}
            />
        );

        expect(screen.getByText('Rex')).toBeTruthy();
        expect(screen.getByText('Garden', { selector: '.octane-inventory-pet-locations__room' })).toBeTruthy();
        expect(screen.getByText('#56', { selector: '.octane-inventory-pet-locations__room' })).toBeTruthy();

        fireEvent.click(screen.getAllByRole('button', { name: 'Go to pet' })[0]);
        expect(mocks.link).toHaveBeenCalledWith('navigator/goto/55');
    });

    it('narrows the list to one room and leaves out the way to the room the player is in', () => {
        render(
            <InventoryPetLocationsView
                currentRoomId={55}
                locations={[
                    { petId: 7, name: 'Rex', typeId: 0, paletteId: 3, color: 'FFFFFF', roomId: 55, roomName: 'Garden' },
                    { petId: 8, name: 'Tom', typeId: 1, paletteId: 0, color: 'CCCCCC', roomId: 56, roomName: 'Attic' }
                ]}
            />
        );

        expect(screen.getByText('In this room')).toBeTruthy();
        expect(screen.getAllByRole('button', { name: 'Go to pet' })).toHaveLength(1);

        fireEvent.change(screen.getByRole('combobox', { name: 'Room' }), { target: { value: '56' } });

        expect(screen.queryByText('Rex')).toBeNull();
        expect(screen.getByText('Tom')).toBeTruthy();
    });

    it('has no room filter while every pet stands in one room', () => {
        render(<InventoryPetLocationsView locations={[{ petId: 7, name: 'Rex', typeId: 0, paletteId: 3, color: 'FFFFFF', roomId: 55, roomName: 'Garden' }]} />);

        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('says so when no pet stands in a room', () => {
        render(<InventoryPetLocationsView locations={[]} />);

        expect(screen.getByText('None of your pets stand in a room.')).toBeTruthy();
    });
});
