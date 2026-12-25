import { NowPlayingEvent } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { clearMockEventDispatcher, mockEventDispatcher } from '../../../../../octane-renderer.mock';
import { useHandheldStore } from '../../../../../state/handheldStore';

type EditorState = Record<string, unknown> & { addToPlaylist: Mock; removeFromPlaylist: Mock; togglePlayPause: Mock };

const w = vi.hoisted(() => ({ state: null as EditorState | null, played: [] as number[], stopped: 0 }));

vi.mock('../../../../../api/utils/LocalizeText', () => ({
    LocalizeText: (key: string) => key
}));

vi.mock('../../../../../hooks', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../hooks')>()),
    useFurniturePlaylistEditorWidget: () => w.state
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    MusicPriorities: { PRIORITY_SONG_PLAY: 2 },
    GetSoundManager: () => ({
        musicController: {
            getSongInfo: (id: number) => ({ name: `Song ${id}`, creator: `Maker ${id}`, songData: '' }),
            getRoomItemPlaylist: () => ({ length: 2 }),
            playSong: (id: number) => w.played.push(id),
            stop: () => {
                w.stopped++;
            }
        }
    })
}));

import { FurniturePlaylistEditorWidgetView } from './FurniturePlaylistEditorWidgetView';

const inventory = (count: number) => {
    const ids = Array.from({ length: count }, (_, index) => index + 1);

    return { getKeys: () => ids, getKey: (index: number) => 10 + ids[index], getWithIndex: (index: number) => 100 + ids[index] };
};

const open = (discs = 2, currentPlayingIndex = -1) => {
    w.state = {
        objectId: 8,
        currentPlayingIndex,
        playlist: [
            { name: 'Sunrise', creator: 'DJ One', songData: '' },
            { name: 'Night', creator: 'DJ Two', songData: '' }
        ],
        diskInventory: inventory(discs),
        onClose: vi.fn(),
        togglePlayPause: vi.fn(),
        removeFromPlaylist: vi.fn(),
        addToPlaylist: vi.fn()
    };

    return render(<FurniturePlaylistEditorWidgetView />);
};

const disc = (name: string) => screen.getAllByText(name)[0].closest('.layout-grid-item') as HTMLElement;
const row = (name: string) => screen.getByText(name).closest('.cursor-pointer') as HTMLElement;
const listen = (name: string) => {
    fireEvent.click(disc(name));
    fireEvent.click(disc(name).querySelector('.preview-song').closest('button'));
};
const songEnds = (id: number) =>
    act(() => {
        mockEventDispatcher.dispatchEvent(new NowPlayingEvent(NowPlayingEvent.NPW_USER_STOP_SONG, 2, id, -1));
    });

beforeEach(() => {
    w.played.length = 0;
    w.stopped = 0;
});

afterEach(() => {
    cleanup();
    clearMockEventDispatcher();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('jukebox playlist window: my music', () => {
    it('names the song that plays only for you until it is stopped', () => {
        open();
        listen('Song 101');

        expect(w.played).toEqual([101]);
        expect(screen.getByText('playlist.editor.text.preview.playing.for.you')).toBeInTheDocument();
        expect(screen.getByText('Maker 101')).toBeInTheDocument();
        expect(screen.queryByText('playlist.editor.text.get.more.music')).toBeNull();

        fireEvent.click(screen.getByText('playlist.editor.button.preview.stop'));

        expect(w.stopped).toBe(1);
        expect(screen.queryByText('playlist.editor.text.preview.playing.for.you')).toBeNull();
    });

    it('ends the preview when its song is over, but not when another song ends', () => {
        open();
        listen('Song 101');

        songEnds(102);
        expect(screen.getByText('playlist.editor.text.preview.playing.for.you')).toBeInTheDocument();

        songEnds(101);
        expect(screen.queryByText('playlist.editor.text.preview.playing.for.you')).toBeNull();
        expect(disc('Song 101').querySelector('.preview-song')).not.toBeNull();
    });

    it('stops the preview when another disc is selected', () => {
        open();
        listen('Song 101');
        fireEvent.click(disc('Song 102'));

        expect(w.stopped).toBe(1);
        expect(screen.queryByText('playlist.editor.text.preview.playing.for.you')).toBeNull();
    });

    it('adds a disc with a double click, stops the preview and clears the selection', () => {
        open();
        listen('Song 102');
        fireEvent.doubleClick(disc('Song 102'));

        expect(w.state.addToPlaylist).toHaveBeenCalledExactlyOnceWith(12, 2);
        expect(w.stopped).toBe(1);
        expect(document.querySelector('.is-grid-active')).toBeNull();
    });

    it('offers more music only up to six discs, and composing always', () => {
        open(6);
        expect(screen.getByText('playlist.editor.text.get.more.music')).toBeInTheDocument();

        cleanup();
        open(7);
        expect(screen.queryByText('playlist.editor.text.get.more.music')).toBeNull();
        expect(screen.getByText('Compose your own music')).toBeInTheDocument();
    });
});

describe('jukebox playlist window: playlist', () => {
    it('shows the maker of each song and marks the one that plays', () => {
        open(2, 1);

        expect(screen.getByText('DJ One')).toBeInTheDocument();
        expect(row('Night').querySelector('.playing-song')).not.toBeNull();
        expect(row('Sunrise').querySelector('.playing-song')).toBeNull();
    });

    it('removes one song with a double click on its row or on its disc', () => {
        open();
        fireEvent.click(row('Night'));
        fireEvent.click(row('Night'));
        fireEvent.doubleClick(row('Night'));
        expect(w.state.removeFromPlaylist).toHaveBeenCalledExactlyOnceWith(1);

        const discKey = row('Sunrise').querySelector('button');

        fireEvent.click(discKey);
        fireEvent.click(discKey);
        fireEvent.doubleClick(discKey);

        expect(w.state.removeFromPlaylist).toHaveBeenCalledTimes(2);
        expect(w.state.removeFromPlaylist).toHaveBeenLastCalledWith(0);
        expect(document.querySelector('.selected-song')).toBeNull();
    });

    it('holds one selection for both sides', () => {
        open();
        fireEvent.click(row('Night'));
        fireEvent.click(disc('Song 101'));
        expect(document.querySelector('.selected-song')).toBeNull();
        expect(document.querySelector('.is-grid-active')).not.toBeNull();

        fireEvent.click(row('Night'));
        expect(document.querySelector('.selected-song')).not.toBeNull();
        expect(document.querySelector('.is-grid-active')).toBeNull();

        fireEvent.click(screen.getByText('playlist.editor.button.play.now'));
        expect(w.state.togglePlayPause).toHaveBeenCalledWith(8, 1);
    });
});

describe('jukebox playlist window on a phone', () => {
    it('shows the makers and the preview that plays only for you', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'landscape' } }));
        open(7);

        expect(screen.getByText('DJ Two')).toBeInTheDocument();
        expect(screen.queryByText('playlist.editor.text.get.more.music')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Listen: Song 101' }));
        expect(screen.getByText('Song 101 - Maker 101')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'playlist.editor.button.preview.stop' }));
        expect(w.stopped).toBe(1);
        expect(screen.queryByText('Song 101 - Maker 101')).toBeNull();
    });
});
