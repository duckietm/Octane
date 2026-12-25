import { RoomControllerLevel, RoomEngineDimmerStateEvent, RoomEngineTriggerWidgetEvent, RoomId, RoomSessionDimmerPresetsEvent } from '@octane/renderer';
import { useEffect, useState } from 'react';
import { DimmerFurnitureWidgetPresetItem, FurnitureDimmerUtilities, IsAnyRoomController, IsPlayTestRestricted } from '../../../../api';
import { useOctaneEvent } from '../../../events';
import { useRoom } from '../../useRoom';

const useFurnitureDimmerWidgetState = () => {
    const [presets, setPresets] = useState<DimmerFurnitureWidgetPresetItem[]>([]);
    const [selectedPresetId, setSelectedPresetId] = useState(0);
    // The preset the room shows now. Applying another, unedited preset still switches to it: it was skipped as
    // "nothing changed", and closing the window put the old preset's preview back.
    const [activePresetId, setActivePresetId] = useState(0);
    const [dimmerState, setDimmerState] = useState(0);
    const [lastDimmerState, setLastDimmerState] = useState(0);
    const [effectId, setEffectId] = useState(0);
    const [color, setColor] = useState(0xffffff);
    const [brightness, setBrightness] = useState(0xff);
    const [selectedEffectId, setSelectedEffectId] = useState(0);
    const [selectedColor, setSelectedColor] = useState(0);
    const [selectedBrightness, setSelectedBrightness] = useState(0);
    const [keepLights, setKeepLights] = useState(false);
    const [selectedKeepLights, setSelectedKeepLights] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const { roomSession = null } = useRoom('roomSession');

    // Playtest refuses the dimmer to its owner too (the hotel's own rule beyond AIR), as the server does.
    const canOpenWidget = () =>
        !IsPlayTestRestricted(roomSession) && (roomSession.isRoomOwner || roomSession.controllerLevel >= RoomControllerLevel.GUEST || IsAnyRoomController());

    const isEdited = (preset: DimmerFurnitureWidgetPresetItem) =>
        selectedEffectId !== preset.type || selectedColor !== preset.color || selectedBrightness !== preset.light || selectedKeepLights !== preset.keepLights;

    const savePreset = (preset: DimmerFurnitureWidgetPresetItem, apply: boolean) => {
        setPresets((prevValue) =>
            prevValue.map((entry) =>
                entry.id === preset.id
                    ? new DimmerFurnitureWidgetPresetItem(preset.id, selectedEffectId, selectedColor, selectedBrightness, selectedKeepLights)
                    : entry
            )
        );

        FurnitureDimmerUtilities.savePreset(preset.id, selectedEffectId, selectedColor, selectedBrightness, apply, selectedKeepLights);
    };

    /** AIR's `storeCurrentSetting(false)`: another tab keeps what was changed on this one, without switching the lamp to it. */
    const storeSelection = () => {
        const preset = presets[selectedPresetId - 1];

        if (dimmerState === 0 || !preset || !isEdited(preset)) return;

        savePreset(preset, false);
    };

    const selectPresetId = (id: number) => {
        const preset = presets[id - 1];

        if (!preset) return;

        storeSelection();
        showPreset(preset);
    };

    const showPreset = (preset: DimmerFurnitureWidgetPresetItem) => {
        setSelectedPresetId(preset.id);
        setSelectedEffectId(preset.type);
        setSelectedColor(preset.color);
        setSelectedBrightness(preset.light);
        setSelectedKeepLights(preset.keepLights);
    };

    /** The lamp still shows the preset as it was before a tab switch stored the changes. */
    const isLampBehind = (preset: DimmerFurnitureWidgetPresetItem) =>
        effectId !== preset.type || color !== preset.color || brightness !== preset.light || keepLights !== preset.keepLights;

    const applyChanges = () => {
        if (dimmerState === 0) return;

        const selectedPresetIndex = selectedPresetId - 1;

        if (selectedPresetId < 1 || selectedPresetId > presets.length) return;

        const preset = presets[selectedPresetIndex];

        if (!preset) return;

        if (preset.id === activePresetId && !isEdited(preset) && !isLampBehind(preset)) return;

        savePreset(preset, true);
    };

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_DIMMER, () => {
        if (!canOpenWidget()) return;

        roomSession.requestMoodlightSettings();
    });

    useOctaneEvent<RoomSessionDimmerPresetsEvent>(RoomSessionDimmerPresetsEvent.ROOM_DIMMER_PRESETS, (event) => {
        const presets: DimmerFurnitureWidgetPresetItem[] = [];

        let i = 0;

        while (i < event.presetCount) {
            const preset = event.getPreset(i);

            if (preset) presets.push(new DimmerFurnitureWidgetPresetItem(preset.id, preset.type, preset.color, preset.brightness, preset.keepLights ?? false));

            i++;
        }

        setPresets(presets);

        if (isOpen || !presets.length) return;

        setIsOpen(true);
        showPreset(presets[event.selectedPresetId - 1] ?? presets[0]);
    });

    useOctaneEvent<RoomEngineDimmerStateEvent>(RoomEngineDimmerStateEvent.ROOM_COLOR, (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        setLastDimmerState(dimmerState);
        setDimmerState(event.state);
        setActivePresetId(event.presetId);
        setEffectId(event.effectId);
        setColor(event.color);
        setBrightness(event.brightness);
        setKeepLights(event.keepLights ?? false);

        if (isOpen) return;

        setSelectedPresetId(event.presetId);
        setSelectedEffectId(event.effectId);
        setSelectedColor(event.color);
        setSelectedBrightness(event.brightness);
        setSelectedKeepLights(event.keepLights ?? false);
    });

    useEffect(() => {
        if (dimmerState === 0 && lastDimmerState === 0) return;

        if (dimmerState === 0) {
            FurnitureDimmerUtilities.previewDimmer(color, brightness, effectId === 2, keepLights);

            return;
        }

        FurnitureDimmerUtilities.previewDimmer(selectedColor, selectedBrightness, selectedEffectId === 2, selectedKeepLights);
    }, [dimmerState, lastDimmerState, color, brightness, effectId, keepLights, selectedColor, selectedBrightness, selectedEffectId, selectedKeepLights]);

    return {
        isOpen,
        closeWidget: () => setIsOpen(false),
        presets,
        selectedPresetId,
        dimmerState,
        lastDimmerState,
        effectId,
        color,
        brightness,
        selectedEffectId,
        setSelectedEffectId,
        selectedColor,
        setSelectedColor,
        selectedBrightness,
        setSelectedBrightness,
        keepLights,
        selectedKeepLights,
        setSelectedKeepLights,
        selectPresetId,
        applyChanges
    };
};

export const useFurnitureDimmerWidget = useFurnitureDimmerWidgetState;
