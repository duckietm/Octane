import { useCallback, useEffect, useRef } from 'react';
import { DispatchUiEvent } from '../../api';
import { SoundboardVolumeRequestEvent } from '../../events';
import { useSoundVolumesSnapshot } from '../session/useSessionSnapshots';

const clampPercent = (value: number): number => Math.max(0, Math.min(100, Math.round(Number.isFinite(value) ? value : 0)));

/**
 * The soundboard volume as a percentage, and a way to change it from the panel. The change goes through the settings
 * window (SoundboardVolumeRequestEvent), which owns the settings object the sound manager reads and saves the value on
 * the server, so both places always show the same level. Mute remembers the level it replaced.
 */
export const useSoundboardVolume = () => {
    const volume = clampPercent(useSoundVolumesSnapshot().soundboard * 100);
    const restoreRef = useRef(volume > 0 ? volume : 80);

    useEffect(() => {
        if (volume > 0) restoreRef.current = volume;
    }, [volume]);

    const setVolume = useCallback((value: number, commit: boolean) => {
        DispatchUiEvent(new SoundboardVolumeRequestEvent(clampPercent(value), commit));
    }, []);

    const toggleMute = useCallback(() => {
        DispatchUiEvent(new SoundboardVolumeRequestEvent(volume > 0 ? 0 : restoreRef.current, true));
    }, [volume]);

    return { volume, muted: volume === 0, setVolume, toggleMute };
};
