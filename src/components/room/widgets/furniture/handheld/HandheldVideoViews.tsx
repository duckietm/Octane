import type { FC, KeyboardEvent, ReactNode } from 'react';
import { FaStepBackward, FaStepForward } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../../common/ToggleButton';
import { HandheldFurniButton, HandheldFurniSheet } from './HandheldFurniWidgetParts';

/* ---------------------------------------------------------------- YouTube */

export interface HandheldYoutubePlaylist {
    video: string;
    title: string;
}

export interface HandheldYoutubeDisplayViewProps {
    /** Whether this player may choose what the screen shows. */
    hasControl: boolean;
    /** Whether a playlist is on: without one there is nothing to go back or forward in. */
    hasPlaylist: boolean;
    /** The desktop's own player element (same props and player API), drawn as wide as the screen. */
    player: ReactNode;
    playlists: HandheldYoutubePlaylist[];
    selectedVideo: string;
    onPrevious: () => void;
    onNext: () => void;
    onSelect: (video: string) => void;
    onClose: () => void;
}

/**
 * A YouTube screen on a phone: a sheet with the video as wide as the screen (beside the playlists on its side), the
 * playlists as 44 px rows with the one playing marked, and previous / next in the bar at the bottom.
 */
export const HandheldYoutubeDisplayView: FC<HandheldYoutubeDisplayViewProps> = ({
    hasControl,
    hasPlaylist,
    player,
    playlists,
    selectedVideo,
    onPrevious,
    onNext,
    onSelect,
    onClose
}) => (
    <NativeTextTree>
        <HandheldFurniSheet
            bar={
                hasControl && (
                    <>
                        <HandheldFurniButton
                            aria-label={localizeWithFallback('octane.handheld.furni_widgets.previous', 'Previous')}
                            disabled={!hasPlaylist}
                            onClick={onPrevious}
                        >
                            <FaStepBackward aria-hidden="true" />
                            <span>{localizeWithFallback('octane.handheld.furni_widgets.previous', 'Previous')}</span>
                        </HandheldFurniButton>
                        <HandheldFurniButton
                            aria-label={localizeWithFallback('octane.handheld.furni_widgets.next', 'Next')}
                            disabled={!hasPlaylist}
                            tone="primary"
                            onClick={onNext}
                        >
                            <span>{localizeWithFallback('octane.handheld.furni_widgets.next', 'Next')}</span>
                            <FaStepForward aria-hidden="true" />
                        </HandheldFurniButton>
                    </>
                )
            }
            icon="icon-youtube"
            sheet="youtube"
            title={LocalizeText('catalog.page.youtube_tvs')}
            uniqueKey="youtube-tv"
            onClose={onClose}
        >
            <div className="octane-handheld-fw-video">
                <div className="octane-handheld-fw-video__screen">
                    {player ?? <span className="octane-handheld-fw-video__empty">{LocalizeText('widget.furni.video_viewer.no_videos')}</span>}
                </div>
                <section className="octane-handheld-fw-video__list">
                    <h3 className="octane-handheld-fw-sheet__heading">{LocalizeText('widget.furni.video_viewer.playlists')}</h3>
                    {playlists.map((entry, index) => (
                        <ToggleButton
                            // biome-ignore lint/suspicious/noArrayIndexKey: one playlist can be listed twice for a screen, at two orders
                            key={`${entry.video}:${index}`}
                            className="octane-handheld-fw-video__row"
                            disabled={!hasControl}
                            pressed={entry.video === selectedVideo}
                            onPressedChange={() => onSelect(entry.video)}
                        >
                            <span aria-hidden="true" className="octane-handheld-fw-video__row-mark" />
                            <span className="octane-handheld-fw-video__row-title">{entry.title}</span>
                        </ToggleButton>
                    ))}
                </section>
            </div>
        </HandheldFurniSheet>
    </NativeTextTree>
);

/* ---------------------------------------------------------------- Vimeo */

export interface HandheldVimeoDisplayViewProps {
    title: string;
    /** The desktop's own player frame (same URL, sandbox and permissions), or null when there is no video. */
    player: ReactNode;
    draft: string;
    hasVideo: boolean;
    canEdit: boolean;
    onDraft: (value: string) => void;
    onCommit: () => void;
    onClose: () => void;
}

/**
 * A Vimeo screen on a phone: a sheet with the video as wide as the screen (beside the id field on its side) and the
 * video id under it as a 16 px field for whoever may change it, saved on Enter or when the field is left, as on the desktop.
 */
export const HandheldVimeoDisplayView: FC<HandheldVimeoDisplayViewProps> = ({ title, player, draft, hasVideo, canEdit, onDraft, onCommit, onClose }) => {
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') onCommit();
    };

    return (
        <NativeTextTree>
            <HandheldFurniSheet icon="icon-youtube" sheet="vimeo" title={title} uniqueKey="vimeo-viewer" onClose={onClose}>
                <div className="octane-handheld-fw-video">
                    <div className="octane-handheld-fw-video__screen is-wide">
                        {player ?? (
                            <span className="octane-handheld-fw-video__empty">
                                {localizeWithFallback('widget.furni.video_viewer.no_videos', 'No videos available.')}
                            </span>
                        )}
                    </div>
                    <section className="octane-handheld-fw-video__list">
                        <label className="octane-handheld-fw-sheet__field">
                            <span className="octane-handheld-fw-sheet__heading">{localizeWithFallback('octane.room.video_id', 'Video id:')}</span>
                            <input
                                aria-label={localizeWithFallback('octane.room.video_id_2', 'Video id')}
                                className="octane-handheld-fw-sheet__input"
                                disabled={!canEdit}
                                enterKeyHint="done"
                                inputMode="numeric"
                                placeholder={hasVideo ? '' : localizeWithFallback('octane.room.no_configured_video_id', 'No configured video id')}
                                type="text"
                                value={draft}
                                onBlur={onCommit}
                                onChange={(event) => onDraft(event.target.value)}
                                onKeyDown={onKeyDown}
                            />
                        </label>
                    </section>
                </div>
            </HandheldFurniSheet>
        </NativeTextTree>
    );
};
