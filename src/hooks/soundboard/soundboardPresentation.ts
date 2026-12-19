import type { ISoundboardPlayOptions, ISoundboardSound } from '@octane/renderer';
import { EMPTY_SOUNDBOARD_MANIFEST, type SoundboardManifest } from './soundboardManifest';

export const SOUNDBOARD_TONES = ['blue', 'green', 'gold', 'purple'] as const;

export type SoundboardTone = (typeof SOUNDBOARD_TONES)[number];

export interface SoundboardCategory {
    id: string;
    label: string;
}

export interface DisplaySoundboardSound extends ISoundboardSound {
    classname: string;
    categoryId: string | null;
    tone: SoundboardTone;
    keywords: string[];
    group?: string;
    gain?: number;
}

/** What the sound manager needs to know about a pad besides where its file is. */
export const soundboardPlayOptions = (pad: { group?: string; gain?: number } | null | undefined): ISoundboardPlayOptions | undefined =>
    pad ? { group: pad.group || undefined, gain: pad.gain } : undefined;

const normalizeText = (value: string): string =>
    value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

/**
 * A pad as the panel shows it: the server owns its id, name and availability,
 * the asset manifest (keyed by classname) owns how it presents and sounds.
 */
export const mergeSoundboardPresentation = (
    serverSounds: ISoundboardSound[],
    manifest: SoundboardManifest = EMPTY_SOUNDBOARD_MANIFEST
): DisplaySoundboardSound[] =>
    serverSounds.map((sound) => {
        const classname = sound.classname?.trim().toLowerCase() ?? '';
        const asset = classname ? manifest.byClassname.get(classname) : null;

        return {
            id: sound.id,
            name: sound.name || asset?.name || '',
            url: sound.url,
            classname,
            categoryId: asset?.categoryId ?? null,
            tone: asset?.tone ?? 'blue',
            keywords: asset?.keywords ?? [],
            group: asset?.group ?? '',
            gain: asset?.gain ?? 1
        };
    });

export const filterSoundboardSounds = (
    sounds: DisplaySoundboardSound[],
    query: string,
    categoryId: string,
    recentIds: number[],
    favoriteIds: number[] = []
): DisplaySoundboardSound[] => {
    const normalizedQuery = normalizeText(query.trim());
    const matchesQuery = (sound: DisplaySoundboardSound) =>
        !normalizedQuery || normalizeText([sound.name, ...sound.keywords].join(' ')).includes(normalizedQuery);

    if (categoryId === 'recent' || categoryId === 'favorites') {
        const soundsById = new Map(sounds.map((sound) => [sound.id, sound]));
        return (categoryId === 'recent' ? recentIds : favoriteIds)
            .map((id) => soundsById.get(id))
            .filter((sound): sound is DisplaySoundboardSound => !!sound && matchesQuery(sound));
    }

    return sounds.filter((sound) => (categoryId === 'all' || sound.categoryId === categoryId) && matchesQuery(sound));
};

export const pushRecentSound = (recentIds: number[], soundId: number, limit = 10): number[] => {
    if (!Number.isInteger(soundId) || soundId <= 0 || limit <= 0) return recentIds.slice(0, Math.max(0, limit));

    return [soundId, ...recentIds.filter((id) => id !== soundId)].slice(0, limit);
};
