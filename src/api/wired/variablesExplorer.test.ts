/* @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { clearSessionLifecycleForTests, observeSession } from '../octane/session/SessionLifecycle';
import {
    explorerErrorMessage,
    giveableVariables,
    holderScopeOfKind,
    isWallTargetKind,
    loadRememberedKeys,
    parseInt32,
    profileToEntries,
    rememberedKeysStorageKey,
    removeRememberedKeys,
    sanitizeRoomIdInput,
    saveRememberedKeys,
    targetKindsOf,
    validateExplorerConnect,
    webApiEntryToHolder
} from './variablesExplorer';
import { VariablesWebApiError, type WebApiVariable } from './variablesWebApi';

const HOTELS = [{ name: 'Main', url: 'https://main.example' }];
const KEY = `${'A1_b-'.repeat(8)}xyz`;

const memoryStorage = (): Storage => {
    const map = new Map<string, string>();

    return {
        get length() {
            return map.size;
        },
        clear: () => map.clear(),
        getItem: (key) => map.get(key) ?? null,
        key: (index) => [...map.keys()][index] ?? null,
        removeItem: (key) => void map.delete(key),
        setItem: (key, value) => void map.set(key, value)
    };
};

describe('validateExplorerConnect', () => {
    it('accepts a hotel, a room id and one key', () => {
        const result = validateExplorerConnect({ hotelUrl: 'https://main.example/', roomId: ' 42 ', readKey: KEY, writeKey: '' }, HOTELS);

        expect(result.errors).toEqual({});
        expect(result.connection).toEqual({ hotelUrl: 'https://main.example', roomId: 42, readKey: KEY, writeKey: '' });
    });

    it('needs a known hotel, a positive room id and at least one key', () => {
        const result = validateExplorerConnect({ hotelUrl: 'https://elsewhere.example', roomId: '0', readKey: '', writeKey: '' }, HOTELS);

        expect(result.connection).toBeNull();
        expect(Object.keys(result.errors).sort()).toEqual(['hotelUrl', 'readKey', 'roomId']);
    });

    it('rejects keys that cannot be api keys', () => {
        const result = validateExplorerConnect(
            { hotelUrl: 'https://main.example', roomId: '5', readKey: 'short', writeKey: 'has spaces in it and more text here' },
            HOTELS
        );

        expect(result.errors.readKey).toBeTruthy();
        expect(result.errors.writeKey).toBeTruthy();
    });

    it('keeps only digits in the room id field', () => {
        expect(sanitizeRoomIdInput('12a3-4')).toBe('1234');
    });
});

describe('remembered keys', () => {
    const connection = { hotelUrl: 'https://main.example', roomId: 9, readKey: KEY, writeKey: '' };

    it('stores keys per hotel, room and player only when asked', () => {
        const storage = memoryStorage();

        saveRememberedKeys(connection, false, 3, storage);
        expect(storage.length).toBe(0);

        saveRememberedKeys(connection, true, 3, storage);
        expect(loadRememberedKeys('https://main.example', 9, 3, storage)).toEqual({ readKey: KEY, writeKey: '' });
        expect(loadRememberedKeys('https://main.example', 10, 3, storage)).toBeNull();

        saveRememberedKeys(connection, false, 3, storage);
        expect(storage.getItem(rememberedKeysStorageKey('https://main.example', 9, 3))).toBeNull();
    });

    it("never hands one player's keys to another player, nor keeps keys without a player", () => {
        const storage = memoryStorage();

        saveRememberedKeys(connection, true, 3, storage);
        expect(loadRememberedKeys('https://main.example', 9, 4, storage)).toBeNull();

        saveRememberedKeys(connection, true, 0, storage);
        expect(loadRememberedKeys('https://main.example', 9, 0, storage)).toBeNull();
    });

    it('removes keys saved before they were kept per player', () => {
        const storage = memoryStorage();

        storage.setItem('octane.variables_explorer.keys:https://main.example:9', JSON.stringify({ readKey: KEY, writeKey: KEY }));

        expect(loadRememberedKeys('https://main.example', 9, 4, storage)).toBeNull();
        expect(storage.getItem('octane.variables_explorer.keys:https://main.example:9')).toBeNull();
    });

    it('survives a storage that throws or holds garbage', () => {
        const throwing = {
            ...memoryStorage(),
            getItem: () => {
                throw new Error('denied');
            },
            setItem: () => {
                throw new Error('denied');
            }
        } as Storage;
        const garbage = memoryStorage();
        garbage.setItem(rememberedKeysStorageKey('https://main.example', 9, 3), '{not json');

        expect(() => saveRememberedKeys(connection, true, 3, throwing)).not.toThrow();
        expect(loadRememberedKeys('https://main.example', 9, 3, throwing)).toBeNull();
        expect(loadRememberedKeys('https://main.example', 9, 3, garbage)).toBeNull();
    });
});

describe('explorer data helpers', () => {
    const variables: WebApiVariable[] = [
        { name: 'score', scope: 'user', hasValue: true, textConnected: false },
        { name: 'vip', scope: 'user', hasValue: false, textConnected: false },
        { name: 'level', scope: 'user', hasValue: true, textConnected: true },
        { name: 'lamp', scope: 'furni', hasValue: true, textConnected: false }
    ];

    it('lists a profile by name and hides values of value-less variables', () => {
        const entries = profileToEntries({ variables: { vip: { createdAt: 1, updatedAt: 1 }, score: { value: 12, createdAt: 2, updatedAt: 3 } } }, variables);

        expect(entries).toEqual([
            { name: 'score', hasValue: true, value: 12, createdAt: 2, updatedAt: 3 },
            { name: 'vip', hasValue: false, value: null, createdAt: 1, updatedAt: 1 }
        ]);
        expect(profileToEntries(null, variables)).toEqual([]);
    });

    it('offers only variables of the scope the holder does not have', () => {
        const entries = profileToEntries({ variables: { score: { value: 1, createdAt: 0, updatedAt: 0 } } }, variables);

        expect(giveableVariables(variables, 'user', entries).map((variable) => variable.name)).toEqual(['level', 'vip']);
    });

    it('turns an api entry into a holder row', () => {
        const holder = webApiEntryToHolder({ entityId: 7, value: 3, createdAt: 100, updatedAt: 200 }, 'furni', 'wall-items');

        expect(holder).toMatchObject({
            entityType: 2,
            entityId: 7,
            entityName: 'Wall furni #7',
            storage: { value: 3, creationTime: 100_000, lastUpdateTime: 200_000 }
        });
        expect(holder.storage.creationTimeStr).not.toBe('');
        expect(webApiEntryToHolder({ entityId: 4, name: 'Bob', createdAt: 0, updatedAt: 0 }, 'user', 'users').entityName).toBe('Bob');
        expect(webApiEntryToHolder({ entityId: 9, createdAt: 0, updatedAt: 0 }, 'furni', 'furni-bc').entityName).toBe('Builders Club floor furni #9');
    });

    it("uses Habbo's furni kinds", () => {
        expect(targetKindsOf('furni')).toEqual(['furni', 'wall-items', 'furni-bc', 'wall-items-bc']);
        expect(targetKindsOf('user')).toEqual(['users', 'pets', 'bots']);
        expect(holderScopeOfKind('wall-items-bc')).toBe('furni');
        expect(holderScopeOfKind('pets')).toBe('user');
        expect(isWallTargetKind('wall-items')).toBe(true);
        expect(isWallTargetKind('wall-items-bc')).toBe(true);
        expect(isWallTargetKind('furni')).toBe(false);
    });

    it('parses 32-bit integers only', () => {
        expect(parseInt32('-15')).toBe(-15);
        expect(parseInt32(' 2147483647 ')).toBe(2147483647);
        expect(parseInt32('2147483648')).toBeNull();
        expect(parseInt32('1.5')).toBeNull();
        expect(parseInt32('')).toBeNull();
    });

    it("explains Habbo's error codes", () => {
        expect(explorerErrorMessage(new VariablesWebApiError(429, 'wired.variables.too_many_requests', 'x', 12))).toBe('Too many requests. Try again in 12 s.');
        expect(explorerErrorMessage(new VariablesWebApiError(403, 'wired.variables.key_invalid', 'x'))).toBe('The key was not accepted.');
        expect(explorerErrorMessage(new VariablesWebApiError(403, 'wired.variables.bulk_delete_not_enabled', 'x'))).toBe(
            'This write key may not bulk delete. Allow mass deletion in the Web API add-on first.'
        );
        expect(explorerErrorMessage(new VariablesWebApiError(403, 'wired.variables.user_not_participating', 'x'))).toBe(
            'That user is not in the room and has no saved variables in it.'
        );
        expect(explorerErrorMessage(new VariablesWebApiError(0, 'no_key', 'A write key is needed'))).toBe('A write key is needed');
        expect(explorerErrorMessage(new VariablesWebApiError(418, 'something.new', 'something.new'))).toBe('something.new');
    });
});

describe('remembered keys and accounts', () => {
    const own = rememberedKeysStorageKey(HOTELS[0].url, 5, 7);
    const other = rememberedKeysStorageKey(HOTELS[0].url, 5, 17);
    const legacy = `octane.variables_explorer.keys:${HOTELS[0].url}:5`;
    const left = () => [own, other, legacy, 'unrelated'].filter((key) => localStorage.getItem(key) !== null);

    afterEach(() => {
        localStorage.clear();
        clearSessionLifecycleForTests();
    });

    it('a sign-in removes the keys of other accounts and those of older clients', () => {
        for (const key of [own, other, legacy, 'unrelated']) localStorage.setItem(key, '{}');

        observeSession({ phase: 'connected', authenticated: true, userId: 7 });
        expect(left()).toEqual([own, 'unrelated']);

        observeSession({ phase: 'connected', authenticated: true, userId: 8 });
        expect(left()).toEqual(['unrelated']);
    });

    it('a lost connection keeps them, a logout removes all', () => {
        for (const key of [own, 'unrelated']) localStorage.setItem(key, '{}');

        observeSession({ phase: 'connected', authenticated: true, userId: 7 });
        observeSession({ phase: 'disconnected', authenticated: false, userId: 7 });
        expect(left()).toEqual([own, 'unrelated']);

        removeRememberedKeys();
        expect(left()).toEqual(['unrelated']);
    });
});
