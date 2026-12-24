import { GetSoundManager, type ISongInfo, SongInfoReceivedEvent } from '@octane/renderer';
import { useState } from 'react';
import { FurniCategory, type GroupItem } from '../../api';
import { useOctaneEvent } from '../events';

/** The song on a music disc, asked for when it is not known yet; null for any other furni. */
export const useDiscSong = (group: GroupItem | null): ISongInfo | null => {
    const songId = group?.category === FurniCategory.TRAX_SONG ? group.extra : 0;
    const [, setReceived] = useState(0);

    useOctaneEvent<SongInfoReceivedEvent>(
        SongInfoReceivedEvent.SIR_TRAX_SONG_INFO_RECEIVED,
        (event) => {
            if (event.id === songId) setReceived((value) => value + 1);
        },
        songId > 0
    );

    return songId > 0 ? (GetSoundManager()?.musicController?.getSongInfo(songId) ?? null) : null;
};
