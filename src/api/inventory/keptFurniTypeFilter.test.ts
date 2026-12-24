/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { FURNI_MAIN_FILTER, keptFurniTypeFilter } from './FurnitureFilter';

describe('keptFurniTypeFilter', () => {
    it('keeps a type filter the new main filter also has', () => {
        expect(keptFurniTypeFilter(FURNI_MAIN_FILTER.WALL, 'tradable')).toBe('tradable');
        expect(keptFurniTypeFilter(FURNI_MAIN_FILTER.WALL, 'sittable')).toBe('any');
    });
});
