import {
    AddJukeboxDiskComposer,
    AdvancedMap,
    FurnitureListAddOrUpdateEvent,
    FurnitureListEvent,
    FurnitureListRemovedEvent,
    FurnitureMultiStateComposer,
    GetRoomEngine,
    GetSoundManager,
    type IAdvancedMap,
    type IMessageEvent,
    type ISongInfo,
    NotifyPlayedSongEvent,
    NowPlayingEvent,
    PlayListStatusEvent,
    RemoveJukeboxDiskComposer,
    RoomControllerLevel,
    RoomEngineTriggerWidgetEvent,
    SongDiskInventoryReceivedEvent
} from '@octane/renderer';
import { useCallback, useState } from 'react';
import { IsAnyRoomController, IsOwnerOfFurniture, LocalizeText, NotificationAlertType, NotificationBubbleType, SendMessageComposer } from '../../../../api';
import { useMessageEvent, useOctaneEvent } from '../../../events';
import { useNotificationActions } from '../../../notification';
import { useFurniRemovedEvent } from '../../engine';
import { useRoom } from '../../useRoom';

const useFurniturePlaylistEditorWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [category, setCategory] = useState(-1);
    const [currentPlayingIndex, setCurrentPlayingIndex] = useState(-1);
    const [diskInventory, setDiskInventory] = useState<IAdvancedMap<number, number>>(new AdvancedMap());
    const [playlist, setPlaylist] = useState<ISongInfo[]>([]);
    const { roomSession = null } = useRoom('roomSession');
    const { showSingleBubble = null, simpleAlert = null } = useNotificationActions();

    const onClose = () => {
        setObjectId(-1);
        setCategory(-1);
    };

    const addToPlaylist = useCallback((diskId: number, slotNumber: number) => SendMessageComposer(new AddJukeboxDiskComposer(diskId, slotNumber)), []);

    const removeFromPlaylist = useCallback((slotNumber: number) => SendMessageComposer(new RemoveJukeboxDiskComposer(slotNumber)), []);

    const togglePlayPause = useCallback((furniId: number, position: number) => SendMessageComposer(new FurnitureMultiStateComposer(furniId, position)), []);

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_PLAYLIST_EDITOR, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return;

        if (IsOwnerOfFurniture(roomObject)) {
            // show the editor
            setObjectId(event.objectId);
            setCategory(event.category);
            setCurrentPlayingIndex(GetSoundManager().musicController?.getRoomItemPlaylist()?.playPosition ?? -1);

            GetSoundManager().musicController?.requestUserSongDisks();
            GetSoundManager().musicController?.getRoomItemPlaylist()?.requestPlayList();

            return;
        }

        if (roomSession.isRoomOwner || roomSession.controllerLevel >= RoomControllerLevel.GUEST || IsAnyRoomController())
            SendMessageComposer(new FurnitureMultiStateComposer(event.objectId, -2));
    });

    useFurniRemovedEvent(objectId !== -1 && category !== -1, (event) => {
        if (event.id !== objectId || event.category !== category) return;

        onClose();
    });

    useOctaneEvent<NowPlayingEvent>(NowPlayingEvent.NPE_SONG_CHANGED, (event) => {
        setCurrentPlayingIndex(event.position);
    });

    useOctaneEvent<NotifyPlayedSongEvent>(NotifyPlayedSongEvent.NOTIFY_PLAYED_SONG, (event) => {
        showSingleBubble(
            LocalizeText('soundmachine.notification.playing', ['songname', 'songauthor'], [event.name, event.creator]),
            NotificationBubbleType.SOUNDMACHINE
        );
    });

    useOctaneEvent<SongDiskInventoryReceivedEvent>(SongDiskInventoryReceivedEvent.SDIR_SONG_DISK_INVENTORY_RECEIVENT_EVENT, () => {
        setDiskInventory(GetSoundManager().musicController?.songDiskInventory.clone());
    });

    useOctaneEvent<PlayListStatusEvent>(PlayListStatusEvent.PLUE_PLAY_LIST_UPDATED, () => {
        setPlaylist(GetSoundManager().musicController?.getRoomItemPlaylist()?.entries.concat());
    });

    useOctaneEvent<PlayListStatusEvent>(PlayListStatusEvent.PLUE_PLAY_LIST_FULL, () => {
        simpleAlert(
            LocalizeText('playlist.editor.alert.playlist.full'),
            NotificationAlertType.ALERT,
            '',
            '',
            LocalizeText('playlist.editor.alert.playlist.full.title')
        );
    });

    const onFurniListUpdated = (event: IMessageEvent) => {
        if (objectId === -1) return;

        if (event instanceof FurnitureListEvent) {
            if (event.getParser().fragmentNumber === 0) {
                GetSoundManager().musicController?.requestUserSongDisks();
            }
        } else {
            GetSoundManager().musicController?.requestUserSongDisks();
        }
    };

    useMessageEvent(FurnitureListEvent, onFurniListUpdated);
    useMessageEvent(FurnitureListRemovedEvent, onFurniListUpdated);
    useMessageEvent(FurnitureListAddOrUpdateEvent, onFurniListUpdated);

    return { objectId, diskInventory, playlist, currentPlayingIndex, onClose, addToPlaylist, removeFromPlaylist, togglePlayPause };
};

export const useFurniturePlaylistEditorWidget = useFurniturePlaylistEditorWidgetState;
