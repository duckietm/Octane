import type { IRoomSession } from '@octane/renderer';
import { type FC, useEffect } from 'react';
import {
    CreateLinkEvent,
    decodeUserVariableHolder,
    findUserVariableHolderData,
    GetUserProfile,
    localizeWithFallback,
    type WiredVariableCatalog
} from '../../api';
import wiredGlobalPlaceholderImage from '../../assets/images/wiredtools/wired_global_placeholder.png';
import { LayoutAvatarImageView, LayoutPetImageView, LayoutRoomObjectImageView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { raiseWindow } from '../../common/draggable-window/DraggableWindow';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useWiredManagedHolder } from '../../hooks/wired-tools/useWiredManagedHolder';
import type { ManagedHolder } from './WiredCreatorTools.types';
import { WiredVariableHolderPanelView } from './WiredVariableHolderPanelView';
import {
    findFurniHolder,
    managedHolderInfoLines,
    managedHolderPanelTitle,
    managedHolderWarningText,
    permanentHolderInfoLines
} from './WiredVariableManage.helpers';

const WINDOW_KEY = 'wired-variable-management-entry';
const HELP_PAGE = 'habbopages/wct_uservars';

export interface WiredManagedHolderViewProps {
    holder: ManagedHolder;
    /** Counts how often the window was asked for: each time it comes on top. */
    request: number;
    roomSession: IRoomSession | null;
    canInspect: boolean;
    canModify: boolean;
    catalog: WiredVariableCatalog;
    onClose: () => void;
}

/** One holder of a variable: who it is and the variables it has, opened by "Manage" in the owners window. */
export const WiredManagedHolderView: FC<WiredManagedHolderViewProps> = ({ holder, request, roomSession, canInspect, canModify, catalog, onClose }) => {
    const managed = useWiredManagedHolder({ holder, roomSession, canInspect, canModify, catalog });
    const { permanentHolder } = managed;

    useEffect(() => {
        if (request) raiseWindow(WINDOW_KEY);
    }, [request]);

    const preview = () => {
        if (holder.type === 'global' || holder.type === 'context')
            return (
                <img
                    alt={localizeWithFallback('octane.wired_tools.global_placeholder', 'Global placeholder')}
                    className="max-w-full max-h-full object-contain p-3"
                    src={wiredGlobalPlaceholderImage}
                />
            );

        if (holder.type === 'furni') {
            const furni = roomSession ? findFurniHolder(roomSession.roomId, holder.entityId) : null;

            if (!furni || !roomSession) return null;

            return (
                <LayoutRoomObjectImageView category={furni.category} room={{ width: 94, height: 94 }} objectId={holder.entityId} roomId={roomSession.roomId} />
            );
        }

        const decoded = decodeUserVariableHolder(holder.entityId);
        const figure = permanentHolder?.figure || findUserVariableHolderData(roomSession?.userDataManager, holder.entityId)?.figure;

        if (!figure) return null;
        if (decoded?.kind === 'pet') return <LayoutPetImageView direction={2} figure={figure} />;
        if (decoded?.kind === 'bot') return <LayoutAvatarImageView headOnly direction={2} figure={figure} />;

        return (
            <BaseButton
                aria-label={localizeWithFallback('infostand.link.profile', 'Profile')}
                className="octane-wired-holder__profile"
                onClick={() => GetUserProfile(holder.entityId)}
            >
                <LayoutAvatarImageView headOnly direction={2} figure={figure} />
            </BaseButton>
        );
    };

    return (
        <NativeTextTree>
            <WiredVariableHolderPanelView
                canGive={managed.canGive}
                canRemove={managed.canRemove}
                giveVariables={managed.giveVariables}
                infoLines={permanentHolder ? permanentHolderInfoLines(permanentHolder) : managedHolderInfoLines(holder, roomSession)}
                isLoading={managed.isLoading}
                objectKey={managed.objectKey}
                preview={preview()}
                rows={managed.rows}
                selectedId={managed.selectedId}
                title={managedHolderPanelTitle(holder.type)}
                uniqueKey={WINDOW_KEY}
                variablesTitle={
                    holder.type === 'global'
                        ? localizeWithFallback('octane.wired_tools.room_variables', 'Room variables:')
                        : localizeWithFallback('wiredmenu.variable_management_detail.variables', 'Assigned variables:')
                }
                warningText={managedHolderWarningText(holder.type)}
                onChangeValue={managed.changeValue}
                onClose={onClose}
                onGive={managed.give}
                onHelp={() => CreateLinkEvent(HELP_PAGE)}
                onRefresh={managed.refresh}
                onRemove={managed.remove}
                onSelect={managed.select}
            />
        </NativeTextTree>
    );
};
