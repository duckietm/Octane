import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWardrobeSlotCount } from '../avatar/wardrobeSlots';
import { GetConfigurationValue } from '../octane/GetConfigurationValue';
import { buildWornBadgePacket, getWornBadgeSlotCount } from './badgeSlots';

vi.mock('../octane/GetConfigurationValue', () => ({ GetConfigurationValue: vi.fn((_key: string, fallback: unknown) => fallback) }));

const configure = (value: unknown) => vi.mocked(GetConfigurationValue).mockImplementation(() => value as never);

describe('slots the emulator keeps', () => {
    afterEach(() => vi.mocked(GetConfigurationValue).mockImplementation((_key: string, fallback: unknown) => fallback as never));

    it('offers at most five badge slots, whatever the config says', () => {
        expect(getWornBadgeSlotCount()).toBe(5);
        configure(6);
        expect(getWornBadgeSlotCount()).toBe(5);
        configure(3);
        expect(getWornBadgeSlotCount()).toBe(3);
        configure('nonsense');
        expect(getWornBadgeSlotCount()).toBe(5);
    });

    it('always sends five badge pairs, empty past the configured slots', () => {
        // A short packet ended after the emulator had unworn every badge; a sixth badge was never read.
        expect(buildWornBadgePacket(['A', 'B', 'C'], 3)).toEqual(['A', 'B', 'C', '', '']);
        expect(buildWornBadgePacket(['A', 'B', 'C', 'D', 'E', 'F'], 5)).toEqual(['A', 'B', 'C', 'D', 'E']);
        expect(buildWornBadgePacket(['A', null, 'C', 'D'], 2)).toEqual(['A', '', '', '', '']);
    });

    it('offers at most the ten wardrobe slots the emulator saves', () => {
        expect(getWardrobeSlotCount()).toBe(10);
        configure(12);
        expect(getWardrobeSlotCount()).toBe(10);
        configure(4);
        expect(getWardrobeSlotCount()).toBe(4);
        configure(0);
        expect(getWardrobeSlotCount()).toBe(1);
    });
});
