import { type FC, useState } from 'react';
import { LocalizeText } from '../../../../../api';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../../common';
import { useFurniturePlaylistEditorWidget } from '../../../../../hooks';
import { DiskInventoryView } from './DiskInventoryView';
import { SongPlaylistView } from './SongPlaylistView';
import '../../../../../css/room/FurniWindowsCAir.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { HandheldPlaylistEditorView } from '../handheld/HandheldPlaylistEditorView';

export const FurniturePlaylistEditorWidgetView: FC = () => {
    const {
        objectId = -1,
        currentPlayingIndex = -1,
        playlist = null,
        diskInventory = null,
        onClose = null,
        togglePlayPause = null,
        removeFromPlaylist = null,
        addToPlaylist = null
    } = useFurniturePlaylistEditorWidget();

    const isHandheld = useIsHandheld();
    const [activeSide, setActiveSide] = useState<'music' | 'playlist'>('music');

    if (objectId === -1) return null;

    if (isHandheld)
        return (
            <HandheldPlaylistEditorView
                music={
                    <DiskInventoryView
                        addToPlaylist={addToPlaylist}
                        diskInventory={diskInventory}
                        isActive={activeSide === 'music'}
                        onActivate={() => setActiveSide('music')}
                    />
                }
                playlist={
                    <SongPlaylistView
                        currentPlayingIndex={currentPlayingIndex}
                        furniId={objectId}
                        isActive={activeSide === 'playlist'}
                        onActivate={() => setActiveSide('playlist')}
                        playlist={playlist}
                        removeFromPlaylist={removeFromPlaylist}
                        togglePlayPause={togglePlayPause}
                    />
                }
                playlistCount={playlist?.length ?? 0}
                onClose={onClose}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                uniqueKey="playlist-editor"
                className="octane-playlist-editor-widget"
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={LocalizeText('playlist.editor.title')} onCloseClick={onClose} />
                <OctaneCardContentView>
                    <div className="playlist-editor-layout flex flex-row gap-1 h-full min-h-0">
                        <div className="playlist-editor-pane is-music relative overflow-hidden h-full rounded flex flex-col min-w-0">
                            <DiskInventoryView
                                addToPlaylist={addToPlaylist}
                                diskInventory={diskInventory}
                                isActive={activeSide === 'music'}
                                onActivate={() => setActiveSide('music')}
                            />
                        </div>
                        <div className="playlist-editor-pane relative overflow-hidden h-full rounded flex flex-col min-w-0">
                            <SongPlaylistView
                                currentPlayingIndex={currentPlayingIndex}
                                furniId={objectId}
                                isActive={activeSide === 'playlist'}
                                onActivate={() => setActiveSide('playlist')}
                                playlist={playlist}
                                removeFromPlaylist={removeFromPlaylist}
                                togglePlayPause={togglePlayPause}
                            />
                        </div>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
