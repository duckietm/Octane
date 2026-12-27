import { type FC, type ReactNode, useState } from 'react';
import { FaMinus, FaPause, FaPlay, FaPlus } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../../common/ToggleButton';
import { useHandheldLayout } from '../../../../../hooks/handheld/useHandheldLayout';
import { HandheldFurniButton, HandheldFurniSheet } from './HandheldFurniWidgetParts';

type PlaylistPane = 'music' | 'playlist';

export interface HandheldPlaylistEditorViewProps {
    /** DiskInventoryView (it keeps its own preview), drawn as its phone twin. */
    music: ReactNode;
    /** SongPlaylistView (it keeps its own selection), drawn as its phone twin. */
    playlist: ReactNode;
    playlistCount: number;
    onClose: () => void;
}

/**
 * The jukebox playlist editor on a phone: a sheet whose two halves, my music and the playlist, are tabs upright and
 * side by side on its side. Both stay mounted, so a song being previewed keeps playing while the playlist is open.
 */
export const HandheldPlaylistEditorView: FC<HandheldPlaylistEditorViewProps> = ({ music, playlist, playlistCount, onClose }) => {
    const { orientation } = useHandheldLayout();
    const [pane, setPane] = useState<PlaylistPane>('music');
    const split = orientation === 'landscape';

    return (
        <NativeTextTree>
            <HandheldFurniSheet
                activeTab={split ? null : pane}
                icon="icon-soundboard"
                sheet="playlist"
                tabs={
                    split
                        ? undefined
                        : [
                              { id: 'music', label: LocalizeText('playlist.editor.my.music') },
                              { id: 'playlist', label: LocalizeText('playlist.editor.playlist'), count: playlistCount }
                          ]
                }
                title={LocalizeText('playlist.editor.title')}
                uniqueKey="playlist-editor"
                onClose={onClose}
                onTab={(id) => setPane(id as PlaylistPane)}
            >
                <div className="octane-handheld-fw-playlist" data-split={split || undefined}>
                    <section className="octane-handheld-fw-playlist__pane" hidden={!split && pane !== 'music'}>
                        {split && <h3 className="octane-handheld-fw-sheet__heading">{LocalizeText('playlist.editor.my.music')}</h3>}
                        {music}
                    </section>
                    <section className="octane-handheld-fw-playlist__pane" hidden={!split && pane !== 'playlist'}>
                        {split && <h3 className="octane-handheld-fw-sheet__heading">{LocalizeText('playlist.editor.playlist')}</h3>}
                        {playlist}
                    </section>
                </div>
            </HandheldFurniSheet>
        </NativeTextTree>
    );
};

export interface HandheldDiskEntry {
    /** The row's place in the disk inventory. */
    index: number;
    diskId: number;
    songId: number;
    name: string;
    colour: string;
}

export interface HandheldDiskInventoryViewProps {
    disks: HandheldDiskEntry[];
    previewSongId: number;
    /** The song being listened to, or null. */
    preview: { name: string; creator: string } | null;
    showGetMore: boolean;
    onPreview: (songId: number) => void;
    onStopPreview: () => void;
    onAdd: (diskId: number) => void;
    onOpenCatalogue: () => void;
    onCompose: () => void;
}

/** My music on a phone: every song disk as a row with listen and add-to-playlist keys, the ways to get more under it. */
export const HandheldDiskInventoryView: FC<HandheldDiskInventoryViewProps> = ({
    disks,
    previewSongId,
    preview,
    showGetMore,
    onPreview,
    onStopPreview,
    onAdd,
    onOpenCatalogue,
    onCompose
}) => {
    const listen = localizeWithFallback('octane.handheld.furni_widgets.listen', 'Listen');
    const add = localizeWithFallback('octane.handheld.furni_widgets.add_to_playlist', 'Add to playlist');

    return (
        <>
            <ul className="octane-handheld-fw-playlist__list">
                {disks.map((disk) => (
                    <li key={disk.index} className="octane-handheld-fw-playlist__song" data-playing={previewSongId === disk.songId || undefined}>
                        <span aria-hidden="true" className="octane-handheld-fw-playlist__disk" style={{ backgroundColor: disk.colour }} />
                        <span className="octane-handheld-fw-playlist__name">{disk.name}</span>
                        <ToggleButton
                            aria-label={`${listen}: ${disk.name}`}
                            className="octane-handheld-fw-playlist__key"
                            pressed={previewSongId === disk.songId}
                            onPressedChange={() => onPreview(disk.songId)}
                        >
                            {previewSongId === disk.songId ? <FaPause aria-hidden="true" /> : <FaPlay aria-hidden="true" />}
                        </ToggleButton>
                        <BaseButton
                            aria-label={`${add}: ${disk.name}`}
                            className="octane-handheld-fw-playlist__key"
                            data-tone="primary"
                            onClick={() => onAdd(disk.diskId)}
                        >
                            <FaPlus aria-hidden="true" />
                        </BaseButton>
                    </li>
                ))}
            </ul>
            {preview ? (
                <div className="octane-handheld-fw-playlist__now">
                    <div className="octane-handheld-fw-playlist__now-text">
                        <span className="octane-handheld-fw-sheet__hint">{LocalizeText('playlist.editor.text.preview.playing.for.you')}</span>
                        <span className="octane-handheld-fw-playlist__name">{preview.creator ? `${preview.name} - ${preview.creator}` : preview.name}</span>
                    </div>
                    <HandheldFurniButton tone="danger" onClick={onStopPreview}>
                        {LocalizeText('playlist.editor.button.preview.stop')}
                    </HandheldFurniButton>
                </div>
            ) : (
                <div className="octane-handheld-fw-playlist__more">
                    {showGetMore && (
                        <>
                            <h4 className="octane-handheld-fw-sheet__heading">{LocalizeText('playlist.editor.text.get.more.music')}</h4>
                            {!disks.length && (
                                <p className="octane-handheld-fw-sheet__text">{LocalizeText('playlist.editor.text.you.have.no.songdisks.available')}</p>
                            )}
                            <p className="octane-handheld-fw-sheet__hint">{LocalizeText('playlist.editor.text.you.can.buy.some.from.the.catalogue')}</p>
                        </>
                    )}
                    <div className="octane-handheld-fw-sheet__row">
                        {showGetMore && (
                            <HandheldFurniButton onClick={onOpenCatalogue}>{LocalizeText('playlist.editor.button.open.catalogue')}</HandheldFurniButton>
                        )}
                        <HandheldFurniButton onClick={onCompose}>{localizeWithFallback('trax.editor.open', 'Compose your own music')}</HandheldFurniButton>
                    </div>
                </div>
            )}
        </>
    );
};

