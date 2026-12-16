import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(__dirname, 'InfoStandWidgetFurniView.tsx'), 'utf8').replace(/\s+/g, ' ');

describe('InfoStandWidgetFurniView song changes', () => {
    it('follows the playlist only for a jukebox, never for a song disk', () => {
        const start = source.indexOf('NowPlayingEvent.NPE_SONG_CHANGED');
        const call = source.slice(start, source.indexOf('useOctaneEvent', start));

        expect(call).toContain('isJukeBox');
        expect(call).not.toContain('isSongDisk');
    });
});
