import { OctaneEvent } from '@octane/renderer';

/**
 * Asks the settings owner (UserSettingsView, which keeps the whole settings object the sound manager reads) to set the
 * soundboard volume. The soundboard panel sends it instead of dispatching a settings event of its own, so the settings
 * window, the sound manager and the server keep one value. `commit` also saves it on the server.
 */
export class SoundboardVolumeRequestEvent extends OctaneEvent {
    public static readonly REQUEST = 'SOUNDBOARD_VOLUME_REQUEST';

    constructor(
        public readonly volume: number,
        public readonly commit: boolean
    ) {
        super(SoundboardVolumeRequestEvent.REQUEST);
    }
}
