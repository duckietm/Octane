import { loadGamedata } from '@octane/renderer';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { GetConfigurationValue } from '../../api';
import {
    EMPTY_SOUNDBOARD_MANIFEST,
    mergeSoundboardManifests,
    normalizeSoundboardManifest,
    type SoundboardManifest,
    withFileTemplate
} from './soundboardManifest';

const DEFAULT_MANIFEST_URL = 'nitro-assets/gamedata/SoundData.json';

// The default catalog ships with the client, so its pads play even where the hotel's assets lack them.
const BUNDLED_MANIFEST_URL = 'sounds/soundboard/SoundData.json';
const BUNDLED_FILE_TEMPLATE = 'sounds/soundboard/%file%';

/**
 * Loads `gamedata/SoundData.json`, the asset pipeline's view of the soundboard.
 *
 * Shared because two unrelated surfaces need it — the pads themselves and the
 * Housekeeping editor — and neither should fetch it twice. It is loaded once
 * per session and again on `reload()`, which the pads ask for when the server
 * names a pad the manifest does not know yet (a clip added while the hotel runs).
 */
const useSoundboardManifestState = () => {
    const [manifest, setManifest] = useState<SoundboardManifest>(EMPTY_SOUNDBOARD_MANIFEST);
    const [loaded, setLoaded] = useState(false);

    // Broadcast handlers need the manifest synchronously, outside the render
    // that observed it.
    const manifestRef = useRef<SoundboardManifest>(EMPTY_SOUNDBOARD_MANIFEST);
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        let cancelled = false;
        const url = GetConfigurationValue<string>('soundboard.manifest.url') || DEFAULT_MANIFEST_URL;

        const apply = (value: SoundboardManifest) => {
            if (cancelled) return;

            manifestRef.current = value;
            setManifest(value);
            setLoaded(true);
        };

        const load = (source: string) =>
            loadGamedata<unknown>(source)
                .then(normalizeSoundboardManifest)
                .catch(() => EMPTY_SOUNDBOARD_MANIFEST);

        void Promise.all([load(url), load(BUNDLED_MANIFEST_URL)]).then(([hotel, bundled]) =>
            apply(mergeSoundboardManifests(hotel, withFileTemplate(bundled, BUNDLED_FILE_TEMPLATE)))
        );

        return () => {
            cancelled = true;
        };
    }, [revision]);

    // Fetched with `no-cache`, so the browser asks the server again and picks up an edited file.
    const reload = useCallback(() => setRevision((value) => value + 1), []);

    const classnames = useMemo(() => [...manifest.byClassname.keys()].sort(), [manifest]);

    return { manifest, manifestRef, classnames, loaded, reload };
};

export const useSoundboardManifest = () => useSharedHook(useSoundboardManifestState);

registerSharedHook(useSoundboardManifestState);
