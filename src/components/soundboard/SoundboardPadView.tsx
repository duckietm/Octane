import type { FC, MouseEvent } from 'react';
import { FaHeadphones } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import type { DisplaySoundboardSound, SoundboardTone } from '../../hooks/soundboard/soundboardPresentation';
import { formatSoundboardSeconds } from '../../hooks/soundboard/soundboardUi.helpers';

interface SoundboardPadViewProps {
    sound: DisplaySoundboardSound;
    disabled: boolean;
    onPlay: (sound: DisplaySoundboardSound) => void;
    hotkey?: string;
    favorite?: boolean;
    playing?: boolean;
    /** Seconds this pad is still held for the player by its own cooldown; 0 when free. */
    heldSeconds?: number;
    onToggleFavorite?: (sound: DisplaySoundboardSound) => void;
    onPreview?: (sound: DisplaySoundboardSound) => void;
}

export const SOUNDBOARD_TONE_CLASSES: Record<SoundboardTone, string> = {
    blue: 'border-[#286889] bg-[#3d8fba] hover:bg-[#347da3]',
    green: 'border-[#327143] bg-[#4da462] hover:bg-[#438e56]',
    gold: 'border-[#8b681f] bg-[#d4a43b] hover:bg-[#bc9033]',
    purple: 'border-[#62438a] bg-[#8d65ba] hover:bg-[#7b58a4]'
};

/** Three bars that move while a pad's sound is playing. */
export const SoundboardBars: FC = () => (
    <span aria-hidden="true" className="soundboard-bars">
        <i />
        <i />
        <i />
    </span>
);

/**
 * One pad of the launchpad grid: a square key in the pad's tone with its name, the keyboard key that plays it and its
 * star. Right click keeps it among the favourites; the headphones play it for this player only. A pad held by its own
 * cooldown shows the time left instead of playing.
 */
export const SoundboardPadView: FC<SoundboardPadViewProps> = ({
    sound,
    disabled,
    onPlay,
    hotkey,
    favorite = false,
    playing = false,
    heldSeconds = 0,
    onToggleFavorite,
    onPreview
}) => {
    const held = heldSeconds > 0;
    const locked = disabled || held;

    const toggleFavorite = (event: MouseEvent) => {
        if (!onToggleFavorite) return;

        event.preventDefault();
        onToggleFavorite(sound);
    };

    return (
        <NativeTextTree>
            <div
                className="soundboard-pad"
                data-tone={sound.tone}
                data-favorite={favorite || undefined}
                data-playing={playing || undefined}
                data-held={held || undefined}
            >
                <Hint content={sound.name}>
                    <BaseButton
                        type="button"
                        aria-label={
                            held ? `${sound.name}, ${LocalizeText('soundboard.pad.held', ['time'], [formatSoundboardSeconds(heldSeconds)])}` : sound.name
                        }
                        aria-disabled={locked}
                        data-pad-play=""
                        onClick={() => !locked && onPlay(sound)}
                        onContextMenu={toggleFavorite}
                        className="soundboard-pad__play"
                    >
                        <span aria-hidden="true" className="soundboard-pad__face">
                            {playing ? <SoundboardBars /> : <span className="soundboard-pad__note">♪</span>}
                        </span>
                        <span className="soundboard-pad__name">{sound.name}</span>
                        {hotkey && (
                            <span aria-hidden="true" className="soundboard-pad__key">
                                {hotkey}
                            </span>
                        )}
                        {favorite && (
                            <span aria-hidden="true" className="soundboard-pad__star">
                                ★
                            </span>
                        )}
                        {held && (
                            <span aria-hidden="true" className="soundboard-pad__held">
                                {formatSoundboardSeconds(heldSeconds)}
                            </span>
                        )}
                    </BaseButton>
                </Hint>
                {onPreview && (
                    <Hint content={LocalizeText('soundboard.preview')}>
                        <BaseButton
                            type="button"
                            aria-label={LocalizeText('soundboard.preview.sound', ['sound'], [sound.name])}
                            className="soundboard-pad__preview"
                            onClick={() => onPreview(sound)}
                        >
                            <FaHeadphones aria-hidden="true" />
                        </BaseButton>
                    </Hint>
                )}
            </div>
        </NativeTextTree>
    );
};
