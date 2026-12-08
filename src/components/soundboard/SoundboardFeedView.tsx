import { FC, useEffect } from 'react';
import { FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { useSoundboard, useUserDataSnapshot } from '../../hooks';
import { SOUNDBOARD_FEED_DURATION_MS, SoundboardFeedEntry, useSoundboardFeedStore } from '../../hooks/soundboard/soundboardFeedStore';
import { BaseButton } from '../../common/BaseButton';
import { Hint } from '../../common/Tooltip';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

interface SoundboardFeedItemViewProps {
    entry: SoundboardFeedEntry;
    canSilence: boolean;
    onSilence: (userId: number) => void;
}

export const SoundboardFeedItemView: FC<SoundboardFeedItemViewProps> = ({ entry, canSilence, onSilence }) => {
    const dismiss = useSoundboardFeedStore((state) => state.dismiss);

    useEffect(() => {
        const timer = window.setTimeout(() => dismiss(entry.key), SOUNDBOARD_FEED_DURATION_MS);

        return () => window.clearTimeout(timer);
    }, [dismiss, entry.key, entry.count]);

    return (
        <NativeTextTree>
            <div className="soundboard-feed__item octane-notification-bubble octane-swf-notification-bubble" role="status" onClick={() => dismiss(entry.key)}>
                <FaVolumeUp aria-hidden="true" className="soundboard-feed__icon" />
                {/* Name and sound on their own lines: each is drawn as its own label and needs a width to wrap in. */}
                <div className="soundboard-feed__text">
                    <span className="soundboard-feed__user">{entry.username}</span>
                    <span className="soundboard-feed__sound">{LocalizeText('soundboard.feed.played', ['sound'], [entry.soundName])}</span>
                </div>
                {entry.count > 1 && <span className="soundboard-feed__count">{`×${entry.count}`}</span>}
                {canSilence && (
                    <Hint content={LocalizeText('soundboard.feed.silence', ['user'], [entry.username])}>
                        <BaseButton
                            type="button"
                            className="soundboard-feed__silence"
                            aria-label={LocalizeText('soundboard.feed.silence', ['user'], [entry.username])}
                            onClick={(event) => {
                                event.stopPropagation();
                                onSilence(entry.userId);
                                dismiss(entry.key);
                            }}
                        >
                            <FaVolumeMute aria-hidden="true" />
                        </BaseButton>
                    </Hint>
                )}
                <span key={entry.count} aria-hidden="true" className="soundboard-feed__timer" style={{ animationDuration: `${SOUNDBOARD_FEED_DURATION_MS}ms` }} />
            </div>
        </NativeTextTree>
    );
};

/** Who played what, stacked at the side of the room instead of in room chat. */
export const SoundboardFeedView: FC<{}> = () => {
    const entries = useSoundboardFeedStore((state) => state.entries);
    const { silenceUser } = useSoundboard('silenceUser');
    const { userId: ownUserId } = useUserDataSnapshot();

    if (!entries.length) return null;

    return (
        <div className="soundboard-feed" aria-live="polite">
            {entries.map((entry) => (
                <SoundboardFeedItemView
                    key={entry.key}
                    entry={entry}
                    canSilence={entry.userId > 0 && entry.userId !== ownUserId}
                    onSilence={silenceUser}
                />
            ))}
        </div>
    );
};
