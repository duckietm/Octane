import { GetRoomEngine, GetStage, type IRoomSession, type IWiredVariableData, RoomObjectCategory } from '@octane/renderer';
import { useEffect, useMemo } from 'react';
import {
    AddAnimationTickerCallback,
    findUserVariableHolderData,
    GetRoomObjectBounds,
    GetRoomObjectScreenLocation,
    localizeWithFallback,
    NotificationBubbleType,
    WiredSelectionVisualizer,
    wiredVariableValueText
} from '../../api';
import { WIRED_OFFICIAL_TARGET_USER } from '../../api/wired/WiredVariableTargets';
import { exceedsVariableHighlightLimit } from '../../components/wired-tools/WiredCreatorTools.helpers';
import type { VariableHighlightOverlay, VariableHighlightTarget } from '../../components/wired-tools/WiredCreatorTools.types';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useNotificationActions } from '../notification';
import { useWiredVariableHolders } from './useWiredVariableHolders';

const { setIsVariableHighlightActive, setVariableHighlightOverlays } = useWiredCreatorToolsUiStore.getState();

export interface WiredVariableHighlightOptions {
    roomSession: IRoomSession | null;
    /** The Variables tab is on screen; the highlight only draws there. */
    isViewing: boolean;
    /** The chosen variable when it can be highlighted, else null. The mode stays on for the next one that can. */
    variable: IWiredVariableData | null;
}

/**
 * AIR's variable highlight: every holder in the room of the chosen variable glows, with the value over it when it
 * has one. The holders come from the server while the highlight draws.
 */
export const useWiredVariableHighlight = ({ roomSession, isViewing, variable }: WiredVariableHighlightOptions) => {
    const { showSingleBubble = null } = useNotificationActions();
    const isActive = useWiredCreatorToolsUiStore((s) => s.isVariableHighlightActive) && isViewing && !!variable && !!roomSession;
    const holders = useWiredVariableHolders(isActive ? variable.variableId : null, roomSession?.roomId ?? 0);
    const targets = useMemo((): VariableHighlightTarget[] => {
        if (!isActive || !roomSession || !variable || !holders) return [];

        const found: VariableHighlightTarget[] = [];

        for (const holder of holders) {
            const text = variable.hasValue ? wiredVariableValueText(variable, holder.value).text : '';

            if (variable.variableTarget === WIRED_OFFICIAL_TARGET_USER) {
                const roomIndex = Number(findUserVariableHolderData(roomSession.userDataManager, holder.objectId)?.roomIndex ?? -1);

                if (roomIndex >= 0) found.push({ category: RoomObjectCategory.UNIT, objectId: roomIndex, text });

                continue;
            }

            const category = [RoomObjectCategory.FLOOR, RoomObjectCategory.WALL].find((entry) =>
                GetRoomEngine().getRoomObject(roomSession.roomId, holder.objectId, entry)
            );

            if (category !== undefined) found.push({ category, objectId: holder.objectId, text });
        }

        return found;
    }, [isActive, roomSession, variable, holders]);
    const hasValue = !!variable?.hasValue;
    const isTooMany = isActive && exceedsVariableHighlightLimit(targets.length, hasValue);

    useEffect(() => {
        if (!isTooMany) return;

        showSingleBubble?.(
            localizeWithFallback('wiredmenu.variable_overview.highlight.error.too_many', 'Can not highlight this variable, it has too many holders'),
            NotificationBubbleType.INFO
        );
        setIsVariableHighlightActive(false);
    }, [isTooMany, showSingleBubble]);

    useEffect(() => {
        if (!targets.length || isTooMany) return;

        const objects = targets.map(({ category, objectId }) => ({ category, objectId }));

        WiredSelectionVisualizer.applyVariableHighlightToObjects(objects);

        return () => WiredSelectionVisualizer.clearVariableHighlightFromObjects(objects);
    }, [targets, isTooMany]);

    useEffect(() => {
        const roomId = roomSession?.roomId;
        const labelled = targets.filter((target) => target.text);

        if (!roomId || !labelled.length || isTooMany) return;

        const updateOverlays = () => {
            const stage = GetStage();
            const next: VariableHighlightOverlay[] = [];

            for (const target of labelled) {
                const bounds = GetRoomObjectBounds(roomId, target.objectId, target.category);
                const location = GetRoomObjectScreenLocation(roomId, target.objectId, target.category);

                if (!bounds || !location) continue;

                next.push({
                    ...target,
                    key: `${target.category}:${target.objectId}`,
                    x: Math.max(8, Math.min(Math.round(location.x), stage.width - 8)),
                    y: Math.max(8, Math.min(Math.round(bounds.top), stage.height - 40))
                });
            }

            setVariableHighlightOverlays(next);
        };

        updateOverlays();

        const stop = AddAnimationTickerCallback(updateOverlays);

        return () => {
            stop();
            setVariableHighlightOverlays([]);
        };
    }, [targets, isTooMany, roomSession?.roomId]);
};
