import { GetRoomEngine } from '@octane/renderer';
import { GetRoomSession } from '../../octane';

export const FurnitureDimmerUtilities = {
    AVAILABLE_COLORS: [7665141, 21495, 15161822, 15353138, 15923281, 8581961, 0],
    HTML_COLORS: ['#74F5F5', '#0053F7', '#E759DE', '#EA4532', '#F2F851', '#82F349', '#000000'],
    MIN_BRIGHTNESS: 76,
    MAX_BRIGHTNESS: 255,

    savePreset(presetNumber: number, effectTypeId: number, color: number, brightness: number, apply: boolean, keepLights: boolean = false): void {
        GetRoomSession().updateMoodlightData(presetNumber, effectTypeId, color, brightness, apply, keepLights);
    },

    changeState(): void {
        GetRoomSession().toggleMoodlightState();
    },

    previewDimmer(color: number, brightness: number, bgOnly: boolean, keepLights: boolean = false): void {
        GetRoomEngine().updateObjectRoomColor(GetRoomSession().roomId, color, brightness, bgOnly, keepLights);
    },

    scaleBrightness(value: number): number {
        return ~~(
            ((value - FurnitureDimmerUtilities.MIN_BRIGHTNESS) * (100 - 0)) /
                (FurnitureDimmerUtilities.MAX_BRIGHTNESS - FurnitureDimmerUtilities.MIN_BRIGHTNESS) +
            0
        );
    }
};
