/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), sent: [] as { name: string; args: unknown[] }[] }));

vi.mock('../../../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));
vi.mock('../../../../common/layout/LayoutPetImageView', () => ({
    LayoutPetImageView: ({ figure }: { figure: string }) => <i data-testid="pet-picture" data-figure={figure} />
}));
vi.mock('../../../../common/layout/LayoutFurniImageView', () => ({ LayoutFurniImageView: () => <i data-testid="seed-picture" /> }));

const users: Record<number, unknown> = {
    11: { roomIndex: 11, webID: 1, name: 'Spiky', figure: '1 2', rarityLevel: 2, ownerId: 1, ownerName: 'Alice' },
    12: { roomIndex: 12, webID: 2, name: 'Thorny', figure: '1 3', rarityLevel: 3, ownerId: 2, ownerName: 'Bob' }
};

vi.mock('../../../../hooks', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    usePlantSeedActions: () => (seed: { userId: number }, slot: number) =>
        seed.userId === 1 ? { label: `place seed ${slot}`, isDisabled: false, run: () => h.sent.push({ name: 'place', args: [slot] }) } : null,
    useOctaneEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler),
    useRoom: () => ({
        roomSession: {
            roomId: 1,
            userDataManager: {
                getPetData: (id: number) => ({ name: 'Baby', roomIndex: id + 10, figure: `3 ${id} ffffff` }),
                getUserDataByIndex: (index: number) => users[index] ?? null
            }
        }
    })
}));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    SendMessageComposer: (composer: { constructor: { name: string }; args: unknown[] }) => h.sent.push({ name: composer.constructor.name, args: composer.args })
}));
vi.mock('@octane/renderer', async (importOriginal) => {
    const composer = (name: string, statics: Record<string, number> = {}) =>
        Object.assign(
            Object.defineProperty(
                class {
                    args: unknown[];
                    constructor(...args: unknown[]) {
                        this.args = args;
                    }
                },
                'name',
                { value: name }
            ),
            statics
        );

    return {
        ...(await importOriginal<Record<string, unknown>>()),
        CancelPetBreedingComposer: composer('CancelPetBreedingComposer'),
        ConfirmPetBreedingComposer: composer('ConfirmPetBreedingComposer'),
        BreedPetsMessageComposer: composer('BreedPetsMessageComposer', { STATE_START: 0, STATE_CANCEL: 1, STATE_ACCEPT: 2 }),
        RoomSessionConfirmPetBreedingEvent: { CONFIRM_PET_BREEDING: 'confirm' },
        RoomSessionConfirmPetBreedingResultEvent: { RSPFUE_CONFIRM_PET_BREEDING_RESULT: 'confirm-result' },
        RoomSessionNestBreedingSuccessEvent: { NEST_BREEDING_SUCCESS: 'success' },
        RoomSessionPetBreedingEvent: { PET_BREEDING: 'plants' },
        RoomSessionPetBreedingResultEvent: { PET_BREEDING_RESULT: 'plants-result' },
        GetSessionDataManager: () => ({ userId: 1, getFloorItemData: () => ({ name: 'Seed' }) }),
        AddLinkEventTracker: () => undefined,
        RemoveLinkEventTracker: () => undefined
    };
});

import { RoomObjectCategory } from '@octane/renderer';
import { RoomWidgetUpdateRoomObjectEvent, UI_EVENT_DISPATCHER } from '../../../../api';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';
import { MonsterPlantBreedingView } from './MonsterPlantBreedingView';
import { PetBreedingView } from './PetBreedingView';

const fire = (type: string, event: unknown) => act(() => h.handlers.get(type)?.(event));
const request = {
    nestId: 4,
    pet1: { webId: 1, name: 'Bruno', level: 12, figure: '1 2', owner: 'Alice' },
    pet2: { webId: 2, name: 'Molly', level: 9, figure: '1 3', owner: 'Bob' },
    rarityCategories: [{ chance: 50, breeds: [4, 7] }],
    resultPetTypeId: 25
};

beforeEach(() => {
    h.sent = [];
});

