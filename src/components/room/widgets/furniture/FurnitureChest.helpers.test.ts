// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({ values: {} as Record<string, unknown> }));

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    GetConfigurationValue: (key: string, fallback: unknown) => (key in config.values ? config.values[key] : fallback)
}));

const { CAPACITY_INFO_RULES, configNumber, LOCK_INFO_RULES, plainText } = await import('./FurnitureChest.helpers');

describe('the wired chest helpers', () => {
    it('shows a rule text without its markup on the phone card', () => {
        expect(plainText('Only <b>you</b> can <i>open</i> it')).toBe('Only you can open it');
    });

    it('reads a number from the configuration, and nothing else', () => {
        config.values = { 'chest.a': 25, 'chest.b': '25', 'chest.c': Number.NaN };

        expect(configNumber('chest.a')).toBe(25);
        expect(configNumber('chest.b')).toBeNull();
        expect(configNumber('chest.c')).toBeNull();
        expect(configNumber('chest.missing')).toBeNull();
    });

    it('lists the official lock and capacity rule texts', () => {
        expect(LOCK_INFO_RULES).toHaveLength(7);
        expect(CAPACITY_INFO_RULES[3]).toBe('wiredchests.capacity_info.rule_4');
    });
});
