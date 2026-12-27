/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IRoomData } from '../../../../api';
import { NavigatorRoomSettingsAccessTabView } from './NavigatorRoomSettingsAccessTabView';

vi.mock('@octane/renderer', () => ({
    GetSessionDataManager: () => ({ hasSecurity: () => false }),
    RoomDataParser: { OPEN_STATE: 0, DOORBELL_STATE: 1, PASSWORD_STATE: 2, INVISIBLE_STATE: 3, FRIENDS_ONLY_STATE: 7 }
}));

vi.mock('../../../../api', () => ({
    CreateLinkEvent: vi.fn(),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

const roomData = (changes: Record<string, unknown> = {}) =>
    ({ roomId: 1, lockState: 0, allowPets: false, allowPetsEat: false, muteAllPets: false, hiddenByBc: false, ...changes }) as unknown as IRoomData;

const passwordFields = () => screen.getAllByPlaceholderText(/navigator\.roomsettings\.password/) as HTMLInputElement[];

describe('NavigatorRoomSettingsAccessTabView', () => {
    afterEach(cleanup);

    it('keeps a half-typed password when another setting of the room is saved', () => {
        const handleChange = vi.fn();
        const { rerender } = render(<NavigatorRoomSettingsAccessTabView roomData={roomData()} handleChange={handleChange} />);

        fireEvent.click(screen.getAllByRole('radio')[4]);
        fireEvent.change(passwordFields()[0], { target: { value: 'secret' } });

        // Ticking "allow pets" saves the room: the settings window hands the tab a new roomData object.
        rerender(<NavigatorRoomSettingsAccessTabView roomData={roomData({ allowPets: true })} handleChange={handleChange} />);

        expect(passwordFields()[0].value).toBe('secret');
        expect(screen.getAllByRole('radio')[4]).toHaveAttribute('aria-checked', 'true');
    });

    it('clears the password for another room and leaves the password mode when another door mode is picked', () => {
        const handleChange = vi.fn();
        const { rerender } = render(<NavigatorRoomSettingsAccessTabView roomData={roomData()} handleChange={handleChange} />);

        fireEvent.click(screen.getAllByRole('radio')[4]);
        fireEvent.change(passwordFields()[0], { target: { value: 'secret' } });
        fireEvent.click(screen.getAllByRole('radio')[0]);

        expect(handleChange).toHaveBeenCalledWith('lock_state', 0);
        expect(screen.getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');

        fireEvent.click(screen.getAllByRole('radio')[4]);
        fireEvent.change(passwordFields()[0], { target: { value: 'secret' } });
        rerender(<NavigatorRoomSettingsAccessTabView roomData={roomData({ roomId: 2 })} handleChange={handleChange} />);

        expect(screen.queryAllByPlaceholderText(/navigator\.roomsettings\.password/)).toHaveLength(0);
    });

    it("tells that members always enter a group's room", () => {
        const { rerender } = render(<NavigatorRoomSettingsAccessTabView roomData={roomData()} handleChange={vi.fn()} />);

        expect(screen.queryByText('navigator.roomsettings.roomaccess.guild.disclaimer')).toBeNull();

        rerender(<NavigatorRoomSettingsAccessTabView roomData={roomData({ groupId: 4 })} handleChange={vi.fn()} />);

        expect(screen.getByText('navigator.roomsettings.roomaccess.guild.disclaimer')).toBeInTheDocument();
    });

    it('goes straight back to the password mode in a room that kept its password', () => {
        const handleChange = vi.fn();
        render(<NavigatorRoomSettingsAccessTabView roomData={roomData({ hasPassword: true })} handleChange={handleChange} />);

        fireEvent.click(screen.getAllByRole('radio')[4]);

        expect(handleChange).toHaveBeenCalledWith('lock_state', 2);
    });
});
