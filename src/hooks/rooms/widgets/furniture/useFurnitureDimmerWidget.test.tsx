/* @vitest-environment jsdom */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const bus = vi.hoisted(() => ({ handlers: new Map<string, (event: unknown) => void>() }));
const dimmer = vi.hoisted(() => ({ savePreset: vi.fn(), previewDimmer: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    RoomEngineTriggerWidgetEvent: class {
        static REQUEST_DIMMER = 'REQUEST_DIMMER';
    },
    RoomSessionDimmerPresetsEvent: class {
        static ROOM_DIMMER_PRESETS = 'ROOM_DIMMER_PRESETS';
    },
    RoomEngineDimmerStateEvent: class {
        static ROOM_COLOR = 'ROOM_COLOR';
    },
    RoomId: { isRoomPreviewerId: () => false }
}));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    FurnitureDimmerUtilities: dimmer
}));
vi.mock('../../../events', () => ({
    useOctaneEvent: (type: string, handler: (event: unknown) => void) => bus.handlers.set(type, handler)
}));
vi.mock('../../useRoom', () => ({ useRoom: () => ({ roomSession: null }) }));

const { useFurnitureDimmerWidget } = await import('./useFurnitureDimmerWidget');

const emit = (type: string, event: unknown) => act(() => bus.handlers.get(type)?.(event));

const preset = (id: number, color: number) => ({ id, type: 1, color, brightness: 200, keepLights: false });

describe('dimmer presets', () => {
    afterEach(() => {
        cleanup();
        bus.handlers.clear();
        dimmer.savePreset.mockClear();
    });

    const open = () => {
        const hook = renderHook(() => useFurnitureDimmerWidget());
        const presets = [preset(1, 0xff0000), preset(2, 0x00ff00), preset(3, 0x0000ff)];

        emit('ROOM_DIMMER_PRESETS', { presetCount: 3, selectedPresetId: 1, getPreset: (index: number) => presets[index] });
        emit('ROOM_COLOR', { roomId: 1, state: 1, presetId: 1, effectId: 1, color: 0xff0000, brightness: 200, keepLights: false });

        return hook;
    };

    it('switches to another preset the player did not edit', () => {
        const { result } = open();

        act(() => result.current.selectPresetId(2));
        act(() => result.current.applyChanges());

        expect(dimmer.savePreset).toHaveBeenCalledWith(2, 1, 0x00ff00, 200, true, false);
    });

    it('sends nothing for the preset already on, unchanged', () => {
        const { result } = open();

        act(() => result.current.applyChanges());

        expect(dimmer.savePreset).not.toHaveBeenCalled();
    });

    it('keeps the changes of a preset when another tab is picked, without switching the lamp', () => {
        const { result } = open();

        act(() => result.current.setSelectedBrightness(120));
        act(() => result.current.selectPresetId(2));

        expect(dimmer.savePreset).toHaveBeenCalledWith(1, 1, 0xff0000, 120, false, false);

        act(() => result.current.selectPresetId(1));
        expect(result.current.selectedBrightness).toBe(120);

        act(() => result.current.applyChanges());
        expect(dimmer.savePreset).toHaveBeenLastCalledWith(1, 1, 0xff0000, 120, true, false);
    });

    it('leaves the open window alone when somebody else changes the lamp', () => {
        const { result } = open();

        act(() => result.current.setSelectedBrightness(120));
        emit('ROOM_COLOR', { roomId: 1, state: 1, presetId: 3, effectId: 2, color: 0x0000ff, brightness: 90, keepLights: false });

        expect(result.current.selectedPresetId).toBe(1);
        expect(result.current.selectedBrightness).toBe(120);
        expect(result.current.color).toBe(0x0000ff);
    });
});
