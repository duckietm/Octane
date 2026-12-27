import { afterEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({ contextVisible: true }));

vi.mock('../octane', () => ({ GetConfigurationValue: () => config.contextVisible }));

import { visibleWiredTargets } from './WiredContextTarget';

const TARGETS = ['furni', 'user', 'global', 'context'];

describe('visibleWiredTargets', () => {
    afterEach(() => {
        config.contextVisible = true;
    });

    it('offers every holder type by default', () => {
        expect(visibleWiredTargets(TARGETS, 'user')).toEqual(TARGETS);
    });

    it('leaves the context out when the hotel hides it', () => {
        config.contextVisible = false;
        expect(visibleWiredTargets(TARGETS, 'user')).toEqual(['furni', 'user', 'global']);
        expect(visibleWiredTargets([{ key: 'user' }, { key: 'context' }], 'user')).toEqual([{ key: 'user' }]);
    });

    it('keeps the context for a box that uses it already', () => {
        config.contextVisible = false;
        expect(visibleWiredTargets(TARGETS, 'context')).toEqual(TARGETS);
    });
});
