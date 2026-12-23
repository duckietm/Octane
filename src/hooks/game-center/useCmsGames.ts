import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import {
    CMS_GAMES_AVAILABLE,
    CMS_GAMES_CLOSE,
    CMS_GAMES_HELLO,
    CMS_GAMES_LINK_PREFIX,
    getCmsGamesCommand,
    getCmsGamesOrigin,
    readCmsGamesMessage,
    resolveCmsGamesUrl
} from '../../api/game-center/CmsGames';
import { GetConfigurationValue } from '../../api/octane/GetConfigurationValue';

/**
 * The game center button and links open the games overlay of the CMS page the client is embedded in
 * (`api/game-center/CmsGames.ts` holds the messages). Says hello to the parent page once; a parent that answers
 * `available` is remembered by its origin, and from then on `games/toggle` / `games/show` / `games/hide` are posted to
 * that origin only. Without such a parent, `games/toggle` and `games/show` open `game.center.url` in a new tab.
 */
export const useCmsGames = () => {
    // Where the CMS overlay lives: set by its `available` message, never guessed.
    const cmsOriginRef = useRef<string | null>(null);
    const [available, setAvailable] = useState(false);
    const [overlayOpen, setOverlayOpen] = useState(false);

    useEffect(() => {
        const parent = window.parent;
        const embedded = !!parent && parent !== window;

        const onMessage = (event: MessageEvent) => {
            if (!embedded || event.source !== parent) return;

            const message = readCmsGamesMessage(event.data);

            if (!message) return;

            if (message.type === CMS_GAMES_AVAILABLE) {
                const origin = getCmsGamesOrigin(event.origin);

                if (!origin) return;

                cmsOriginRef.current = origin;
                setAvailable(true);
                return;
            }

            setOverlayOpen(message.open);
        };

        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const command = getCmsGamesCommand(url);

                if (!command) return;

                const origin = cmsOriginRef.current;

                if (embedded && origin) {
                    parent.postMessage({ type: command }, origin);
                    return;
                }

                // No overlay to close; to open one, the games page in a tab of its own.
                if (command === CMS_GAMES_CLOSE) return;

                const target = resolveCmsGamesUrl(GetConfigurationValue<string>('game.center.url', ''), window.location.href);

                if (target) window.open(target, '_blank', 'noopener');
            },
            eventUrlPrefix: CMS_GAMES_LINK_PREFIX
        };

        window.addEventListener('message', onMessage);
        AddLinkEventTracker(linkTracker);

        if (embedded) parent.postMessage({ type: CMS_GAMES_HELLO }, '*');

        return () => {
            window.removeEventListener('message', onMessage);
            RemoveLinkEventTracker(linkTracker);
        };
    }, []);

    return { available, overlayOpen };
};
