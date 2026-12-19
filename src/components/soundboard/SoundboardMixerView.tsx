import { Slider } from '@base-ui/react/slider';
import type { FC } from 'react';
import { FaStop, FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';

export interface SoundboardMixerViewProps {
    volume: number;
    onVolume: (value: number, commit: boolean) => void;
    onToggleMute: () => void;
    onStop: () => void;
}

/** The strip at the bottom of the soundboard: mute, the soundboard volume (the same one as in the settings) and stop. */
export const SoundboardMixerView: FC<SoundboardMixerViewProps> = ({ volume, onVolume, onToggleMute, onStop }) => {
    const muted = volume === 0;
    const volumeLabel = LocalizeText('soundboard.volume');

    return (
        <NativeTextTree>
            <div className="soundboard-mixer" data-testid="soundboard-mixer">
                <Hint content={LocalizeText(muted ? 'soundboard.volume.unmute' : 'soundboard.volume.mute')}>
                    <BaseButton
                        type="button"
                        className="soundboard-mixer__mute"
                        aria-label={LocalizeText(muted ? 'soundboard.volume.unmute' : 'soundboard.volume.mute')}
                        aria-pressed={muted}
                        onClick={onToggleMute}
                    >
                        {muted ? <FaVolumeMute aria-hidden="true" /> : <FaVolumeUp aria-hidden="true" />}
                    </BaseButton>
                </Hint>
                <Slider.Root
                    className="soundboard-mixer__slider"
                    max={100}
                    min={0}
                    step={1}
                    value={volume}
                    onValueChange={(next) => onVolume(next as number, false)}
                    onValueCommitted={(next) => onVolume(next as number, true)}
                >
                    <Slider.Control className="soundboard-mixer__control">
                        <Slider.Track className="soundboard-mixer__track">
                            <Slider.Indicator className="soundboard-mixer__fill" />
                        </Slider.Track>
                        <Slider.Thumb aria-label={volumeLabel} className="soundboard-mixer__thumb" index={0} />
                    </Slider.Control>
                </Slider.Root>
                <span className="soundboard-mixer__value" aria-hidden="true">{`${volume}%`}</span>
                <Hint content={LocalizeText('soundboard.stop')}>
                    <BaseButton type="button" className="soundboard-mixer__stop" aria-label={LocalizeText('soundboard.stop')} onClick={onStop}>
                        <FaStop aria-hidden="true" />
                    </BaseButton>
                </Hint>
            </div>
        </NativeTextTree>
    );
};
