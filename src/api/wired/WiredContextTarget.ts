import { GetConfigurationValue } from '../octane';

/**
 * The holder types a wired editor offers for a variable. AIR DefaultElement.mergedSourceOptions: with
 * `wired.variables.context_visible` off the context is left out, except in a box that already uses it.
 */
export const visibleWiredTargets = <T extends string | { key: string }>(targets: readonly T[], selected: string): T[] => {
    if (selected === 'context' || GetConfigurationValue<boolean>('wired.variables.context_visible', true) !== false) return [...targets];

    return targets.filter((target) => (typeof target === 'string' ? target : target.key) !== 'context');
};