afterEach(() => {
    cleanup();
    h.handlers.clear();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('breeding dialog lifetime', () => {
    it('closes when the nest leaves the room, as it does once the other owner bred', () => {
        render(<PetBreedingView />);
        fire('confirm', request);

        act(() => {
            UI_EVENT_DISPATCHER.dispatchEvent(
                new RoomWidgetUpdateRoomObjectEvent(RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, 5, RoomObjectCategory.FLOOR, 1)
            );
        });
        expect(document.querySelector('.octane-pet-breeding')).not.toBeNull();

        act(() => {
            UI_EVENT_DISPATCHER.dispatchEvent(
                new RoomWidgetUpdateRoomObjectEvent(RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, 4, RoomObjectCategory.FLOOR, 1)
            );
        });
        expect(document.querySelector('.octane-pet-breeding')).toBeNull();
    });
});

describe('breeding on a phone', () => {
    it('keeps the desktop window when not on a phone', () => {
        render(<PetBreedingView />);
        fire('confirm', request);

        expect(document.querySelector('.octane-pet-breeding')).not.toBeNull();
        expect(screen.queryByTestId('handheld-pet-breeding')).toBeNull();
    });

    it('shows both pets, wants a name and breeds with the desktop packet', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        render(<PetBreedingView />);
        fire('confirm', request);

        expect(screen.getByText('Bruno')).toBeInTheDocument();
        expect(screen.getByText('Molly')).toBeInTheDocument();
        expect(screen.getAllByTestId('pet-picture').map((picture) => picture.dataset.figure)).toEqual([
            '3 1 ffffff',
            '3 2 ffffff',
            '25 4 ffffff',
            '25 7 ffffff'
        ]);

        fireEvent.click(screen.getByRole('button', { name: "Let's Breed" }));
        expect(screen.getByText('Your baby pet needs a name!')).toBeInTheDocument();
        expect(h.sent).toEqual([]);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Max ' } });
        fireEvent.click(screen.getByRole('button', { name: "Let's Breed" }));
        expect(h.sent).toEqual([{ name: 'ConfirmPetBreedingComposer', args: [4, 'Max', 1, 2] }]);
        expect(screen.getByRole('button', { name: "Let's Breed" })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'No thanks, maybe later!' }));
        expect(h.sent.at(-1)).toEqual({ name: 'CancelPetBreedingComposer', args: [4] });
        expect(screen.queryByTestId('handheld-pet-breeding')).toBeNull();
    });

    it('breeds two monster plants and cancels the wait with the desktop packet', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'landscape' } }));
        render(<MonsterPlantBreedingView />);
        fire('plants', { state: 0, ownPetId: 1, otherPetId: 2 });

        expect(screen.getByTestId('handheld-monsterplant-breeding')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'breedpets.widget.use' }));
        expect(h.sent).toEqual([{ name: 'BreedPetsMessageComposer', args: [0, 1, 2] }]);

        // Not both plants of one owner: wait for the other; its cancel tells the server.
        fireEvent.click(screen.getByRole('button', { name: 'breedpets.widget.cancel' }));
        expect(h.sent.at(-1)).toEqual({ name: 'BreedPetsMessageComposer', args: [1, 1, 2] });
        expect(screen.queryByTestId('handheld-monsterplant-waiting')).toBeNull();
    });

    it.each([true, false])('offers the owner of a seed its button and the other owner none (phone: %s)', (active) => {
        act(() => useHandheldStore.setState({ layout: active ? { active, orientation: 'portrait' } : DESKTOP_LAYOUT }));
        render(<MonsterPlantBreedingView />);
        const seed = { classId: 5, rarityLevel: 1, hasMutation: false };
        fire('plants-result', {
            resultData: { ...seed, stuffId: 70, userId: 2, userName: 'Bob' },
            otherResultData: { ...seed, stuffId: 71, userId: 1, userName: 'Alice' }
        });

        expect(screen.queryByRole('button', { name: 'place seed 1' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'place seed 2' }));
        expect(h.sent).toEqual([{ name: 'place', args: [2] }]);
    });
});
