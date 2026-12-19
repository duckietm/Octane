import { type FC, useMemo } from 'react';
import { FaPlay, FaVolumeMute } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { Button } from '../../common/Button';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import type { SoundboardActivityEntry } from '../../hooks/soundboard/soundboardActivityStore';
import type { DisplaySoundboardSound } from '../../hooks/soundboard/soundboardPresentation';

export interface SoundboardActivityViewProps {
    entries: SoundboardActivityEntry[];
    sounds: DisplaySoundboardSound[];
    ownUserId: number;
    silencedUserIds: number[];
    silencedUserNames: Record<number, string>;
    isCoolingDown: boolean;
    onReplay: (sound: DisplaySoundboardSound) => void;
    onSilence: (userId: number, username: string) => void;
    onUnsilence: (userId: number) => void;
    onRestoreAll: () => void;
}

const formatTime = (at: number): string => {
    try {
        return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
        return '';
    }
};

/**
 * Who played what in this room since the player came in, newest first, with the pad to play it again and a way to
 * mute whoever overdoes it; under it the people already muted, each with its own way back.
 */
export const SoundboardActivityView: FC<SoundboardActivityViewProps> = ({
    entries,
    sounds,
    ownUserId,
    silencedUserIds,
    silencedUserNames,
    isCoolingDown,
    onReplay,
    onSilence,
    onUnsilence,
    onRestoreAll
}) => {
    const soundsById = useMemo(() => new Map(sounds.map((sound) => [sound.id, sound])), [sounds]);
    const silenced = useMemo(() => new Set(silencedUserIds), [silencedUserIds]);

    return (
        <NativeTextTree>
            <div className="soundboard-activity" data-testid="soundboard-activity">
                {!entries.length ? (
                    <p className="soundboard-activity__empty">{LocalizeText('soundboard.activity.empty')}</p>
                ) : (
                    <ul className="soundboard-activity__list" aria-label={LocalizeText('soundboard.tab.activity')}>
                        {entries.map((entry) => {
                            const sound = soundsById.get(entry.soundId);
                            const canSilence = entry.userId > 0 && entry.userId !== ownUserId && !silenced.has(entry.userId);

                            return (
                                <li key={entry.key} className="soundboard-activity__row" data-own={entry.userId === ownUserId || undefined}>
                                    <span className="soundboard-activity__time">{formatTime(entry.at)}</span>
                                    <span className="soundboard-activity__text">
                                        <span className="soundboard-activity__user">{entry.username}</span>{' '}
                                        {LocalizeText('soundboard.feed.played', ['sound'], [entry.soundName])}
                                    </span>
                                    {sound && (
                                        <Hint content={LocalizeText('soundboard.activity.replay', ['sound'], [entry.soundName])}>
                                            <BaseButton
                                                type="button"
                                                className="soundboard-activity__action"
                                                aria-label={LocalizeText('soundboard.activity.replay', ['sound'], [entry.soundName])}
                                                aria-disabled={isCoolingDown}
                                                onClick={() => !isCoolingDown && onReplay(sound)}
                                            >
                                                <FaPlay aria-hidden="true" />
                                            </BaseButton>
                                        </Hint>
                                    )}
                                    {canSilence && (
                                        <Hint content={LocalizeText('soundboard.feed.silence', ['user'], [entry.username])}>
                                            <BaseButton
                                                type="button"
                                                className="soundboard-activity__action is-danger"
                                                aria-label={LocalizeText('soundboard.feed.silence', ['user'], [entry.username])}
                                                onClick={() => onSilence(entry.userId, entry.username)}
                                            >
                                                <FaVolumeMute aria-hidden="true" />
                                            </BaseButton>
                                        </Hint>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}

                {!!silencedUserIds.length && (
                    <section className="soundboard-activity__silenced" aria-label={LocalizeText('soundboard.silenced.title')}>
                        <div className="soundboard-activity__silenced-head">
                            <span className="soundboard-section-label">
                                {LocalizeText('soundboard.silenced.count', ['count'], [String(silencedUserIds.length)])}
                            </span>
                            <Button variant="secondary" onClick={onRestoreAll}>
                                {LocalizeText('soundboard.silenced.restore')}
                            </Button>
                        </div>
                        <ul className="soundboard-activity__silenced-list">
                            {silencedUserIds.map((userId) => {
                                const name = silencedUserNames[userId] || `#${userId}`;

                                return (
                                    <li key={userId} className="soundboard-activity__silenced-row">
                                        <FaVolumeMute aria-hidden="true" />
                                        <span className="soundboard-activity__user">{name}</span>
                                        <BaseButton
                                            type="button"
                                            className="soundboard-link"
                                            aria-label={LocalizeText('soundboard.silenced.unmute', ['user'], [name])}
                                            onClick={() => onUnsilence(userId)}
                                        >
                                            {LocalizeText('soundboard.silenced.unmute.short')}
                                        </BaseButton>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}
            </div>
        </NativeTextTree>
    );
};
