import { describe, expect, it } from 'vitest';
import {
    CMS_GAMES_AVAILABLE,
    CMS_GAMES_CLOSE,
    CMS_GAMES_OPEN,
    CMS_GAMES_STATE,
    CMS_GAMES_TOGGLE,
    getCmsGamesCommand,
    getCmsGamesOrigin,
    readCmsGamesMessage,
    resolveCmsGamesUrl
} from './CmsGames';

describe('CMS games messages', () => {
    it('match the protocol the CMS page speaks', () => {
        expect([CMS_GAMES_AVAILABLE, CMS_GAMES_STATE, CMS_GAMES_TOGGLE, CMS_GAMES_OPEN, CMS_GAMES_CLOSE]).toEqual([
            'octane:games-available',
            'octane:games-state',
            'octane:games-toggle',
            'octane:games-open',
            'octane:games-close'
        ]);
    });

    it('turn the games links into commands', () => {
        expect(getCmsGamesCommand('games/toggle')).toBe(CMS_GAMES_TOGGLE);
        expect(getCmsGamesCommand('games/show')).toBe(CMS_GAMES_OPEN);
        expect(getCmsGamesCommand('games/hide')).toBe(CMS_GAMES_CLOSE);
        expect(getCmsGamesCommand('games/other')).toBeNull();
        expect(getCmsGamesCommand('navigator/toggle')).toBeNull();
    });

    it('read only well-formed CMS messages', () => {
        expect(readCmsGamesMessage({ type: 'octane:games-available' })).toEqual({ type: CMS_GAMES_AVAILABLE });
        expect(readCmsGamesMessage({ type: 'octane:games-state', open: true })).toEqual({ type: CMS_GAMES_STATE, open: true });
        expect(readCmsGamesMessage({ type: 'octane:games-state', open: 'yes' })).toBeNull();
        expect(readCmsGamesMessage({ type: 'octane:games-toggle' })).toBeNull();
        expect(readCmsGamesMessage('octane:games-available')).toBeNull();
        expect(readCmsGamesMessage(null)).toBeNull();
    });

    it('accept only http(s) origins as a target', () => {
        expect(getCmsGamesOrigin('https://cms.example')).toBe('https://cms.example');
        expect(getCmsGamesOrigin('http://localhost:3000')).toBe('http://localhost:3000');
        expect(getCmsGamesOrigin('null')).toBeNull();
        expect(getCmsGamesOrigin('*')).toBeNull();
        expect(getCmsGamesOrigin('https://cms.example/games')).toBeNull();
        expect(getCmsGamesOrigin('file:///tmp')).toBeNull();
    });

    it('resolve the fallback page against the client address, http(s) only', () => {
        const base = 'https://hotel.example/client/index.html';

        expect(resolveCmsGamesUrl('/games', base)).toBe('https://hotel.example/games');
        expect(resolveCmsGamesUrl('https://cms.example/games', base)).toBe('https://cms.example/games');
        expect(resolveCmsGamesUrl('javascript:alert(1)', base)).toBeNull();
        expect(resolveCmsGamesUrl('data:text/html,x', base)).toBeNull();
        expect(resolveCmsGamesUrl('  ', base)).toBeNull();
        expect(resolveCmsGamesUrl(null, base)).toBeNull();
    });
});
