import { GetConfiguration } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GetRenamedSwitch } from './GetConfigurationValue';

const config = new Map<string, unknown>();

describe('GetRenamedSwitch', () => {
    beforeEach(() => {
        config.clear();
        vi.mocked(GetConfiguration).mockReturnValue({
            definitions: config,
            getValue: (key: string, fallback: unknown) => (config.has(key) ? config.get(key) : fallback)
        } as never);
    });

    it('reads the new name', () => {
        config.set('hc.enabled', false);

        expect(GetRenamedSwitch('hc.enabled', 'hc.disabled')).toBe(false);
    });

    it('reads the older name inverted when a hotel only set that one', () => {
        config.set('hc.disabled', true);

        expect(GetRenamedSwitch('hc.enabled', 'hc.disabled')).toBe(false);
    });

    it('lets the new name win over the older one', () => {
        config.set('hc.enabled', true);
        config.set('hc.disabled', true);

        expect(GetRenamedSwitch('hc.enabled', 'hc.disabled')).toBe(true);
    });

    it('answers the fallback when neither name is set', () => {
        expect(GetRenamedSwitch('hc.enabled', 'hc.disabled')).toBe(true);
        expect(GetRenamedSwitch('toolbar.quests.enabled', 'toolbar.hide.quests', false)).toBe(false);
    });
});