export interface HandheldSongEntry {
    name: string;
    creator: string;
    colour: string;
}

export interface HandheldSongPlaylistViewProps {
    songs: HandheldSongEntry[];
    /** The song the next "play" starts from (the desktop's selection), or -1. */
    selectedIndex: number;
    currentPlayingIndex: number;
    onSelect: (index: number) => void;
    onRemove: (index: number) => void;
    onPlayPause: () => void;
}

/** The playlist on a phone: each song a row (a tap marks where play starts) with its remove key, play / pause pinned below. */
export const HandheldSongPlaylistView: FC<HandheldSongPlaylistViewProps> = ({ songs, selectedIndex, currentPlayingIndex, onSelect, onRemove, onPlayPause }) => {
    const remove = localizeWithFallback('octane.handheld.furni_widgets.remove_from_playlist', 'Remove from playlist');
    const playing = currentPlayingIndex !== -1 ? songs[currentPlayingIndex] : null;

    return (
        <>
            {!songs.length ? (
                <div className="octane-handheld-fw-playlist__empty">
                    <h4 className="octane-handheld-fw-sheet__heading">{LocalizeText('playlist.editor.add.songs.to.your.playlist')}</h4>
                    <p className="octane-handheld-fw-sheet__hint">{LocalizeText('playlist.editor.text.click.song.to.choose.click.again.to.move')}</p>
                </div>
            ) : (
                <ul className="octane-handheld-fw-playlist__list">
                    {songs.map((song, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a playlist slot is addressed by its position and the same song can be queued twice
                        <li key={index} className="octane-handheld-fw-playlist__song" data-playing={currentPlayingIndex === index || undefined}>
                            <ToggleButton
                                aria-label={song.name}
                                className="octane-handheld-fw-playlist__pick"
                                pressed={selectedIndex === index}
                                onPressedChange={() => onSelect(index)}
                            >
                                <span aria-hidden="true" className="octane-handheld-fw-playlist__disk" style={{ backgroundColor: song.colour }} />
                                <span className="octane-handheld-fw-playlist__label">
                                    <span className="octane-handheld-fw-playlist__name">{song.name}</span>
                                    {!!song.creator && <span className="octane-handheld-fw-playlist__creator">{song.creator}</span>}
                                </span>
                            </ToggleButton>
                            <BaseButton
                                aria-label={`${remove}: ${song.name}`}
                                className="octane-handheld-fw-playlist__key"
                                data-tone="danger"
                                onClick={() => onRemove(index)}
                            >
                                <FaMinus aria-hidden="true" />
                            </BaseButton>
                        </li>
                    ))}
                </ul>
            )}
            {!!songs.length && (
                <div className="octane-handheld-fw-playlist__now">
                    {playing && (
                        <div className="octane-handheld-fw-playlist__now-text">
                            <span className="octane-handheld-fw-sheet__hint">{LocalizeText('playlist.editor.text.now.playing.in.your.room')}</span>
                            <span className="octane-handheld-fw-playlist__name">{`${playing.name} - ${playing.creator}`}</span>
                        </div>
                    )}
                    <HandheldFurniButton tone={playing ? 'danger' : 'primary'} onClick={onPlayPause}>
                        {playing ? <FaPause aria-hidden="true" /> : <FaPlay aria-hidden="true" />}
                        <span>
                            {playing ? localizeWithFallback('octane.handheld.furni_widgets.pause', 'Pause') : LocalizeText('playlist.editor.button.play.now')}
                        </span>
                    </HandheldFurniButton>
                </div>
            )}
        </>
    );
};
