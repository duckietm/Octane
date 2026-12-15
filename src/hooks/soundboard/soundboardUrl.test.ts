import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeSoundboardManifest, withFileTemplate } from './soundboardManifest';
import { resolveSoundboardSoundUrl } from './soundboardUrl';

const noManifest = normalizeSoundboardManifest({ soundboard: [] });
const resolveUrl = (url: string) => resolveSoundboardSoundUrl({ url }, noManifest);

const mocks = vi.hoisted(() => ({ configuration: new Map<string, string>() }));

vi.mock('../../api', () => ({
    GetConfigurationValue: (key: string) => mocks.configuration.get(key) || ''
}));

describe('resolveSoundboardSoundUrl', () => {
    beforeEach(() => mocks.configuration.clear());

    it('resolves relative paths through the configured Soundboard asset prefix', () => {
        mocks.configuration.set('soundboard.url.prefix', 'https://cdn.example.test/audio/');

        expect(resolveUrl('sounds/click.ogg')).toBe('https://cdn.example.test/audio/sounds/click.ogg');
    });

    it('resolves a manifest file like the manifest, without asset.url in front', () => {
        mocks.configuration.set('asset.url', 'http://localhost/gamedata');
        const manifest = normalizeSoundboardManifest({ soundboard: [{ classname: 'bong', file: 'bong.ogg' }] });

        expect(resolveSoundboardSoundUrl({ classname: 'bong' }, manifest)).toBe('nitro-assets/sounds/soundboard/bong.ogg');

        mocks.configuration.set('soundboard.asset.url', 'https://cdn.example.test/sb/%file%');
        expect(resolveSoundboardSoundUrl({ classname: 'BONG' }, manifest)).toBe('https://cdn.example.test/sb/bong.ogg');
    });

    it('uses the location an entry carries, and falls back to the url for an unknown classname', () => {
        mocks.configuration.set('soundboard.asset.url', 'https://cdn.example.test/sb/%file%');
        const bundled = withFileTemplate(normalizeSoundboardManifest({ soundboard: [{ classname: 'bong', file: 'bong.ogg' }] }), 'sounds/soundboard/%file%');

        expect(resolveSoundboardSoundUrl({ classname: 'bong' }, bundled)).toBe('sounds/soundboard/bong.ogg');
        expect(resolveSoundboardSoundUrl({ classname: 'missing', url: '/clips/a.ogg' }, bundled)).toBe('/clips/a.ogg');
        expect(resolveSoundboardSoundUrl({ classname: 'missing' }, bundled)).toBe('');
    });

    it('leaves absolute and root-relative URLs unchanged', () => {
        expect(resolveUrl('https://cdn.example.test/click.ogg')).toBe('https://cdn.example.test/click.ogg');
        expect(resolveUrl('/sounds/click.ogg')).toBe('/sounds/click.ogg');
    });
});
