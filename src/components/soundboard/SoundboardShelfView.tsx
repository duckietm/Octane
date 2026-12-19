import type { FC } from 'react';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import type { DisplaySoundboardSound } from '../../hooks/soundboard/soundboardPresentation';
import { SOUNDBOARD_TONE_CLASSES } from './SoundboardPadView';

interface SoundboardShelfViewProps {
    label: string;
    sounds: DisplaySoundboardSound[];
    disabled: boolean;
    playingSoundId?: number | null;
    padCooldowns?: Record<number, number>;
    onPlay: (sound: DisplaySoundboardSound) => void;
}

/** A short row of round buttons above the list: the pads a player reaches for most. */
export const SoundboardShelfView: FC<SoundboardShelfViewProps> = ({ label, sounds, disabled, playingSoundId = null, padCooldowns = {}, onPlay }) => (
    <NativeTextTree>
        <div className="soundboard-shelf" data-testid="soundboard-shelf">
            <span className="soundboard-shelf__label">{label}</span>
            <div className="soundboard-shelf__row">
                {sounds.map((sound) => (
                    <Hint key={sound.id} content={sound.name}>
                        <BaseButton
                            type="button"
                            aria-label={sound.name}
                            aria-disabled={disabled || !!padCooldowns[sound.id]}
                            data-playing={sound.id === playingSoundId || undefined}
                            onClick={() => !disabled && !padCooldowns[sound.id] && onPlay(sound)}
                            className={`soundboard-shelf__button ${SOUNDBOARD_TONE_CLASSES[sound.tone]}`}
                        >
                            {padCooldowns[sound.id] ? `${padCooldowns[sound.id]}` : '♪'}
                        </BaseButton>
                    </Hint>
                ))}
            </div>
        </div>
    </NativeTextTree>
);
