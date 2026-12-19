import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { useEffect, useRef } from 'react';
import { LocalizeText, NotificationAlertType } from '../../api';
import { TABS } from '../../components/wired-tools/WiredCreatorTools.constants';
import type { WiredToolsTab } from '../../components/wired-tools/WiredCreatorTools.types';
import { translateWiredMenuLink } from '../../components/wired-tools/WiredMenuLinks';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';

export interface WiredCreatorToolsLinksOptions {
    /** Whether the player may read the room's wired; without it every wiredmenu link only alerts. */
    canInspect: boolean;
    refreshSelectedFurni: (objectId: number, category: number) => void;
    refreshSelectedUser: (roomIndex: number) => void;
    simpleAlert: ((message: string, type?: string, clickUrl?: string, clickUrlText?: string, title?: string) => void) | null;
    /** A variables link names the variable to open once the catalogue has it. */
    setPendingVariableName: (name: string) => void;
}

/**
 * The links that open the Wired creator tools: our own `wired-tools/...` (show, open, hide, toggle, invalid,
 * inspection/furni|user, logs, selfdonation, tab) and the official `wiredmenu/...` ones, which are translated to ours.
 */
export const useWiredCreatorToolsLinks = ({
    canInspect,
    refreshSelectedFurni,
    refreshSelectedUser,
    simpleAlert,
    setPendingVariableName
}: WiredCreatorToolsLinksOptions) => {
    const setIsVisible = useWiredCreatorToolsUiStore((s) => s.setIsVisible);
    const setActiveTab = useWiredCreatorToolsUiStore((s) => s.setActiveTab);
    const setInspectionType = useWiredCreatorToolsUiStore((s) => s.setInspectionType);
    const setIsRoomLogsOpen = useWiredCreatorToolsUiStore((s) => s.setIsRoomLogsOpen);
    const setIsSelfDonationOpen = useWiredCreatorToolsUiStore((s) => s.setIsSelfDonationOpen);
    const canInspectRef = useRef(false);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setActiveTab('monitor');
                        setIsVisible(true);
                        return;
                    case 'open':
                        // wiredmenu/open: the menu on its current tab.
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => {
                            const nextValue = !prevValue;

                            if (nextValue) setActiveTab('monitor');

                            return nextValue;
                        });
                        return;
                    case 'invalid':
                        if (simpleAlert)
                            simpleAlert(
                                LocalizeText('wiredmenu.invalid_room.desc'),
                                NotificationAlertType.ALERT,
                                null,
                                null,
                                LocalizeText('wiredmenu.invalid_room.title')
                            );
                        return;
                    case 'inspection':
                        if (parts.length > 3) {
                            switch (parts[2]) {
                                case 'furni': {
                                    const objectId = parseInt(parts[3], 10);
                                    const category = parseInt(parts[4] ?? '-1', 10);

                                    if (Number.isInteger(objectId) && Number.isInteger(category)) {
                                        setInspectionType('furni');
                                        refreshSelectedFurni(objectId, category);
                                        setActiveTab('inspection');
                                        setIsVisible(true);
                                    }
                                    return;
                                }
                                case 'user': {
                                    const roomIndex = parseInt(parts[3], 10);

                                    if (Number.isInteger(roomIndex)) {
                                        setInspectionType('user');
                                        refreshSelectedUser(roomIndex);
                                        setActiveTab('inspection');
                                        setIsVisible(true);
                                    }
                                    return;
                                }
                            }
                        }
                        return;
                    case 'logs':
                        // The log action's header button: the room log window. As the official menu does, a closed
                        // menu is shown first, on its monitor tab.
                        setIsVisible((prevValue) => {
                            if (!prevValue) setActiveTab('monitor');

                            return true;
                        });
                        setIsRoomLogsOpen(true);
                        return;
                    case 'selfdonation':
                        // selfdonation/open: the sandbox donation tool (the server decides who may use it).
                        setIsSelfDonationOpen(true);
                        return;
                    case 'tab':
                        if (parts.length > 2) {
                            const tab = parts[2] as WiredToolsTab;

                            if (TABS.some((entry) => entry.key === tab)) setActiveTab(tab);
                            if (tab === 'variables' && parts.length > 3) setPendingVariableName(parts.slice(3).join('/'));
                        }
                        setIsVisible(true);
                        return;
                }
            },
            eventUrlPrefix: 'wired-tools/'
        };

        AddLinkEventTracker(linkTracker);

        // The official wired menu links (notifications, other windows) land on the same handler.
        const wiredMenuTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                // Without read permission every wired menu link only alerts.
                if (!canInspectRef.current) {
                    linkTracker.linkReceived('wired-tools/invalid');
                    return;
                }

                const translated = translateWiredMenuLink(url);

                if (translated) linkTracker.linkReceived(translated);
            },
            eventUrlPrefix: 'wiredmenu/'
        };

        AddLinkEventTracker(wiredMenuTracker);

        return () => {
            RemoveLinkEventTracker(linkTracker);
            RemoveLinkEventTracker(wiredMenuTracker);
        };
    }, [refreshSelectedFurni, refreshSelectedUser, simpleAlert, setIsRoomLogsOpen]);

    useEffect(() => {
        canInspectRef.current = canInspect;
    }, [canInspect]);
};
