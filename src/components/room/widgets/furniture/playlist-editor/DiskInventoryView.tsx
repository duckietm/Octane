import { CreateLinkEvent, GetSoundManager, type IAdvancedMap, MusicPriorities, NowPlayingEvent } from '@octane/renderer';
import { type FC, type MouseEvent, useCallback, useEffect, useState } from 'react';
import { CatalogPageName, GetConfigurationValue, GetDiskColor, LocalizeText, localizeWithFallback } from '../../../../../api';
import { AutoGrid, Button, Flex, LayoutGridItem, Text } from '../../../../../common';
import { BaseButton } from '../../../../../common/BaseButton';
import { prefetchOnIntent } from '../../../../../common/lazyPanel';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useOctaneEvent } from '../../../../../hooks/events';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { prefetchTraxEditor } from '../../../../trax-editor/traxEditorPanelLoader';
import { HandheldDiskInventoryView } from '../handheld/HandheldPlaylistEditorView';

/** With more discs than this, the box about finding more music makes room for them. */
const GET_MORE_MUSIC_MAX_DISCS = 6;

export interface DiskInventoryViewProps {
    diskInventory: IAdvancedMap<number, number>;
    addToPlaylist: (diskId: number, slotNumber: number) => void;
    /** False once a song of the playlist is selected: only one side of the window holds a selection. */
    isActive: boolean;
    onActivate: () => void;
}

