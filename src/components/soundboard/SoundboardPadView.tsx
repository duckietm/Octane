import { FC, MouseEvent } from 'react';
import { DisplaySoundboardSound, SoundboardTone } from '../../hooks/soundboard/soundboardPresentation';
import { BaseButton } from '../../common/BaseButton';
import { Hint } from '../../common/Tooltip';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

interface SoundboardPadViewProps {
    sound: DisplaySoundboardSound;
    disabled: boolean;
    onPlay: (sound: DisplaySoundboardSound) => void;
    hotkey?: string;
    favorite?: boolean;
    playing?: boolean;
    /** Seconds left before this pad may be played again; shown in place of its key. */
    cooldownSeconds?: number;
    onToggleFavorite?: (sound: DisplaySoundboardSound) => void;
}

export const SOUNDBOARD_TONE_CLASSES: Record<SoundboardTone, string> = {
    blue: 'border-[#286889] bg-[#3d8fba] hover:bg-[#347da3]',
    green: 'border-[#327143] bg-[#4da462] hover:bg-[#438e56]',
    gold: 'border-[#8b681f] bg-[#d4a43b] hover:bg-[#bc9033]',
    purple: 'border-[#62438a] bg-[#8d65ba] hover:bg-[#7b58a4]'
};

/** The tone icon of a pad: a note, or the bars of a sound that is playing right now. */
export const SoundboardPadIcon: FC<{ tone: SoundboardTone; playing?: boolean; className?: string }> = ({ tone, playing = false, className = '' }) => (
    <NativeTextTree>
        <span aria-hidden="true" className={`soundboard-pad__icon ${SOUNDBOARD_TONE_CLASSES[tone]} ${className}`}>
            {playing ? (
                <span className="soundboard-bars">
                    <i />
                    <i />
                    <i />
                </span>
            ) : (
                '♪'
            )}
        </span>
    </NativeTextTree>
);

export const SoundboardPadView: FC<SoundboardPadViewProps> = ({ sound, disabled, onPlay, hotkey, favorite = false, playing = false, cooldownSeconds = 0, onToggleFavorite }) => {
    const toggleFavorite = (event: MouseEvent) => {
        if (!onToggleFavorite) return;

        event.preventDefault();
        onToggleFavorite(sound);
    };

    return (
        <NativeTextTree>
            <Hint content={sound.name}><BaseButton
                type="button"
                aria-label={sound.name}
                aria-disabled={disabled}
                data-tone={sound.tone}
                data-favorite={favorite || undefined}
                data-playing={playing || undefined}
                onClick={() => !disabled && onPlay(sound)}
                onContextMenu={toggleFavorite}
                className="soundboard-pad"
            >
                <SoundboardPadIcon tone={sound.tone} playing={playing} />
                <span className="soundboard-pad__name">{sound.name}</span>
                {favorite && <span aria-hidden="true" className="soundboard-pad__star">★</span>}
                {cooldownSeconds > 0 ? (
                    <span className="soundboard-pad__key" data-testid="soundboard-pad-cooldown">
                        {cooldownSeconds}s
                    </span>
                ) : (
                    hotkey && <span aria-hidden="true" className="soundboard-pad__key">{hotkey}</span>
                )}
            </BaseButton></Hint>
        </NativeTextTree>
    );
};
