import type { ISongInfo } from '@octane/renderer';
import { type FC, type MouseEvent, useState } from 'react';
import { GetConfigurationValue, GetDiskColor, LocalizeText } from '../../../../../api';
import { Button, Text } from '../../../../../common';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { HandheldSongPlaylistView } from '../handheld/HandheldPlaylistEditorView';

export interface SongPlaylistViewProps {
    furniId: number;
    playlist: ISongInfo[];
    currentPlayingIndex: number;
    removeFromPlaylist(slotNumber: number): void;
    togglePlayPause(furniId: number, position: number): void;
    /** False once a disc of the user's own is selected: only one side of the window holds a selection. */
    isActive: boolean;
    onActivate(): void;
}

export const SongPlaylistView: FC<SongPlaylistViewProps> = (props) => {
    const {
        furniId = -1,
        playlist = null,
        currentPlayingIndex = -1,
        removeFromPlaylist = null,
        togglePlayPause = null,
        isActive = true,
        onActivate = null
    } = props;
    const [storedSelection, setSelectedItem] = useState<number>(-1);
    const selectedItem = isActive ? storedSelection : -1;
    const isHandheld = useIsHandheld();

    const selectSong = (index: number) => {
        setSelectedItem(selectedItem === index ? -1 : index);
        onActivate?.();
    };

    const removeSong = (index: number) => {
        setSelectedItem(-1);
        removeFromPlaylist(index);
    };

    const clickDisk = (event: MouseEvent, index: number) => {
        if (selectedItem !== index) return;

        event.stopPropagation();
        removeSong(index);
    };

    const diskClassName = (index: number) => {
        if (selectedItem === index) return 'disk-2 selected-song';

        return currentPlayingIndex === index ? 'disk-2 playing-song' : 'disk-2';
    };

    const playPause = (furniId: number, selectedItem: number) => {
        togglePlayPause(furniId, selectedItem !== -1 ? selectedItem : 0);
    };

    if (isHandheld)
        return (
            <HandheldSongPlaylistView
                currentPlayingIndex={currentPlayingIndex}
                selectedIndex={selectedItem}
                songs={(playlist ?? []).map((songInfo) => ({ name: songInfo.name, creator: songInfo.creator, colour: GetDiskColor(songInfo.songData) }))}
                onPlayPause={() => playPause(furniId, selectedItem)}
                onRemove={removeSong}
                onSelect={selectSong}
            />
        );

    return (
        <NativeTextTree>
            <div className="bg-primary py-3 container-fluid justify-center flex rounded">
                <img alt="" className="playlist-img" src={`${GetConfigurationValue('image.library.url')}playlist/title_playlist.gif`} />
                <h2 className="octane-playlist__title ms-4">{LocalizeText('playlist.editor.playlist')}</h2>
            </div>
            <div className="h-full overflow-y-scroll py-2">
                <div className="flex flex-col gap-2">
                    {playlist?.map((songInfo, index) => {
                        return (
                            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the row holds the disk button, so it cannot be one; that button's click reaches the row and selects it without the pointer
                            <div
                                key={songInfo.diskId}
                                className={
                                    'octane-playlist__song flex gap-1 items-center text-black cursor-pointer ' +
                                    (selectedItem === index ? 'border-2 border-[#5f7f8f] bg-[#d9f0fa] rounded' : 'border-2 border-transparent')
                                }
                                onClick={() => selectSong(index)}
                                onDoubleClick={() => removeSong(index)}
                            >
                                <BaseButton
                                    type="button"
                                    aria-label={songInfo.name}
                                    className={diskClassName(index)}
                                    style={{ backgroundColor: selectedItem === index || currentPlayingIndex === index ? '' : GetDiskColor(songInfo.songData) }}
                                    onClick={(event) => clickDisk(event, index)}
                                    onDoubleClick={(event) => event.stopPropagation()}
                                />
                                <div className="flex flex-col min-w-0">
                                    <span className="truncate">{songInfo.name}</span>
                                    <span className="octane-playlist__creator truncate">{songInfo.creator}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            {(!playlist || playlist.length === 0) && (
                <>
                    <div className="playlist-bottom text-black p-1 ms-12">
                        <h5 className="octane-playlist__subtitle">{LocalizeText('playlist.editor.add.songs.to.your.playlist')}</h5>
                        <div>{LocalizeText('playlist.editor.text.click.song.to.choose.click.again.to.move')}</div>
                    </div>
                    <img alt="" className="add-songs" src={`${GetConfigurationValue('image.library.url')}playlist/background_add_songs.gif`} />
                </>
            )}
            {playlist && playlist.length > 0 && (
                <>
                    {currentPlayingIndex === -1 && (
                        <Button size="lg" variant="success" onClick={() => playPause(furniId, selectedItem)}>
                            {LocalizeText('playlist.editor.button.play.now')}
                        </Button>
                    )}
                    {currentPlayingIndex !== -1 && (
                        <div className="flex gap-1">
                            <Button variant="danger" onClick={() => playPause(furniId, selectedItem)}>
                                <div className="pause-song" />
                            </Button>
                            <div className="flex flex-col">
                                <Text bold display="block" className="octane-playlist__subtitle">
                                    {LocalizeText('playlist.editor.text.now.playing.in.your.room')}
                                </Text>
                                <Text>{`${playlist[currentPlayingIndex]?.name} - ${playlist[currentPlayingIndex]?.creator}`}</Text>
                            </div>
                        </div>
                    )}
                </>
            )}
        </NativeTextTree>
    );
};