export const DiskInventoryView: FC<DiskInventoryViewProps> = (props) => {
    const { diskInventory = null, addToPlaylist = null, isActive = true, onActivate = null } = props;
    const [storedSelection, setSelectedItem] = useState<number>(-1);
    const [previewSongId, setPreviewSongId] = useState<number>(-1);
    const selectedItem = isActive ? storedSelection : -1;

    const previewSong = useCallback((event: MouseEvent, songId: number) => {
        event.stopPropagation();

        setPreviewSongId((prevValue) => (prevValue === songId ? -1 : songId));
    }, []);

    const addSong = useCallback(
        (diskId: number) => {
            setPreviewSongId(-1);
            setSelectedItem(-1);

            addToPlaylist(diskId, GetSoundManager().musicController?.getRoomItemPlaylist()?.length);
        },
        [addToPlaylist]
    );

    const selectDisk = (index: number) => {
        setPreviewSongId(-1);
        setSelectedItem(selectedItem === index ? -1 : index);
        onActivate?.();
    };

    useOctaneEvent<NowPlayingEvent>(NowPlayingEvent.NPW_USER_STOP_SONG, (event) => {
        setPreviewSongId((prevValue) => (prevValue === event.id ? -1 : prevValue));
    });

    const openCatalogPage = () => {
        CreateLinkEvent(`catalog/open/${CatalogPageName.TRAX_SONGS}`);
    };

    const isHandheld = useIsHandheld();

    useEffect(() => {
        if (previewSongId === -1) return;

        GetSoundManager().musicController?.playSong(previewSongId, MusicPriorities.PRIORITY_SONG_PLAY, 0, 0, 0, 0);

        return () => {
            GetSoundManager().musicController?.stop(MusicPriorities.PRIORITY_SONG_PLAY);
        };
    }, [previewSongId]);

    useEffect(() => {
        return () => setPreviewSongId(-1);
    }, []);

    const previewInfo = previewSongId !== -1 ? GetSoundManager().musicController?.getSongInfo(previewSongId) : null;
    const preview = previewSongId !== -1 ? { name: previewInfo?.name ?? '', creator: previewInfo?.creator ?? '' } : null;
    const showGetMore = !preview && (diskInventory?.getKeys().length ?? 0) <= GET_MORE_MUSIC_MAX_DISCS;

    if (isHandheld) {
        const disks = diskInventory
            ? diskInventory.getKeys().map((_key, index) => {
                  const songId = diskInventory.getWithIndex(index);
                  const songInfo = GetSoundManager().musicController?.getSongInfo(songId);

                  return { index, diskId: diskInventory.getKey(index), songId, name: songInfo?.name ?? '', colour: GetDiskColor(songInfo?.songData) };
              })
            : [];

        return (
            <HandheldDiskInventoryView
                disks={disks}
                preview={preview}
                previewSongId={previewSongId}
                showGetMore={showGetMore}
                onAdd={addSong}
                onCompose={() => CreateLinkEvent('trax-editor/show')}
                onOpenCatalogue={openCatalogPage}
                onPreview={(songId) => setPreviewSongId((prevValue) => (prevValue === songId ? -1 : songId))}
                onStopPreview={() => setPreviewSongId(-1)}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex justify-center py-3 rounded bg-success container-fluid">
                <img alt="" className="my-music" src={`${GetConfigurationValue('image.library.url')}playlist/title_mymusic.gif`} />
                <h2 className="octane-playlist__title ms-4">{LocalizeText('playlist.editor.my.music')}</h2>
            </div>
            <div className="h-full py-2 mt-4 overflow-y-scroll">
                <AutoGrid columnCount={3} columnMinWidth={88} gap={1}>
                    {diskInventory?.getKeys().map((_key, index) => {
                        const diskId = diskInventory.getKey(index);
                        const songId = diskInventory.getWithIndex(index);
                        const songInfo = GetSoundManager().musicController?.getSongInfo(songId);

                        return (
                            <LayoutGridItem
                                component="div"
                                key={diskId}
                                classNames={['text-black']}
                                itemActive={selectedItem === index}
                                onClick={() => selectDisk(index)}
                                onDoubleClick={() => addSong(diskId)}
                            >
                                <div className="shrink-0 disk-image -mb-2" style={{ backgroundColor: GetDiskColor(songInfo?.songData) }}></div>
                                <Text fullWidth truncate className="octane-playlist__song text-center">
                                    {songInfo?.name}
                                </Text>
                                {selectedItem === index && (
                                    <Flex
                                        alignItems="center"
                                        className="bottom-0 p-1 mb-1 rounded bg-secondary"
                                        gap={2}
                                        justifyContent="center"
                                        position="absolute"
                                        onDoubleClick={(event) => event.stopPropagation()}
                                    >
                                        <Button variant="light" onClick={(event) => previewSong(event, songId)}>
                                            <div className={previewSongId === songId ? 'pause-btn' : 'preview-song'} />
                                        </Button>
                                        <Button
                                            variant="light"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                addSong(diskId);
                                            }}
                                        >
                                            <div className="move-disk" />
                                        </Button>
                                    </Flex>
                                )}
                            </LayoutGridItem>
                        );
                    })}
                </AutoGrid>
            </div>
            {preview && (
                <>
                    <div className="p-1 text-black playlist-bottom playlist-preview">
                        <h5 className="octane-playlist__subtitle">{LocalizeText('playlist.editor.text.preview.playing.for.you')}</h5>
                        <div className="octane-playlist__song truncate">{preview.name}</div>
                        <div className="octane-playlist__creator truncate">{preview.creator}</div>
                        <BaseButton className="btn btn-primary btn-sm" onClick={() => setPreviewSongId(-1)}>
                            {LocalizeText('playlist.editor.button.preview.stop')}
                        </BaseButton>
                    </div>
                    <img alt="" className="get-more" src={`${GetConfigurationValue('image.library.url')}playlist/background_preview_playing.gif`} />
                </>
            )}
            {!preview && (
                <div className="p-1 text-black playlist-bottom">
                    {showGetMore && (
                        <>
                            <h5 className="octane-playlist__subtitle">{LocalizeText('playlist.editor.text.get.more.music')}</h5>
                            <div>{LocalizeText('playlist.editor.text.you.have.no.songdisks.available')}</div>
                            <div>{LocalizeText('playlist.editor.text.you.can.buy.some.from.the.catalogue')}</div>
                            <BaseButton className="btn btn-primary btn-sm" onClick={() => openCatalogPage()}>
                                {LocalizeText('playlist.editor.button.open.catalogue')}
                            </BaseButton>
                        </>
                    )}
                    <BaseButton
                        className="mt-1 btn btn-primary btn-sm"
                        onClick={() => CreateLinkEvent('trax-editor/show')}
                        {...prefetchOnIntent(prefetchTraxEditor)}
                    >
                        {localizeWithFallback('trax.editor.open', 'Compose your own music')}
                    </BaseButton>
                </div>
            )}
            {showGetMore && <img alt="" className="get-more" src={`${GetConfigurationValue('image.library.url')}playlist/background_get_more_music.gif`} />}
        </NativeTextTree>
    );
};
