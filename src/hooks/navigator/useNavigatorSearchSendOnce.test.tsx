import { NavigatorSearchComposer } from '@octane/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNavigatorUiStore } from './navigatorUiStore';
import { useNavigatorSearch } from './useNavigatorSearch';

const sent: unknown[] = [];

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));

const searches = () => sent.filter((composer) => composer instanceof NavigatorSearchComposer).length;

describe('useNavigatorSearch sends each search once', () => {
    beforeEach(() => {
        sent.length = 0;
        useNavigatorUiStore.setState({ isVisible: false, needsSearch: false, currentTabCode: '', currentFilter: '' });
    });

    afterEach(cleanup);

    it('sends a saved search (new tab and filter, then the navigator opens) once', () => {
        renderHook(() => useNavigatorSearch());

        act(() => {
            useNavigatorUiStore.setState({ currentTabCode: 'hotel_view', currentFilter: 'roomname:cafe' });
            useNavigatorUiStore.getState().show();
        });

        expect(searches()).toBe(1);
        expect(useNavigatorUiStore.getState().needsSearch).toBe(false);
    });

    it('sends again when the navigator is opened on the same search, and for a new filter', () => {
        renderHook(() => useNavigatorSearch());

        act(() => useNavigatorUiStore.setState({ currentTabCode: 'hotel_view', currentFilter: '' }));
        act(() => useNavigatorUiStore.getState().show());
        act(() => useNavigatorUiStore.setState({ currentFilter: 'cafe' }));

        expect(searches()).toBe(3);
    });
});
