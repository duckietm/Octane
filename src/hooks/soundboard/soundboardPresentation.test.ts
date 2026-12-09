import { describe, expect, test } from 'vitest';
import { normalizeSoundboardManifest } from './soundboardManifest';
import { filterSoundboardSounds, mergeSoundboardPresentation, pushRecentSound } from './soundboardPresentation';

const manifest = normalizeSoundboardManifest({
    categories: [{ id: 'reactions', label: 'Reactions' }],
    soundboard: [
        { classname: 'campanella', file: 'campanella.mp3', category: 'reactions', tone: 'gold', keywords: ['ding'] },
        { classname: 'applauso', file: 'applauso.mp3', category: 'reactions', keywords: ['clap'] }
    ]
});

describe('soundboard presentation', () => {
    test('takes the presentation from the manifest and the identity from the server', () => {
        const sounds = mergeSoundboardPresentation(
            [
                { id: 7, name: 'Server name', url: '', classname: 'Campanella' },
                { id: 8, name: 'Server only', url: '/sounds/only.mp3' }
            ],
            manifest
        );

        expect(sounds).toEqual([
            { id: 7, name: 'Server name', url: '', classname: 'campanella', categoryId: 'reactions', tone: 'gold', keywords: ['ding'], group: '', gain: 1 },
            { id: 8, name: 'Server only', url: '/sounds/only.mp3', classname: '', categoryId: null, tone: 'blue', keywords: [], group: '', gain: 1 }
        ]);
    });

    test('filters names and keywords without case or accents', () => {
        const sounds = mergeSoundboardPresentation(
            [
                { id: 1, name: 'Campanèlla', url: '', classname: 'campanella' },
                { id: 2, name: 'Applauso', url: '', classname: 'applauso' },
                { id: 3, name: 'Allarme', url: '/3.mp3' }
            ],
            manifest
        );

        expect(filterSoundboardSounds(sounds, 'CAMPANELLA', 'all', [])).toHaveLength(1);
        expect(filterSoundboardSounds(sounds, 'cláp', 'reactions', []).map((sound) => sound.id)).toEqual([2]);
        expect(filterSoundboardSounds(sounds, '', 'reactions', []).map((sound) => sound.id)).toEqual([1, 2]);
    });

    test('orders recent sounds, keeps identifiers unique, and caps the history at ten', () => {
        const sounds = mergeSoundboardPresentation(
            Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: `Sound ${index + 1}`, url: `/${index + 1}.mp3` }))
        );
        const recent = Array.from({ length: 10 }, (_, index) => index + 1);

        expect(pushRecentSound(recent, 3)).toEqual([3, 1, 2, 4, 5, 6, 7, 8, 9, 10]);
        expect(pushRecentSound(recent, 11)).toEqual([11, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
        expect(filterSoundboardSounds(sounds, '', 'recent', [4, 2, 99]).map((sound) => sound.id)).toEqual([4, 2]);
    });
});
