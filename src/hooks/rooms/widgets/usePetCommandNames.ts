import { SetPetCommandNamesComposer } from '@octane/renderer';
import { useEffect } from 'react';
import { localizeWithFallback, SendMessageComposer } from '../../../api';

/** AIR's pet commands are 0 to 46; a few spare ids for commands a hotel adds. */
const PET_COMMAND_COUNT = 60;

/** The hotel's names of the pet commands, one `id=name` per line; commands without a text are left out. */
export const collectPetCommandNames = (): string => {
    const lines: string[] = [];

    for (let id = 0; id < PET_COMMAND_COUNT; id++) {
        const name = localizeWithFallback(`pet.command.${id}`, '').replace(/\s+/g, ' ').trim();

        if (name) lines.push(`${id}=${name}`);
    }

    return lines.join('\n');
};

/**
 * The training buttons and the players say a command in the hotel's language ("Rex zit"), while the server only knows
 * the names in its database. On entering a room, and when the texts change, it is told what this client calls them.
 */
export const usePetCommandNames = (roomId: number) => {
    useEffect(() => {
        if (roomId <= 0) return;

        const send = () => {
            const names = collectPetCommandNames();

            if (names) SendMessageComposer(new SetPetCommandNamesComposer(names));
        };

        send();
        window.addEventListener('octane-localization-updated', send);

        return () => window.removeEventListener('octane-localization-updated', send);
    }, [roomId]);
};
