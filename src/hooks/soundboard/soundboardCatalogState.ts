export type SoundboardCatalogFilter = 'all' | 'enabled' | 'disabled';

export interface SoundboardCatalogSoundLike {
    id: number;
    name: string;
    classname?: string;
    url: string;
    enabled: boolean;
    sortOrder: number;
    minRank: number;
}

export interface SoundboardCatalogDraft {
    id: number;
    name: string;
    classname: string;
    url: string;
    enabled: boolean;
    minRank: number;
    /** Seconds one player waits before playing this pad again; 0 for none. */
    cooldownSeconds: number;
}

export const MAX_PAD_COOLDOWN_SECONDS = 3600;

/** The result code a catalog operation gets when the server never answered it (see useSoundboardCatalog). */
export const SOUNDBOARD_CATALOG_NO_ANSWER_CODE = -1;

export interface SoundboardCatalogValidation {
    valid: boolean;
    errors: Partial<
        Record<'name' | 'url' | 'minRank' | 'cooldownSeconds', 'invalid_name' | 'invalid_url' | 'unknown_classname' | 'invalid_rank' | 'invalid_cooldown'>
    >;
}

export const filterCatalogSounds = <T extends SoundboardCatalogSoundLike>(sounds: T[], query: string, filter: SoundboardCatalogFilter): T[] => {
    const normalizedQuery = query.trim().toLocaleLowerCase();

    return sounds.filter((sound) => {
        if (filter === 'enabled' && !sound.enabled) return false;
        if (filter === 'disabled' && sound.enabled) return false;

        return !normalizedQuery || sound.name.toLocaleLowerCase().includes(normalizedQuery) || sound.id.toString().includes(normalizedQuery);
    });
};

/** Mirrors SoundboardClassnamePolicy on the emulator side. */
const CLASSNAME_PATTERN = /^[a-z0-9_-]{1,64}$/;

export const isAllowedCatalogClassname = (value: string): boolean => CLASSNAME_PATTERN.test(value?.trim().toLowerCase() ?? '');

const isAllowedCatalogUrl = (value: string): boolean => {
    const url = value?.trim() ?? '';
    // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control characters in a URL is the point of the check.
    if (!url || url.length > 255 || /[\u0000-\u0020]/.test(url)) return false;

    try {
        const parsed = new URL(url, 'https://octane.invalid');

        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
};

/**
 * `knownClassnames` is the asset manifest's list; when it is known and not empty, a classname
 * outside it is refused, since that pad would fail to play in every room.
 */
export const validateCatalogDraft = (draft: SoundboardCatalogDraft, knownClassnames: readonly string[] = []): SoundboardCatalogValidation => {
    const errors: SoundboardCatalogValidation['errors'] = {};
    const name = draft.name?.trim() ?? '';

    if (!name || name.length > 64) errors.name = 'invalid_name';

    // A pad resolves through the asset manifest (classname) or through an
    // explicit URL. Requiring both would block the normal case, where the
    // audio lives in nitro-assets and has no URL of its own.
    const classname = draft.classname?.trim() ?? '';
    const url = draft.url?.trim() ?? '';

    if (classname ? !isAllowedCatalogClassname(classname) : !isAllowedCatalogUrl(url)) {
        errors.url = 'invalid_url';
    } else if (classname && knownClassnames.length && !knownClassnames.includes(classname.toLowerCase())) {
        errors.url = 'unknown_classname';
    }
    if (!Number.isInteger(draft.minRank) || draft.minRank < 1) errors.minRank = 'invalid_rank';
    if (!Number.isInteger(draft.cooldownSeconds) || draft.cooldownSeconds < 0 || draft.cooldownSeconds > MAX_PAD_COOLDOWN_SECONDS) {
        errors.cooldownSeconds = 'invalid_cooldown';
    }

    return { valid: Object.keys(errors).length === 0, errors };
};

export const reorderCatalog = (ids: number[], movedId: number, targetId: number): number[] => {
    const uniqueIds = [...new Set(ids)];
    const movedIndex = uniqueIds.indexOf(movedId);
    const targetIndex = uniqueIds.indexOf(targetId);

    if (movedIndex < 0 || targetIndex < 0 || movedId === targetId) return uniqueIds;

    const result = [...uniqueIds];
    result.splice(movedIndex, 1);
    result.splice(result.indexOf(targetId), 0, movedId);

    return result;
};

/**
 * The order shown after the server sent the catalog again. An order the staff member has
 * not saved yet survives: pads still there keep their place, new ones go to the end.
 * Otherwise the server's order is taken as it is.
 */
export const mergeCatalogOrder = (current: number[], previousServer: number[], nextServer: number[]): number[] => {
    const unsaved = current.length > 0 && current.some((id, index) => id !== previousServer[index]);
    if (!unsaved) return [...nextServer];

    const available = new Set(nextServer);
    const kept = current.filter((id) => available.has(id));
    const keptSet = new Set(kept);

    return [...kept, ...nextServer.filter((id) => !keptSet.has(id))];
};
