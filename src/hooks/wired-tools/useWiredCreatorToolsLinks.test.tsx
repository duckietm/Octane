/* @vitest-environment jsdom */
import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useWiredCreatorToolsLinks } from './useWiredCreatorToolsLinks';

const trackers = () => vi.mocked(AddLinkEventTracker).mock.calls.map(([tracker]) => tracker as ILinkEventTracker);
const open = (url: string) => {
    const tracker = trackers().findLast((candidate) => url.startsWith(candidate.eventUrlPrefix));

    act(() => tracker.linkReceived(url));
};

const options = () => ({
    canInspect: true,
    refreshSelectedFurni: vi.fn(),
    refreshSelectedUser: vi.fn(),
    simpleAlert: vi.fn(),
    setPendingVariableName: vi.fn()
});

afterEach(() => {
    // Unmount before the store reset, or the mounted hook re-renders after the file's jsdom is gone.
    cleanup();
    vi.mocked(AddLinkEventTracker).mockClear();
    useWiredCreatorToolsUiStore.setState({ isVisible: false, activeTab: 'monitor', isRoomLogsOpen: false });
});

describe('the links of the Wired creator tools', () => {
    it('shows, hides and toggles the menu, toggling onto the monitor tab', () => {
        renderHook(() => useWiredCreatorToolsLinks(options()));

        open('wired-tools/open');
        expect(useWiredCreatorToolsUiStore.getState().isVisible).toBe(true);
        open('wired-tools/hide');
        expect(useWiredCreatorToolsUiStore.getState().isVisible).toBe(false);

        useWiredCreatorToolsUiStore.setState({ activeTab: 'variables' });
        open('wired-tools/toggle');
        expect(useWiredCreatorToolsUiStore.getState()).toMatchObject({ isVisible: true, activeTab: 'monitor' });
    });

    it('inspects a furni or a user from a link', () => {
        const callbacks = options();
        renderHook(() => useWiredCreatorToolsLinks(callbacks));

        open('wired-tools/inspection/furni/12/10');
        expect(callbacks.refreshSelectedFurni).toHaveBeenCalledWith(12, 10);
        expect(useWiredCreatorToolsUiStore.getState()).toMatchObject({ isVisible: true, activeTab: 'inspection', inspectionType: 'furni' });

        open('wired-tools/inspection/user/4');
        expect(callbacks.refreshSelectedUser).toHaveBeenCalledWith(4);
        expect(useWiredCreatorToolsUiStore.getState().inspectionType).toBe('user');
    });

    it('opens a tab, remembers the variable a variables link names, and opens the room log', () => {
        const callbacks = options();
        renderHook(() => useWiredCreatorToolsLinks(callbacks));

        open('wired-tools/tab/variables/points/total');
        expect(useWiredCreatorToolsUiStore.getState().activeTab).toBe('variables');
        expect(callbacks.setPendingVariableName).toHaveBeenCalledWith('points/total');

        useWiredCreatorToolsUiStore.setState({ isVisible: false });
        open('wired-tools/logs');
        expect(useWiredCreatorToolsUiStore.getState()).toMatchObject({ isVisible: true, activeTab: 'monitor', isRoomLogsOpen: true });
    });

    it('translates the official wiredmenu links, but only alerts without read permission', () => {
        const callbacks = options();
        const { rerender } = renderHook((props) => useWiredCreatorToolsLinks(props), { initialProps: callbacks });

        open('wiredmenu/logs');
        expect(useWiredCreatorToolsUiStore.getState().isRoomLogsOpen).toBe(true);
        expect(callbacks.simpleAlert).not.toHaveBeenCalled();

        rerender({ ...callbacks, canInspect: false });
        open('wiredmenu/open');
        expect(callbacks.simpleAlert).toHaveBeenCalledOnce();
    });

    it('stops listening when it unmounts', () => {
        const { unmount } = renderHook(() => useWiredCreatorToolsLinks(options()));
        vi.mocked(RemoveLinkEventTracker).mockClear();

        unmount();

        expect(RemoveLinkEventTracker).toHaveBeenCalledTimes(2);
    });
});
