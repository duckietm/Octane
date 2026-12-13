import { describe, expect, it } from 'vitest';
import {
    EMPTY_SOUNDBOARD_MANIFEST,
    mergeSoundboardManifests,
    missingManifestClassnames,
    normalizeSoundboardManifest,
    withFileTemplate
} from './soundboardManifest';
import { soundboardPlayOptions } from './soundboardPresentation';

const manifestOf = (...pads: Record<string, unknown>[]) =>
    normalizeSoundboardManifest({ soundboard: pads.map((pad) => ({ classname: 'bell', file: 'bell.ogg', ...pad })) }).byClassname.get('bell');

describe('soundboard manifest group and gain', () => {
    it('reads the group and the gain of a pad', () => {
        expect(manifestOf({ group: 'Bells', gain: 0.5 })).toMatchObject({ group: 'bells', gain: 0.5 });
    });

    it('leaves a pad without a group and at full level when the manifest says nothing', () => {
        expect(manifestOf({})).toMatchObject({ group: '', gain: 1 });
    });

    it('ignores a group that is not a plain name and a gain outside the range', () => {
        expect(manifestOf({ group: 'not a name!', gain: 0 })).toMatchObject({ group: '', gain: 1 });
        expect(manifestOf({ group: 7, gain: 3 })).toMatchObject({ group: '', gain: 1 });
        expect(manifestOf({ gain: '0.5' })).toMatchObject({ gain: 1 });
    });
});

describe('soundboard play options', () => {
    it('hands the group and the gain to the sound manager', () => {
        expect(soundboardPlayOptions({ group: 'bells', gain: 0.5 })).toEqual({ group: 'bells', gain: 0.5 });
    });

    it('reports an empty group as none and a pad that is unknown as no options', () => {
        expect(soundboardPlayOptions({ group: '', gain: 1 })).toEqual({ group: undefined, gain: 1 });
        expect(soundboardPlayOptions(undefined)).toBeUndefined();
        expect(soundboardPlayOptions(null)).toBeUndefined();
    });
});

describe('merging the hotel manifest with the bundled one', () => {
    const hotel = normalizeSoundboardManifest({
        categories: [{ id: 'fx', label: 'Hotel FX' }],
        soundboard: [{ classname: 'bong', file: 'hotel-bong.ogg', category: 'fx' }]
    });
    const bundled = withFileTemplate(
        normalizeSoundboardManifest({
            categories: [
                { id: 'fx', label: 'Effects' },
                { id: 'reactions', label: 'Reactions' }
            ],
            soundboard: [
                { classname: 'bong', file: 'bong.ogg' },
                { classname: 'applauso', file: 'applauso.mp3' }
            ]
        }),
        'sounds/soundboard/%file%'
    );

    it('keeps what the hotel defines and fills in only what it lacks', () => {
        const merged = mergeSoundboardManifests(hotel, bundled);

        expect(merged.byClassname.get('bong')).toMatchObject({ file: 'hotel-bong.ogg' });
        expect(merged.byClassname.get('bong')?.fileTemplate).toBeUndefined();
        expect(merged.byClassname.get('applauso')).toMatchObject({ file: 'applauso.mp3', fileTemplate: 'sounds/soundboard/%file%' });
        expect(merged.categories).toEqual([
            { id: 'fx', label: 'Hotel FX' },
            { id: 'reactions', label: 'Reactions' }
        ]);
    });

    it('is the bundled manifest alone when the hotel has none', () => {
        expect([...mergeSoundboardManifests(EMPTY_SOUNDBOARD_MANIFEST, bundled).byClassname.keys()]).toEqual(['bong', 'applauso']);
    });

    it('names the server pads the manifest does not know, leaving out pads with their own url', () => {
        const manifest = normalizeSoundboardManifest({ soundboard: [{ classname: 'bong', name: 'Bong', file: 'bong.ogg' }] });

        expect(
            missingManifestClassnames(
                [
                    { classname: 'Bong' },
                    { classname: 'new_one' },
                    { classname: 'new_one' },
                    { classname: 'hosted', url: 'https://example.org/a.mp3' },
                    { classname: '' }
                ],
                manifest
            )
        ).toEqual(['new_one']);
    });
});
