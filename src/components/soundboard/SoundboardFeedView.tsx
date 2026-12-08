import { FC, useEffect } from 'react';
import { FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { useSoundboard, useUserDataSnapshot } from '../../hooks';
import { SOUNDBOARD_FEED_DURATION_MS, SoundboardFeedEntry, useSoundboardFeedStore } from '../../hooks/soundboard/soundboardFeedStore';
import { BaseButton } from '../../common/BaseButton';
import { Hint } from '../../common/Tooltip';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

const SOUND_MARK = '\u0000';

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

    // The sound's name is set apart in bold, so the text is split where the key puts it.
    const [before = '', after = ''] = LocalizeText('soundboard.feed.played', ['sound'], [SOUND_MARK]).split(SOUND_MARK);
    const silenceLabel = LocalizeText('soundboard.feed.silence', ['user'], [entry.username]);

    return (
        <NativeTextTree>
        <div className="soundboard-pill" role="status" onClick={() => dismiss(entry.key)}>
            <span aria-hidden="true" className="soundboard-pill__badge">
                <span className="soundboard-pill__dot">
                    <FaVolumeUp />
                </span>
            </span>
            <span className="soundboard-pill__body">
                {/* One line of running text: the name and the sound stay inline, so it can never break letter by letter. */}
                <span className="soundboard-pill__line">
                    <strong>{entry.username}</strong> {before}
                    <strong>{entry.soundName}</strong>
                    {after}
                </span>
                {entry.count > 1 && <span className="soundboard-pill__count">{`×${entry.count}`}</span>}
                {canSilence && (
                    <Hint content={silenceLabel}>
                        <BaseButton
                            type="button"
                            className="soundboard-pill__silence"
                            aria-label={silenceLabel}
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
            </span>
            <span key={entry.count} aria-hidden="true" className="soundboard-pill__timer" style={{ animationDuration: `${SOUNDBOARD_FEED_DURATION_MS}ms` }} />
        </div>
        </NativeTextTree>
    );
};

/** Who played what, as one-line pills at the top of the notification stack instead of in room chat. */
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
