import {
    GetRoomEngine,
    GetSessionDataManager,
    GetStage,
    RoomObjectCategory,
    RoomObjectType,
    RoomObjectVariable,
    WiredErrorLogsClearComposer,
    WiredFurniRuntimeStateRequestComposer
} from '@octane/renderer';
import { type FC, type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AddAnimationTickerCallback,
    canHighlightWiredBoxesFor,
    decodeUserVariableHolder,
    findUserVariableHolderData,
    GetRoomObjectBounds,
    GetRoomObjectScreenLocation,
    getWiredObjectInspectionRequest,
    getWiredObjectInspectionValues,
    IsOwnerOfFloorFurniture,
    LocalizeText,
    localizeWithFallback,
    NotificationBubbleType,
    SendMessageComposer,
    toWiredInspectionAssignments,
    userVariableHolderKey,
    WiredSelectionVisualizer
} from '../../api';
import { HANDHELD_MIN_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { NotificationConfirmItem } from '../../api/notification/NotificationConfirmItem';
import {
    isPersistedWiredVariable,
    WIRED_VARIABLE_TYPE_CREATED,
    WIRED_VARIABLE_TYPE_INTERNAL,
    wiredVariablePickerRows
} from '../../api/wired/WiredVariableCatalog';
import { WIRED_OFFICIAL_TARGET_FURNI, WIRED_OFFICIAL_TARGET_USER } from '../../api/wired/WiredVariableTargets';
import wiredGlobalPlaceholderImage from '../../assets/images/wiredtools/wired_global_placeholder.png';
import wiredMonitorImage from '../../assets/images/wiredtools/wired_monitor.png';
import {
    DraggableWindowPosition,
    LayoutAvatarImageView,
    LayoutPetImageView,
    LayoutRoomObjectImageView,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardTabsItemView,
    OctaneCardTabsView,
    OctaneCardView,
    Text
} from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import {
    useInventoryTrade,
    useNotificationActions,
    useRoom,
    useWiredObjectInspection,
    useWiredPermanentVariables,
    useWiredTools,
    useWiredVariableCatalog,
    useWiredVariableHolders,
    WIRED_PERMANENT_VARIABLE_CREATE,
    WIRED_PERMANENT_VARIABLE_DELETE,
    WIRED_PERMANENT_VARIABLE_SET,
    WIRED_VARIABLE_HOLDERS_POLL_MS
} from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { useWiredCreatorToolsLinks } from '../../hooks/wired-tools/useWiredCreatorToolsLinks';
import { useWiredInspectionSelection } from '../../hooks/wired-tools/useWiredInspectionSelection';
import { useWiredMonitorFeed } from '../../hooks/wired-tools/useWiredMonitorFeed';
import type { IWiredFurniVariableDefinition, IWiredUserVariableDefinition } from '../../hooks/wired-tools/useWiredToolsStore';
import { useVariablesExplorerStore } from '../../state/variablesExplorer';
import { isDerivedVariableItemId } from '../wired/views/WiredVariablePickerData';
import { HandheldWiredInspectionTab } from './handheld/HandheldWiredInspectionTab';
import { HandheldWiredMonitorTab } from './handheld/HandheldWiredMonitorTab';
import { HandheldWiredToolsView } from './handheld/HandheldWiredToolsView';
import { HandheldWiredVariablesTab } from './handheld/HandheldWiredVariablesTab';
import { WiredArrayInspectorView, wiredArrayVariableTypeOf } from './WiredArrayInspectorView';
import { WiredChestsTabView } from './WiredChestsTabView';
import {
    EDITABLE_FURNI_VARIABLES,
    EDITABLE_USER_VARIABLES,
    MONITOR_ERROR_INFO,
    MONITOR_LOG_ORDER,
    TABS,
    WIRED_CLOCK_REFRESH_MS,
    WIRED_FURNI_RUNTIME_ACTION_READ,
    WIRED_VARIABLES_IDLE_POLL_MS,
    WIRED_VARIABLES_LIVE_TABS,
    WIRED_VARIABLES_POLL_MS
} from './WiredCreatorTools.constants';
import {
    buildMonitorLogs,
    clampWiredVariableValue,
    exceedsVariableHighlightLimit,
    formatMonitorSource,
    isStackOnlyVariable,
    normalizeMonitorReason,
    resolveMonitorRoomCounters,
    WIRED_MONITOR_CLEAR_LOGS_TIMEOUT_MS
} from './WiredCreatorTools.helpers';
import type {
    InspectionVariable,
    MonitorLog,
    MonitorLogDetails,
    MonitorStat,
    VariableDefinition,
    VariableHighlightOverlay,
    VariableHighlightTarget,
    VariablesElementType,
    VariableTextValue,
    WiredToolsTab
} from './WiredCreatorTools.types';
import { parseWallLocation } from './WiredInspectionDisplay.helpers';
import { commitInspectionVariableEdit } from './WiredInspectionEdit';
import type { WiredInspectionTabViewProps } from './WiredInspectionTabView';
import { WiredInspectionTabView } from './WiredInspectionTabView';
import { buildFurniInspectionVariables, buildRoomInspectionVariables, buildUserInspectionVariables } from './WiredInspectionVariables';
import { wiredMenuTabKey } from './WiredMenuLinks';
import {
    buildMonitorHistoryRows,
    buildMonitorInfoSections,
    buildMonitorStats,
    filterMonitorHistoryRows,
    resolveMonitorErrorInfo
} from './WiredMonitorDisplay.helpers';
import type { WiredMonitorTabViewProps } from './WiredMonitorTabView';
import { WiredMonitorTabView } from './WiredMonitorTabView';
import { WiredRoomLogsView } from './WiredRoomLogsView';
import { WiredSelfDonationView } from './WiredSelfDonationView';
import { WiredShareTabView } from './WiredShareTabView';
import { WiredToolsSettingsTabView } from './WiredToolsSettingsTabView';
import { VARIABLES_TYPE_TARGET, wiredVariablePropertyRows, wiredVariableToDefinition } from './WiredVariableCatalog.helpers';
import { WiredVariableHolderPanelView } from './WiredVariableHolderPanelView';
import {
    availableHolderDefinitions,
    buildManagedHolderVariableEntries,
    managedHolderFurniCategory as managedHolderFurniCategoryOf,
    managedHolderInfoLines as managedHolderInfoLinesOf,
    managedHolderPanelTitle as managedHolderPanelTitleOf,
    managedHolderWarningText as managedHolderWarningTextOf,
    variableManageCategoryHeader as variableManageCategoryHeaderOf
} from './WiredVariableManage.helpers';
import { HOLDER_TYPE_FURNI, HOLDER_TYPE_USER, type WiredHolderDescription, WiredVariableOwnersView } from './WiredVariableOwnersView';
import type { WiredVariablesTabViewProps } from './WiredVariablesTabView';
import { WiredVariablesTabView } from './WiredVariablesTabView';
import { useWiredCreatorToolsUiStore } from './wiredCreatorToolsUiStore';

/** Our variable types as the official idtype (0 made with a box, 1 internal). */
export const WiredCreatorToolsView: FC = () => {
    const openVariablesExplorer = useVariablesExplorerStore((s) => s.open);
    const isHandheld = useIsHandheld();
    const isVisible = useWiredCreatorToolsUiStore((s) => s.isVisible);
    const setIsVisible = useWiredCreatorToolsUiStore((s) => s.setIsVisible);
    const activeTab = useWiredCreatorToolsUiStore((s) => s.activeTab);
    const setActiveTab = useWiredCreatorToolsUiStore((s) => s.setActiveTab);
    const inspectionType = useWiredCreatorToolsUiStore((s) => s.inspectionType);
    const variablesType = useWiredCreatorToolsUiStore((s) => s.variablesType);
    const setVariablesType = useWiredCreatorToolsUiStore((s) => s.setVariablesType);
    // AIR WiredMenuOverviewTab: a `variable_overview/<name>` link selects that variable once it is known.
    const [pendingVariableName, setPendingVariableName] = useState('');
    const [keepSelected, setKeepSelected] = useState(false);
    const selectedFurni = useWiredCreatorToolsUiStore((s) => s.selectedFurni);
    const selectedFurniLiveState = useWiredCreatorToolsUiStore((s) => s.selectedFurniLiveState);
    const setSelectedFurniLiveState = useWiredCreatorToolsUiStore((s) => s.setSelectedFurniLiveState);
    const selectedUser = useWiredCreatorToolsUiStore((s) => s.selectedUser);
    const selectedUserLiveState = useWiredCreatorToolsUiStore((s) => s.selectedUserLiveState);
    const setSelectedUserLiveState = useWiredCreatorToolsUiStore((s) => s.setSelectedUserLiveState);
    const selectedUserActionVersion = useWiredCreatorToolsUiStore((s) => s.selectedUserActionVersion);
    const [globalClock, setGlobalClock] = useState(Date.now());
    const [roomEnteredAt, setRoomEnteredAt] = useState(Date.now());
    const monitorSnapshot = useWiredCreatorToolsUiStore((s) => s.monitorSnapshot);
    const resetMonitorSnapshot = useWiredCreatorToolsUiStore((s) => s.resetMonitorSnapshot);
    const [selectedMonitorErrorType, setSelectedMonitorErrorType] = useState<string>(null);
    // AIR WiredMenuMonitorTab: "Clear all" stays disabled for CLEAR_LOGS_TIMEOUT after a clear.
    const [isMonitorClearCoolingDown, setIsMonitorClearCoolingDown] = useState(false);
    const [selectedMonitorLogDetails, setSelectedMonitorLogDetails] = useState<MonitorLogDetails>(null);
    const isMonitorHistoryOpen = useWiredCreatorToolsUiStore((s) => s.isMonitorHistoryOpen);
    const setIsMonitorHistoryOpen = useWiredCreatorToolsUiStore((s) => s.setIsMonitorHistoryOpen);
    const isRoomLogsOpen = useWiredCreatorToolsUiStore((s) => s.isRoomLogsOpen);
    const isSelfDonationOpen = useWiredCreatorToolsUiStore((s) => s.isSelfDonationOpen);
    const setIsSelfDonationOpen = useWiredCreatorToolsUiStore((s) => s.setIsSelfDonationOpen);
    const setIsRoomLogsOpen = useWiredCreatorToolsUiStore((s) => s.setIsRoomLogsOpen);
    const isMonitorInfoOpen = useWiredCreatorToolsUiStore((s) => s.isMonitorInfoOpen);
    const setIsMonitorInfoOpen = useWiredCreatorToolsUiStore((s) => s.setIsMonitorInfoOpen);
    const monitorHistorySeverityFilter = useWiredCreatorToolsUiStore((s) => s.monitorHistorySeverityFilter);
    const setMonitorHistorySeverityFilter = useWiredCreatorToolsUiStore((s) => s.setMonitorHistorySeverityFilter);
    const monitorHistoryTypeFilter = useWiredCreatorToolsUiStore((s) => s.monitorHistoryTypeFilter);
    const setMonitorHistoryTypeFilter = useWiredCreatorToolsUiStore((s) => s.setMonitorHistoryTypeFilter);
    const editingVariable = useWiredCreatorToolsUiStore((s) => s.editingVariable);
    const setEditingVariable = useWiredCreatorToolsUiStore((s) => s.setEditingVariable);
    const editingValue = useWiredCreatorToolsUiStore((s) => s.editingValue);
    const setEditingValue = useWiredCreatorToolsUiStore((s) => s.setEditingValue);
    const selectedInspectionVariableKeys = useWiredCreatorToolsUiStore((s) => s.selectedInspectionVariableKeys);
    const setSelectedInspectionVariableKeys = useWiredCreatorToolsUiStore((s) => s.setSelectedInspectionVariableKeys);
    const isInspectionGiveOpen = useWiredCreatorToolsUiStore((s) => s.isInspectionGiveOpen);
    const setIsInspectionGiveOpen = useWiredCreatorToolsUiStore((s) => s.setIsInspectionGiveOpen);
    const inspectionGiveVariableItemId = useWiredCreatorToolsUiStore((s) => s.inspectionGiveVariableItemId);
    const setInspectionGiveVariableItemId = useWiredCreatorToolsUiStore((s) => s.setInspectionGiveVariableItemId);
    const inspectionGiveValue = useWiredCreatorToolsUiStore((s) => s.inspectionGiveValue);
    const setInspectionGiveValue = useWiredCreatorToolsUiStore((s) => s.setInspectionGiveValue);
    const isVariableManageOpen = useWiredCreatorToolsUiStore((s) => s.isVariableManageOpen);
    const setIsVariableManageOpen = useWiredCreatorToolsUiStore((s) => s.setIsVariableManageOpen);
    const isArrayInspectorOpen = useWiredCreatorToolsUiStore((s) => s.isArrayInspectorOpen);
    const setIsArrayInspectorOpen = useWiredCreatorToolsUiStore((s) => s.setIsArrayInspectorOpen);
    const selectedManagedVariableEntry = useWiredCreatorToolsUiStore((s) => s.selectedManagedVariableEntry);
    const setSelectedManagedVariableEntry = useWiredCreatorToolsUiStore((s) => s.setSelectedManagedVariableEntry);
    const selectedManagedHolderVariableId = useWiredCreatorToolsUiStore((s) => s.selectedManagedHolderVariableId);
    const setSelectedManagedHolderVariableId = useWiredCreatorToolsUiStore((s) => s.setSelectedManagedHolderVariableId);
    const editingManagedHolderVariableId = useWiredCreatorToolsUiStore((s) => s.editingManagedHolderVariableId);
    const setEditingManagedHolderVariableId = useWiredCreatorToolsUiStore((s) => s.setEditingManagedHolderVariableId);
    const editingManagedHolderValue = useWiredCreatorToolsUiStore((s) => s.editingManagedHolderValue);
    const setEditingManagedHolderValue = useWiredCreatorToolsUiStore((s) => s.setEditingManagedHolderValue);
    const isManagedGiveOpen = useWiredCreatorToolsUiStore((s) => s.isManagedGiveOpen);
    const setIsManagedGiveOpen = useWiredCreatorToolsUiStore((s) => s.setIsManagedGiveOpen);
    const managedGiveVariableItemId = useWiredCreatorToolsUiStore((s) => s.managedGiveVariableItemId);
    const setManagedGiveVariableItemId = useWiredCreatorToolsUiStore((s) => s.setManagedGiveVariableItemId);
    const managedGiveValue = useWiredCreatorToolsUiStore((s) => s.managedGiveValue);
    const setManagedGiveValue = useWiredCreatorToolsUiStore((s) => s.setManagedGiveValue);
    const isVariableHighlightActive = useWiredCreatorToolsUiStore((s) => s.isVariableHighlightActive);
    const setIsVariableHighlightActive = useWiredCreatorToolsUiStore((s) => s.setIsVariableHighlightActive);
    const variableHighlightOverlays = useWiredCreatorToolsUiStore((s) => s.variableHighlightOverlays);
    const setVariableHighlightOverlays = useWiredCreatorToolsUiStore((s) => s.setVariableHighlightOverlays);
    const variableHighlightObjectsRef = useRef<Array<{ category: number; objectId: number }>>([]);
    const shouldPauseVariableSnapshotRefresh = !!editingVariable || !!editingManagedHolderVariableId || isInspectionGiveOpen || isManagedGiveOpen;
    const selectedVariableKeys = useWiredCreatorToolsUiStore((s) => s.selectedVariableKeys);
    const setSelectedVariableKeys = useWiredCreatorToolsUiStore((s) => s.setSelectedVariableKeys);
    const { roomSession = null } = useRoom('roomSession');
    const { ownUser: tradeOwnUser = null, otherUser: tradeOtherUser = null, isTrading = false } = useInventoryTrade('ownUser', 'otherUser', 'isTrading');
    const {
        roomSettings,
        clearVariableForAllHolders,
        userVariableDefinitions,
        userVariableAssignments,
        furniVariableDefinitions,
        furniVariableAssignments,
        roomVariableDefinitions,
        roomVariableAssignments,
        contextVariableDefinitions,
        requestUserVariables,
        assignUserVariable,
        removeUserVariable,
        updateUserVariableValue,
        assignFurniVariable,
        removeFurniVariable,
        updateFurniVariableValue,
        updateRoomVariableValue
    } = useWiredTools(
        'roomSettings',
        'clearVariableForAllHolders',
        'userVariableDefinitions',
        'userVariableAssignments',
        'furniVariableDefinitions',
        'furniVariableAssignments',
        'roomVariableDefinitions',
        'roomVariableAssignments',
        'contextVariableDefinitions',
        'requestUserVariables',
        'assignUserVariable',
        'removeUserVariable',
        'updateUserVariableValue',
        'assignFurniVariable',
        'removeFurniVariable',
        'updateFurniVariableValue',
        'updateRoomVariableValue'
    );
    const { catalog: variableCatalog, ready: variableCatalogReady, refresh: refreshVariableCatalog } = useWiredVariableCatalog();
    // AIR's inspection tab reads the inspected object's variables from the server (and re-reads them while open).
    const objectInspectionRequest = useMemo(
        () => getWiredObjectInspectionRequest(inspectionType, selectedFurni, selectedUser),
        [inspectionType, selectedFurni?.objectId, selectedUser?.roomIndex]
    );
    const { data: objectInspection, refresh: refreshObjectInspection } = useWiredObjectInspection({
        active: isVisible && activeTab === 'inspection' && !!roomSession?.roomId && roomSettings.canInspect,
        request: objectInspectionRequest
    });
    const [isHighlightingConfiguredWireds, setIsHighlightingConfiguredWireds] = useState(false);
    const canHighlightConfiguredWireds = canHighlightWiredBoxesFor(objectInspection);
    const configuredWiredsKey = canHighlightConfiguredWireds ? objectInspection.configuredInWireds.join(',') : '';

    useEffect(() => {
        if (!isMonitorClearCoolingDown) return;

        const timeout = window.setTimeout(() => setIsMonitorClearCoolingDown(false), WIRED_MONITOR_CLEAR_LOGS_TIMEOUT_MS);

        return () => window.clearTimeout(timeout);
    }, [isMonitorClearCoolingDown]);

    // AIR clears the box highlight when another object is inspected or the tab is left.
    useEffect(() => {
        setIsHighlightingConfiguredWireds(false);
    }, [objectInspectionRequest?.type, objectInspectionRequest?.objectId, activeTab, isVisible]);

    // AIR `onHighlightWiredsClicked`: the wired boxes that have the inspected furni in their furni picks.
    useEffect(() => {
        if (!isHighlightingConfiguredWireds || !configuredWiredsKey) return;

        const objects = configuredWiredsKey.split(',').map((id) => ({ category: RoomObjectCategory.FLOOR, objectId: Number(id) }));

        WiredSelectionVisualizer.applyVariableHighlightToObjects(objects);

        return () => WiredSelectionVisualizer.clearVariableHighlightFromObjects(objects);
    }, [isHighlightingConfiguredWireds, configuredWiredsKey]);
    const { simpleAlert = null, showConfirm = null, showSingleBubble = null } = useNotificationActions();

    const {
        getFurniLiveState,
        getUserLiveState,
        refreshSelectedFurni,
        refreshSelectedUser,
        selectedFurniRuntimeState,
        setSelectedFurniRuntimeState,
        furniInternalRevision,
        setFurniInternalRevision,
        selectedRoomObject,
        selectedUserRoomObject
    } = useWiredInspectionSelection({ roomSession, isVisible, activeTab, inspectionType, keepSelected });

    useWiredMonitorFeed({ roomSession, isVisible, activeTab });

    useEffect(() => {
        const shouldTick = isVisible;

        if (!shouldTick) return;

        setGlobalClock(Date.now());

        const interval = window.setInterval(() => setGlobalClock(Date.now()), WIRED_CLOCK_REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [isVisible, activeTab, inspectionType, roomSession?.roomId]);

    useEffect(() => {
        if (!roomSession?.roomId) return;

        setRoomEnteredAt(Date.now());
    }, [roomSession?.roomId]);

    useEffect(() => {
        resetMonitorSnapshot();
        setSelectedMonitorErrorType(null);
        setSelectedMonitorLogDetails(null);
        setIsMonitorHistoryOpen(false);
        setIsMonitorInfoOpen(false);
        setMonitorHistorySeverityFilter('ALL');
        setMonitorHistoryTypeFilter('ALL');
    }, [roomSession?.roomId]);

    useEffect(() => {
        if (activeTab === 'monitor') return;

        setSelectedMonitorErrorType(null);
        setSelectedMonitorLogDetails(null);
        setIsMonitorHistoryOpen(false);
        setIsMonitorInfoOpen(false);
    }, [activeTab]);

    useEffect(() => {
        if (selectedMonitorErrorType) return;

        setSelectedMonitorLogDetails(null);
    }, [selectedMonitorErrorType]);

    const isLiveVariablesTab = WIRED_VARIABLES_LIVE_TABS.includes(activeTab);

    useEffect(() => {
        if (!isVisible || !roomSession?.roomId || !roomSettings.canInspect || shouldPauseVariableSnapshotRefresh) return;

        requestUserVariables();

        // Live values only on the tabs that show them; nothing while the browser tab is hidden.
        const interval = window.setInterval(
            () => {
                if (!document.hidden) requestUserVariables();
            },
            isLiveVariablesTab ? WIRED_VARIABLES_POLL_MS : WIRED_VARIABLES_IDLE_POLL_MS
        );

        return () => window.clearInterval(interval);
    }, [isVisible, roomSession?.roomId, roomSettings.canInspect, requestUserVariables, shouldPauseVariableSnapshotRefresh, isLiveVariablesTab]);

    useWiredCreatorToolsLinks({ canInspect: !!roomSettings.canInspect, refreshSelectedFurni, refreshSelectedUser, simpleAlert, setPendingVariableName });

    useEffect(() => {
        if (!isVisible || !roomSession?.roomId || !roomSettings.isLoaded || roomSettings.canInspect) return;

        setIsVisible(false);
    }, [isVisible, roomSession?.roomId, roomSettings.isLoaded, roomSettings.canInspect]);

    // AIR WiredErrorInfoView: the name, then the text `wiredmenu.error_info.<id>`; our own rows (and an id without a text) use ours.
    const selectedMonitorErrorInfo = useMemo(
        () => resolveMonitorErrorInfo(selectedMonitorErrorType, selectedMonitorLogDetails?.errorId),
        [selectedMonitorErrorType, selectedMonitorLogDetails?.errorId]
    );
    const monitorRoomStats = useMemo(() => {
        if (!roomSession) return resolveMonitorRoomCounters(null, { floorCount: 0, wallCount: 0, itemLimit: 0, permanentFurniVariables: 0 });

        const roomId = roomSession.roomId;
        const floorObjects = GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.FLOOR);
        const wallObjects = GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.WALL);

        return resolveMonitorRoomCounters(monitorSnapshot.roomStats, {
            floorCount: floorObjects.length,
            wallCount: wallObjects.length,
            itemLimit: Number(roomSession.roomItemLimit ?? 0),
            permanentFurniVariables: [...floorObjects, ...wallObjects].reduce((total, roomObject) => {
                if (!roomObject) return total;

                const customVariables = roomObject.model.getValue<string[]>(RoomObjectVariable.FURNITURE_CUSTOM_VARIABLES);

                return total + (customVariables?.length ?? 0);
            }, 0)
        });
    }, [roomSession, globalClock, monitorSnapshot.roomStats]);
    const selectedMonitorDetailSource = useMemo(() => {
        if (!selectedMonitorLogDetails) return '';

        return formatMonitorSource(selectedMonitorLogDetails.sourceLabel, selectedMonitorLogDetails.sourceId);
    }, [selectedMonitorLogDetails]);
    const monitorHistoryTypeOptions = useMemo(() => {
        return ['ALL', ...Array.from(new Set([...MONITOR_LOG_ORDER, ...monitorSnapshot.history.map((entry) => entry.type)]))];
    }, [monitorSnapshot.history]);
    // Official VariableHolderPreviewer: preview_instruction_furni / preview_instruction_user.
    const previewPlaceholder = useMemo(() => {
        switch (inspectionType) {
            case 'furni':
                return localizeWithFallback('wiredmenu.inspection.preview_furni_instruction', 'Select a furni');
            case 'user':
                return localizeWithFallback('wiredmenu.inspection.preview_user_instruction', 'Select a user');
            default:
                return localizeWithFallback('wiredmenu.table.empty', 'Nothing to display');
        }
    }, [inspectionType]);
    const monitorStats = useMemo<MonitorStat[]>(
        () => buildMonitorStats(monitorSnapshot, monitorRoomStats, !!roomSession),
        [roomSession, monitorRoomStats, monitorSnapshot]
    );
    // AIR's error list (15) in the server's order, with the latest detail of each row from our monitor packet (5101).
    const monitorLogs = useMemo<MonitorLog[]>(
        () => buildMonitorLogs(monitorSnapshot.errors, monitorSnapshot.logs, globalClock),
        [monitorSnapshot.errors, monitorSnapshot.logs, globalClock]
    );
    const monitorHistoryRows = useMemo(() => buildMonitorHistoryRows(monitorSnapshot.history), [monitorSnapshot.history]);
    const filteredMonitorHistoryRows = useMemo(
        () => filterMonitorHistoryRows(monitorHistoryRows, monitorHistorySeverityFilter, monitorHistoryTypeFilter),
        [monitorHistoryRows, monitorHistorySeverityFilter, monitorHistoryTypeFilter]
    );
    const monitorInfoSections = useMemo(() => buildMonitorInfoSections(monitorSnapshot, monitorRoomStats), [monitorSnapshot, monitorRoomStats]);
    const selectedFurnitureData = useMemo(() => {
        if (!selectedRoomObject || !selectedFurni) return null;

        const typeId = selectedRoomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID);

        if (selectedFurni.category === RoomObjectCategory.WALL) return GetSessionDataManager().getWallItemData(typeId);

        return GetSessionDataManager().getFloorItemData(typeId);
    }, [selectedRoomObject, selectedFurni]);
    const currentWallLocationString = useMemo(() => {
        if (!roomSession || !selectedFurni || selectedFurni.category !== RoomObjectCategory.WALL || !selectedRoomObject) return null;

        const wallGeometry = GetRoomEngine().getLegacyWallGeometry(roomSession.roomId);

        if (!wallGeometry) return null;

        const angle = (((Math.round(selectedRoomObject.getDirection().x / 45) % 8) + 8) % 8) * 45;

        return wallGeometry.getOldLocationString(selectedRoomObject.getLocation(), angle);
    }, [roomSession, selectedFurni, selectedRoomObject, selectedFurniLiveState]);
    const parsedWallLocation = useMemo(() => parseWallLocation(currentWallLocationString), [currentWallLocationString]);
    const wallItemOffset = useMemo(() => {
        if (!parsedWallLocation) return null;

        return `${parsedWallLocation.localX},${parsedWallLocation.localY}`;
    }, [parsedWallLocation]);
    const canEditInspection = roomSettings.canModify;
    const roomVariableAssignmentMap = useMemo(() => {
        return new Map(roomVariableAssignments.map((assignment) => [assignment.variableItemId, assignment]));
    }, [roomVariableAssignments]);
    const roomCustomVariableDefinitions = useMemo(() => {
        return [...roomVariableDefinitions].sort(
            (left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }) || left.itemId - right.itemId
        );
    }, [roomVariableDefinitions]);
    const roomCustomVariableDefinitionMap = useMemo(() => {
        return new Map(roomCustomVariableDefinitions.map((definition) => [definition.name, definition]));
    }, [roomCustomVariableDefinitions]);
    const inspectedRoomValues = useMemo(() => getWiredObjectInspectionValues(objectInspection, 'room'), [objectInspection]);
    const selectedFurniAssignments = useMemo(() => {
        if (!selectedFurni) return [];

        return toWiredInspectionAssignments(getWiredObjectInspectionValues(objectInspection, 'furni'));
    }, [selectedFurni, objectInspection]);
    const selectedFurniAssignmentMap = useMemo(() => {
        return new Map(selectedFurniAssignments.map((assignment) => [assignment.variableItemId, assignment]));
    }, [selectedFurniAssignments]);
    const selectedFurniCustomVariableDefinitions = useMemo(() => {
        if (!selectedFurniAssignments.length) return [];

        return furniVariableDefinitions
            .filter((definition) => selectedFurniAssignmentMap.has(definition.itemId))
            .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }) || left.itemId - right.itemId);
    }, [selectedFurniAssignments, selectedFurniAssignmentMap, furniVariableDefinitions]);
    const selectedFurniCustomVariableDefinitionMap = useMemo(() => {
        return new Map(selectedFurniCustomVariableDefinitions.map((definition) => [definition.name, definition]));
    }, [selectedFurniCustomVariableDefinitions]);
    const furniVariables = useMemo(
        () =>
            buildFurniInspectionVariables({
                selectedFurni,
                selectedRoomObject,
                selectedFurnitureData,
                selectedFurniLiveState,
                getFurniLiveState,
                selectedFurniRuntimeState,
                wallItemOffset,
                canEditInspection,
                selectedFurniCustomVariableDefinitions,
                selectedFurniAssignmentMap
            }),
        // furniInternalRevision: the room object's own values (gravity) changed.
        [
            selectedFurni,
            selectedFurniLiveState,
            selectedRoomObject,
            selectedFurnitureData,
            wallItemOffset,
            canEditInspection,
            selectedFurniCustomVariableDefinitions,
            selectedFurniAssignmentMap,
            selectedFurniRuntimeState,
            furniInternalRevision
        ]
    );
    const canEditSelectedUser = useMemo(() => {
        return !!selectedUser && !!roomSession && roomSettings.canModify;
    }, [selectedUser, roomSession, roomSettings.canModify]);
    const selectedUserHolderKey = selectedUser ? userVariableHolderKey(selectedUser.kind, selectedUser.userId) : 0;
    const selectedUserAssignments = useMemo(() => {
        if (!selectedUserHolderKey) return [];

        return toWiredInspectionAssignments(getWiredObjectInspectionValues(objectInspection, 'user'));
    }, [selectedUserHolderKey, objectInspection]);
    const selectedUserAssignmentMap = useMemo(() => {
        return new Map(selectedUserAssignments.map((assignment) => [assignment.variableItemId, assignment]));
    }, [selectedUserAssignments]);
    const selectedUserCustomVariableDefinitions = useMemo(() => {
        if (!selectedUserAssignments.length) return [];

        return userVariableDefinitions
            .filter((definition) => selectedUserAssignmentMap.has(definition.itemId))
            .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }) || left.itemId - right.itemId);
    }, [selectedUserAssignments.length, selectedUserAssignmentMap, userVariableDefinitions]);
    const selectedUserCustomVariableDefinitionMap = useMemo(() => {
        return new Map(selectedUserCustomVariableDefinitions.map((definition) => [definition.name, definition]));
    }, [selectedUserCustomVariableDefinitions]);
    const userVariables = useMemo(
        () =>
            buildUserInspectionVariables({
                selectedUser,
                selectedUserLiveState,
                getUserLiveState,
                selectedUserRoomObject,
                roomSession,
                canEditSelectedUser,
                isTrading,
                tradeOwnUser,
                tradeOtherUser,
                selectedUserCustomVariableDefinitions,
                selectedUserAssignmentMap
            }),
        // selectedUserActionVersion: the avatar's sign / dance / effect changed on its room object.
        [
            selectedUser,
            selectedUserLiveState,
            canEditSelectedUser,
            selectedUserRoomObject,
            selectedUserActionVersion,
            roomSession,
            isTrading,
            tradeOwnUser,
            tradeOtherUser,
            selectedUserCustomVariableDefinitions,
            selectedUserAssignmentMap
        ]
    );
    const globalVariables = useMemo(
        () =>
            buildRoomInspectionVariables({
                roomSession,
                now: globalClock,
                roomEnteredAt,
                canEditInspection,
                roomCustomVariableDefinitions,
                inspectedRoomValues
            }),
        [roomSession, globalClock, roomEnteredAt, roomCustomVariableDefinitions, inspectedRoomValues, canEditInspection]
    );
    const displayedVariables = inspectionType === 'user' ? userVariables : inspectionType === 'global' ? globalVariables : furniVariables;
    const selectedInspectionVariableKey = selectedInspectionVariableKeys[inspectionType] ?? '';
    const selectedInspectionCustomDefinition = useMemo(() => {
        if (!selectedInspectionVariableKey) return null;

        switch (inspectionType) {
            case 'user':
                return selectedUserCustomVariableDefinitionMap.get(selectedInspectionVariableKey) ?? null;
            case 'global':
                return roomCustomVariableDefinitionMap.get(selectedInspectionVariableKey) ?? null;
            default:
                return selectedFurniCustomVariableDefinitionMap.get(selectedInspectionVariableKey) ?? null;
        }
    }, [
        inspectionType,
        selectedInspectionVariableKey,
        selectedUserCustomVariableDefinitionMap,
        roomCustomVariableDefinitionMap,
        selectedFurniCustomVariableDefinitionMap
    ]);
    const availableInspectionDefinitions = useMemo(() => {
        if (inspectionType === 'global') return [];
        if (inspectionType === 'user' && !selectedUser) return [];
        if (inspectionType === 'furni' && !selectedFurni) return [];

        const definitions = inspectionType === 'user' ? userVariableDefinitions : furniVariableDefinitions;
        const assignments = inspectionType === 'user' ? selectedUserAssignments : selectedFurniAssignments;
        const assignedIds = new Set(assignments.map((assignment) => assignment.variableItemId));

        return definitions
            .filter((definition) => !assignedIds.has(definition.itemId) && !definition.isReadOnly && !isDerivedVariableItemId(definition.itemId))
            .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }) || left.itemId - right.itemId);
    }, [inspectionType, selectedUser, selectedFurni, userVariableDefinitions, furniVariableDefinitions, selectedUserAssignments, selectedFurniAssignments]);
    const selectedInspectionGiveDefinition = useMemo(() => {
        if (!availableInspectionDefinitions.length) return null;

        return availableInspectionDefinitions.find((definition) => definition.itemId === inspectionGiveVariableItemId) ?? availableInspectionDefinitions[0];
    }, [availableInspectionDefinitions, inspectionGiveVariableItemId]);
    const canManageInspectionVariableAssignments = useMemo(() => {
        if (!roomSettings.canModify) return false;

        if (inspectionType === 'user') return !!selectedUser;
        if (inspectionType === 'furni') return !!selectedFurni;

        return false;
    }, [roomSettings.canModify, inspectionType, selectedUser, selectedFurni]);
    const canRemoveInspectionVariable =
        canManageInspectionVariableAssignments &&
        !!selectedInspectionCustomDefinition &&
        !selectedInspectionCustomDefinition.isReadOnly &&
        !isDerivedVariableItemId(selectedInspectionCustomDefinition.itemId);
    const canGiveInspectionVariable = canManageInspectionVariableAssignments && !!availableInspectionDefinitions.length;
    // AIR WiredMenuOverviewTab: the picker lists the room's variable catalogue as the server sends it.
    const variableDefinitionsByType = useMemo<Record<VariablesElementType, VariableDefinition[]>>(() => {
        const rows = (type: VariablesElementType) => wiredVariablePickerRows(variableCatalog, VARIABLES_TYPE_TARGET[type]).map(wiredVariableToDefinition);

        return { furni: rows('furni'), user: rows('user'), global: rows('global'), context: rows('context') };
    }, [variableCatalog]);
    // The catalogue is asked for again every 500 ms while the tab is open (at most once per 800 ms).
    useEffect(() => {
        if (!isVisible || activeTab !== 'variables') return;

        refreshVariableCatalog();

        const interval = window.setInterval(refreshVariableCatalog, WIRED_VARIABLE_HOLDERS_POLL_MS);

        return () => window.clearInterval(interval);
    }, [activeTab, isVisible, refreshVariableCatalog]);
    const variablePickerDefinitions = variableDefinitionsByType[variablesType];

    useEffect(() => {
        if (!variableCatalogReady) return;

        setSelectedVariableKeys((prevValue) => {
            let didChange = false;
            const nextValue = { ...prevValue };

            for (const type of ['furni', 'user', 'global', 'context'] as VariablesElementType[]) {
                const definitions = variableDefinitionsByType[type];

                if (!definitions.length) {
                    if (nextValue[type] !== '') {
                        nextValue[type] = '';
                        didChange = true;
                    }

                    continue;
                }

                if (!definitions.some((definition) => definition.key === nextValue[type])) {
                    nextValue[type] = definitions[0].key;
                    didChange = true;
                }
            }

            return didChange ? nextValue : prevValue;
        });
    }, [variableCatalogReady, variableDefinitionsByType]);
    // AIR: a variable_overview link waits for the catalogue, then picks the exact name or else the first "<name>." one.
    useEffect(() => {
        if (!pendingVariableName || !variableCatalogReady) return;

        const types = ['furni', 'user', 'global', 'context'] as VariablesElementType[];
        const find = (match: (key: string) => boolean) => {
            for (const type of types) {
                const definition = variableDefinitionsByType[type].find((entry) => match(entry.key));

                if (definition) return { type, key: definition.key };
            }

            return null;
        };
        const found = find((key) => key === pendingVariableName) ?? find((key) => key.startsWith(`${pendingVariableName}.`));

        if (found) {
            setVariablesType(found.type);
            setSelectedVariableKeys((prev) => ({ ...prev, [found.type]: found.key }));
        }

        setPendingVariableName('');
    }, [pendingVariableName, variableCatalogReady, variableDefinitionsByType]);
    // A link still waiting is dropped with the room or the menu.
    useEffect(() => {
        setPendingVariableName('');
    }, [roomSession?.roomId]);
    useEffect(() => {
        if (!isVisible) setPendingVariableName('');
    }, [isVisible]);
    useEffect(() => {
        setSelectedManagedVariableEntry(null);
    }, [variablesType, selectedVariableKeys[variablesType]]);
    useEffect(() => {
        if (isVariableManageOpen) return;

        setSelectedManagedVariableEntry(null);
    }, [isVariableManageOpen]);

    const selectedVariableDefinition = useMemo(() => {
        const selectedKey = selectedVariableKeys[variablesType];

        return variablePickerDefinitions.find((variable) => variable.key === selectedKey) ?? variablePickerDefinitions[0] ?? null;
    }, [variablesType, selectedVariableKeys, variablePickerDefinitions]);
    const selectedVariableProperties = useMemo(() => wiredVariablePropertyRows(selectedVariableDefinition), [selectedVariableDefinition]);
    const selectedVariableTextValues = useMemo((): VariableTextValue[] => selectedVariableDefinition?.textConnector ?? [], [selectedVariableDefinition]);
    const describeVariableHolder = useCallback(
        (entityType: number, entityId: number, entityName: string): WiredHolderDescription => {
            if (entityType === HOLDER_TYPE_USER) {
                const userData = findUserVariableHolderData(roomSession?.userDataManager, entityId);
                let categoryLabel = 'Habbo';

                switch (userData?.type) {
                    case RoomObjectType.BOT:
                        categoryLabel = 'Bot';
                        break;
                    case RoomObjectType.RENTABLE_BOT:
                        categoryLabel = localizeWithFallback('octane.wired_tools.rentable_bot', 'Rentable bot');
                        break;
                    case RoomObjectType.PET:
                        categoryLabel = 'Pet';
                        break;
                }

                return {
                    categoryLabel,
                    entityName: userData?.name || entityName || `#${decodeUserVariableHolder(entityId)?.id ?? entityId}`
                };
            }

            if (entityType === HOLDER_TYPE_FURNI) {
                const roomId = roomSession?.roomId ?? -1;
                const floorObject = roomSession ? GetRoomEngine().getRoomObject(roomId, entityId, RoomObjectCategory.FLOOR) : null;
                const wallObject = floorObject || !roomSession ? null : GetRoomEngine().getRoomObject(roomId, entityId, RoomObjectCategory.WALL);
                const roomObject = floorObject ?? wallObject;
                const typeId = roomObject?.model?.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID);
                const furnitureData = !roomObject
                    ? null
                    : wallObject
                      ? GetSessionDataManager().getWallItemData(typeId)
                      : GetSessionDataManager().getFloorItemData(typeId);

                return {
                    categoryLabel: wallObject
                        ? localizeWithFallback('octane.wired_tools.wall_furni', 'Wall furni')
                        : localizeWithFallback('octane.wired_tools.floor_furni', 'Floor furni'),
                    entityName: furnitureData?.name || furnitureData?.className || entityName || `#${entityId}`
                };
            }

            return { categoryLabel: 'Global', entityName: entityName || `Room #${entityId}` };
        },
        [roomSession]
    );
    // AIR canHighlightCurrentVariable: not a pointer, not internal, and held by users or furni.
    const canVariableHighlight =
        !!selectedVariableDefinition?.variableId &&
        !isStackOnlyVariable(selectedVariableDefinition) &&
        selectedVariableDefinition.variableType !== WIRED_VARIABLE_TYPE_INTERNAL &&
        (selectedVariableDefinition.variableTarget === WIRED_OFFICIAL_TARGET_USER ||
            selectedVariableDefinition.variableTarget === WIRED_OFFICIAL_TARGET_FURNI) &&
        !!roomSession;
    // The holders come from the server (requestHolders), polled while the highlight is on.
    const variableHolders = useWiredVariableHolders(
        isVariableHighlightActive && canVariableHighlight ? selectedVariableDefinition.variableId : null,
        roomSession?.roomId ?? 0
    );
    const variableHighlightTargets = useMemo((): VariableHighlightTarget[] => {
        if (!isVariableHighlightActive || !canVariableHighlight || !roomSession || !variableHolders) return [];

        const hasValue = !!selectedVariableDefinition.hasValue;
        const targets: VariableHighlightTarget[] = [];

        for (const holder of variableHolders) {
            if (selectedVariableDefinition.variableTarget === WIRED_OFFICIAL_TARGET_USER) {
                // A user holder is a user id; only the ones in the room can be drawn.
                const userData = findUserVariableHolderData(roomSession.userDataManager, holder.objectId);
                const roomIndex = Number(userData?.roomIndex ?? -1);

                if (roomIndex < 0) continue;

                targets.push({ category: RoomObjectCategory.UNIT, objectId: roomIndex, hasValue, value: holder.value });
                continue;
            }

            const floorObject = GetRoomEngine().getRoomObject(roomSession.roomId, holder.objectId, RoomObjectCategory.FLOOR);
            const wallObject = floorObject ? null : GetRoomEngine().getRoomObject(roomSession.roomId, holder.objectId, RoomObjectCategory.WALL);
            const category = floorObject ? RoomObjectCategory.FLOOR : wallObject ? RoomObjectCategory.WALL : -1;

            if (category < 0) continue;

            targets.push({ category, objectId: holder.objectId, hasValue, value: holder.value });
        }

        return targets;
    }, [canVariableHighlight, isVariableHighlightActive, roomSession, selectedVariableDefinition, variableHolders]);
    useEffect(() => {
        if (isVisible && activeTab === 'variables' && canVariableHighlight) return;

        setIsVariableHighlightActive(false);
    }, [activeTab, canVariableHighlight, isVisible]);
    // Official onAllVariableHolders: a variable with too many holders is not highlighted; a notification says so.
    useEffect(() => {
        if (!isVariableHighlightActive || !exceedsVariableHighlightLimit(variableHighlightTargets.length, !!selectedVariableDefinition?.hasValue)) return;

        showSingleBubble?.(
            localizeWithFallback('wiredmenu.variable_overview.highlight.error.too_many', 'Can not highlight this variable, it has too many holders'),
            NotificationBubbleType.INFO
        );
        setIsVariableHighlightActive(false);
    }, [isVariableHighlightActive, selectedVariableDefinition?.hasValue, showSingleBubble, variableHighlightTargets.length]);
    useEffect(() => {
        if (variableHighlightObjectsRef.current.length) {
            WiredSelectionVisualizer.clearVariableHighlightFromObjects(variableHighlightObjectsRef.current);
            variableHighlightObjectsRef.current = [];
        }

        if (!isVariableHighlightActive || !variableHighlightTargets.length) {
            setVariableHighlightOverlays([]);

            return;
        }

        const objects = variableHighlightTargets.map((target) => ({
            category: target.category,
            objectId: target.objectId
        }));

        WiredSelectionVisualizer.applyVariableHighlightToObjects(objects);
        variableHighlightObjectsRef.current = objects;

        return () => {
            if (!variableHighlightObjectsRef.current.length) return;

            WiredSelectionVisualizer.clearVariableHighlightFromObjects(variableHighlightObjectsRef.current);
            variableHighlightObjectsRef.current = [];
        };
    }, [isVariableHighlightActive, variableHighlightTargets]);
    useEffect(() => {
        if (!isVariableHighlightActive || !roomSession?.roomId || !variableHighlightTargets.length) {
            setVariableHighlightOverlays([]);

            return;
        }

        const updateOverlays = () => {
            const stage = GetStage();
            const nextOverlays: VariableHighlightOverlay[] = [];

            for (const target of variableHighlightTargets) {
                const bounds = GetRoomObjectBounds(roomSession.roomId, target.objectId, target.category);
                const location = GetRoomObjectScreenLocation(roomSession.roomId, target.objectId, target.category);

                if (!bounds || !location) continue;

                const x = Math.max(8, Math.min(Math.round(location.x), stage.width - 8));
                const y = Math.max(8, Math.min(Math.round(bounds.top), stage.height - 40));

                nextOverlays.push({
                    ...target,
                    key: `${target.category}:${target.objectId}`,
                    x,
                    y
                });
            }

            setVariableHighlightOverlays(nextOverlays);
        };

        updateOverlays();

        return AddAnimationTickerCallback(updateOverlays);
    }, [isVariableHighlightActive, roomSession?.roomId, variableHighlightTargets]);
    const userVariableDefinitionsById = useMemo(
        () => new Map(userVariableDefinitions.map((definition) => [definition.itemId, definition])),
        [userVariableDefinitions]
    );
    const furniVariableDefinitionsById = useMemo(
        () => new Map(furniVariableDefinitions.map((definition) => [definition.itemId, definition])),
        [furniVariableDefinitions]
    );
    // A user holder who is not in the room is outside the room's variable snapshot: their permanent variables come
    // from the official holder detail messages, which also carry the changes.
    const absentHolderKey = useMemo(() => {
        if (variablesType !== 'user' || !selectedManagedVariableEntry || !roomSession) return null;
        if (findUserVariableHolderData(roomSession.userDataManager, selectedManagedVariableEntry.entityId)) return null;

        return selectedManagedVariableEntry.entityId;
    }, [variablesType, selectedManagedVariableEntry, roomSession]);
    const absentHolder = useWiredPermanentVariables(absentHolderKey);
    const managedHolderVariableEntries = useMemo(
        () =>
            buildManagedHolderVariableEntries({
                variablesType,
                holder: selectedManagedVariableEntry,
                absentVariables: absentHolderKey !== null ? absentHolder.variables : undefined,
                userVariableAssignments,
                userVariableDefinitionsById,
                furniVariableAssignments,
                furniVariableDefinitionsById,
                roomVariableDefinitions,
                roomVariableAssignmentMap
            }),
        [
            selectedManagedVariableEntry,
            absentHolderKey,
            absentHolder.variables,
            variablesType,
            userVariableAssignments,
            userVariableDefinitionsById,
            furniVariableAssignments,
            furniVariableDefinitionsById,
            roomVariableDefinitions,
            roomVariableAssignmentMap
        ]
    );
    const selectedManagedHolderVariableEntry = useMemo(() => {
        if (!managedHolderVariableEntries.length) return null;

        // AIR VariableManagementDetailView: the window opens with no row selected.
        return managedHolderVariableEntries.find((entry) => entry.variableItemId === selectedManagedHolderVariableId) ?? null;
    }, [managedHolderVariableEntries, selectedManagedHolderVariableId]);
    const availableManagedHolderDefinitions = useMemo(
        () =>
            availableHolderDefinitions<IWiredUserVariableDefinition | IWiredFurniVariableDefinition>(
                variablesType,
                selectedManagedVariableEntry,
                managedHolderVariableEntries,
                variablesType === 'user' ? userVariableDefinitions : furniVariableDefinitions,
                absentHolderKey !== null
            ),
        [selectedManagedVariableEntry, variablesType, managedHolderVariableEntries, userVariableDefinitions, furniVariableDefinitions, absentHolderKey]
    );
    const selectedManagedGiveDefinition = useMemo(() => {
        if (!availableManagedHolderDefinitions.length) return null;

        return availableManagedHolderDefinitions.find((definition) => definition.itemId === managedGiveVariableItemId) ?? availableManagedHolderDefinitions[0];
    }, [availableManagedHolderDefinitions, managedGiveVariableItemId]);
    const variableManageCategoryHeader = useMemo(() => variableManageCategoryHeaderOf(variablesType), [variablesType]);
    const managedHolderPanelTitle = useMemo(() => managedHolderPanelTitleOf(variablesType), [variablesType]);
    const managedHolderInfoLines = useMemo(
        () => managedHolderInfoLinesOf(variablesType, selectedManagedVariableEntry, roomSession),
        [selectedManagedVariableEntry, roomSession, variablesType]
    );
    const managedHolderWarningText = useMemo(() => managedHolderWarningTextOf(variablesType), [variablesType]);
    const managedHolderUserData = useMemo(() => {
        if (variablesType !== 'user' || !selectedManagedVariableEntry || !roomSession) return null;

        return findUserVariableHolderData(roomSession.userDataManager, selectedManagedVariableEntry.entityId);
    }, [variablesType, selectedManagedVariableEntry, roomSession]);
    const managedHolderFurniCategory = useMemo(
        () => (variablesType === 'furni' ? managedHolderFurniCategoryOf(selectedManagedVariableEntry) : RoomObjectCategory.FLOOR),
        [variablesType, selectedManagedVariableEntry]
    );
    const canManageHolderVariables = roomSettings.canModify && !!selectedManagedVariableEntry;
    const canRemoveManagedHolderVariable =
        canManageHolderVariables &&
        variablesType !== 'global' &&
        variablesType !== 'context' &&
        !!selectedManagedHolderVariableEntry &&
        !selectedManagedHolderVariableEntry.isReadOnly &&
        !isDerivedVariableItemId(selectedManagedHolderVariableEntry.variableItemId);
    // AIR updateButtonsUI: Give variable follows the write permission alone; with nothing left to give, the bubble
    // says so and its Create button stays off.
    const canGiveManagedHolderVariable = canManageHolderVariables && variablesType !== 'global' && variablesType !== 'context';
    useEffect(() => {
        if (!selectedManagedVariableEntry) {
            setSelectedManagedHolderVariableId(0);
            setEditingManagedHolderVariableId(0);
            setEditingManagedHolderValue('');
            setIsManagedGiveOpen(false);

            return;
        }

        setEditingManagedHolderVariableId(0);
        setEditingManagedHolderValue('');
        setIsManagedGiveOpen(false);
    }, [selectedManagedVariableEntry]);
    useEffect(() => {
        if (!managedHolderVariableEntries.length) {
            setSelectedManagedHolderVariableId(0);
            return;
        }

        // A row that is gone loses the selection; nothing is selected in its place.
        if (!selectedManagedHolderVariableId) return;
        if (managedHolderVariableEntries.some((entry) => entry.variableItemId === selectedManagedHolderVariableId)) return;

        setSelectedManagedHolderVariableId(0);
    }, [managedHolderVariableEntries, selectedManagedHolderVariableId]);
    useEffect(() => {
        if (!availableManagedHolderDefinitions.length) {
            setManagedGiveVariableItemId(0);
            return;
        }

        if (availableManagedHolderDefinitions.some((definition) => definition.itemId === managedGiveVariableItemId)) return;

        setManagedGiveVariableItemId(availableManagedHolderDefinitions[0].itemId);
    }, [availableManagedHolderDefinitions, managedGiveVariableItemId]);
    useEffect(() => {
        if (!selectedManagedHolderVariableEntry || !editingManagedHolderVariableId) return;
        if (selectedManagedHolderVariableEntry.variableItemId !== editingManagedHolderVariableId) return;

        setEditingManagedHolderValue(String(selectedManagedHolderVariableEntry.value ?? 0));
    }, [selectedManagedHolderVariableEntry, editingManagedHolderVariableId]);
    // Manage opens on a variable made with a box (AIR allows only persisted user variables; furni and global
    // variables keep the owners window here).
    const variableManageCanOpen = !!selectedVariableDefinition?.itemId && variablesType !== 'context' && !isStackOnlyVariable(selectedVariableDefinition);
    // Clearing reaches holders outside the room, so only the owner of the definition box gets the
    // button; the server enforces the same rule.
    const canVariableClear =
        variableManageCanOpen &&
        (variablesType === 'user' || variablesType === 'furni') &&
        roomSettings.canModify &&
        // AIR canDeleteCurrentVariable: a created, persisted variable the server lets be deleted.
        !!selectedVariableDefinition?.canCreateDelete &&
        selectedVariableDefinition.variableType === WIRED_VARIABLE_TYPE_CREATED &&
        isPersistedWiredVariable(selectedVariableDefinition) &&
        !!selectedVariableDefinition?.itemId &&
        IsOwnerOfFloorFurniture(selectedVariableDefinition.itemId);
    const confirmClearVariable = () => {
        if (!canVariableClear || !showConfirm || !selectedVariableDefinition?.itemId) return;
        const scope = variablesType === 'furni' ? 'furni' : 'user';
        const itemId = selectedVariableDefinition.itemId;

        showConfirm(
            localizeWithFallback(
                'wiredmenu.variable_overview.delete_all.desc',
                'Are you sure you want to clear this variable? All users/furni that hold this variable will lose it. This action cannot be undone'
            ),
            () => clearVariableForAllHolders(scope, itemId),
            null,
            LocalizeText('generic.ok'),
            LocalizeText('generic.cancel'),
            localizeWithFallback('wiredmenu.variable_overview.delete_all.title', 'Clear this variable'),
            null,
            NotificationConfirmItem.TITLE_BAR_DANGER
        );
    };
    const commitManagedHolderValueEdit = useCallback(() => {
        if (!selectedManagedVariableEntry || !selectedManagedHolderVariableEntry || !roomSettings.canModify || selectedManagedHolderVariableEntry.isReadOnly)
            return;
        if (!selectedManagedHolderVariableEntry.hasValue) return;
        if (variablesType === 'context') return;

        const parsedValue = Number(editingManagedHolderValue.trim());
        const nextValue = clampWiredVariableValue(parsedValue);

        switch (variablesType) {
            case 'user':
                if (absentHolderKey !== null) absentHolder.change(selectedManagedHolderVariableEntry.variableItemId, nextValue, WIRED_PERMANENT_VARIABLE_SET);
                else updateUserVariableValue(selectedManagedVariableEntry.entityId, selectedManagedHolderVariableEntry.variableItemId, nextValue);
                break;
            case 'furni':
                updateFurniVariableValue(selectedManagedVariableEntry.entityId, selectedManagedHolderVariableEntry.variableItemId, nextValue);
                break;
            default:
                updateRoomVariableValue(selectedManagedHolderVariableEntry.variableItemId, nextValue);
                break;
        }

        setEditingManagedHolderVariableId(0);
    }, [
        selectedManagedVariableEntry,
        selectedManagedHolderVariableEntry,
        roomSettings.canModify,
        editingManagedHolderValue,
        variablesType,
        absentHolderKey,
        absentHolder.change,
        updateUserVariableValue,
        updateFurniVariableValue,
        updateRoomVariableValue
    ]);
    const giveManagedHolderVariable = useCallback(() => {
        if (!selectedManagedVariableEntry || !selectedManagedGiveDefinition || !roomSettings.canModify) return;
        if (variablesType === 'global' || variablesType === 'context') return;

        const parsedValue = Number(managedGiveValue.trim());
        const nextValue = clampWiredVariableValue(parsedValue);

        if (absentHolderKey !== null) absentHolder.change(selectedManagedGiveDefinition.itemId, nextValue, WIRED_PERMANENT_VARIABLE_CREATE);
        else if (variablesType === 'user') assignUserVariable(selectedManagedVariableEntry.entityId, selectedManagedGiveDefinition.itemId, nextValue);
        else assignFurniVariable(selectedManagedVariableEntry.entityId, selectedManagedGiveDefinition.itemId, nextValue);

        setSelectedManagedHolderVariableId(selectedManagedGiveDefinition.itemId);
        setManagedGiveValue('0');
        setIsManagedGiveOpen(false);
    }, [
        selectedManagedVariableEntry,
        selectedManagedGiveDefinition,
        roomSettings.canModify,
        variablesType,
        managedGiveValue,
        absentHolderKey,
        absentHolder.change,
        assignUserVariable,
        assignFurniVariable
    ]);
    const removeManagedHolderVariable = useCallback(() => {
        if (!selectedManagedVariableEntry || !selectedManagedHolderVariableEntry || !roomSettings.canModify || selectedManagedHolderVariableEntry.isReadOnly)
            return;
        if (variablesType === 'global' || variablesType === 'context') return;

        if (absentHolderKey !== null) absentHolder.change(selectedManagedHolderVariableEntry.variableItemId, 0, WIRED_PERMANENT_VARIABLE_DELETE);
        else if (variablesType === 'user') removeUserVariable(selectedManagedVariableEntry.entityId, selectedManagedHolderVariableEntry.variableItemId);
        else removeFurniVariable(selectedManagedVariableEntry.entityId, selectedManagedHolderVariableEntry.variableItemId);

        setEditingManagedHolderVariableId(0);
    }, [
        selectedManagedVariableEntry,
        selectedManagedHolderVariableEntry,
        roomSettings.canModify,
        variablesType,
        absentHolderKey,
        absentHolder.change,
        removeUserVariable,
        removeFurniVariable
    ]);

    const clearMonitorLogs = () => {
        if (isMonitorClearCoolingDown) return;

        setIsMonitorClearCoolingDown(true);
        setSelectedMonitorErrorType(null);
        setSelectedMonitorLogDetails(null);
        setIsMonitorHistoryOpen(false);
        setIsMonitorInfoOpen(false);
        // AIR's "Clear all" (1632); the server answers with the cleared error list (15).
        SendMessageComposer(new WiredErrorLogsClearComposer());
    };

    const openMonitorLogDetails = (type: string, details: Partial<MonitorLogDetails>) => {
        setSelectedMonitorErrorType(type);
        setSelectedMonitorLogDetails({
            errorId: details.errorId,
            type,
            severity: String(details.severity ?? MONITOR_ERROR_INFO[type]?.severity ?? 'ERROR'),
            reason: normalizeMonitorReason(details.reason),
            sourceLabel: String(details.sourceLabel ?? ''),
            sourceId: Number(details.sourceId ?? 0),
            amount: details.amount ? String(details.amount) : undefined,
            latest: details.latest ? String(details.latest) : undefined,
            occurredAt: details.occurredAt ? String(details.occurredAt) : undefined
        });
    };

    const beginVariableEdit = (variable: InspectionVariable) => {
        if (!variable.editable) return;

        if (inspectionType === 'furni') {
            const isEditableBuiltIn = EDITABLE_FURNI_VARIABLES.includes(variable.key);
            const customDefinition = selectedFurniCustomVariableDefinitionMap.get(variable.key);
            const isEditableCustom = !!customDefinition?.hasValue && !customDefinition?.isReadOnly;

            if (!isEditableBuiltIn && !isEditableCustom) return;
        }
        if (inspectionType === 'user') {
            const isEditableBuiltIn = EDITABLE_USER_VARIABLES.includes(variable.key);
            const customDefinition = selectedUserCustomVariableDefinitionMap.get(variable.key);
            const isEditableCustom = !!customDefinition?.hasValue && !customDefinition?.isReadOnly;

            if (!isEditableBuiltIn && !isEditableCustom) return;
        }
        if (inspectionType === 'global') {
            const customDefinition = roomCustomVariableDefinitionMap.get(variable.key);
            const isEditableCustom = !!customDefinition && !customDefinition.isReadOnly;

            if (!isEditableCustom) return;
        }

        setEditingVariable(variable.key);
        setEditingValue(variable.value);
    };

    const commitVariableEdit = () => {
        const done = commitInspectionVariableEdit({
            inspectionType,
            editingVariable,
            editingValue,
            roomId: roomSession?.roomId ?? null,
            roomCustomVariableDefinitionMap,
            inspectedRoomValues,
            updateRoomVariableValue,
            selectedUser,
            selectedUserHolderKey,
            selectedUserCustomVariableDefinitionMap,
            selectedUserAssignmentMap,
            selectedUserLiveState,
            getUserLiveState,
            setSelectedUserLiveState,
            updateUserVariableValue,
            selectedFurni,
            selectedRoomObject,
            selectedFurniCustomVariableDefinitionMap,
            selectedFurniAssignmentMap,
            selectedFurniRuntimeState,
            selectedFurniLiveState,
            getFurniLiveState,
            setSelectedFurniLiveState,
            parsedWallLocation,
            updateFurniVariableValue,
            bumpFurniInternalRevision: () => setFurniInternalRevision((previousValue) => previousValue + 1),
            refreshObjectInspection
        });

        if (done) cancelVariableEdit();
    };

    const cancelVariableEdit = useCallback(() => {
        setEditingVariable(null);
        setEditingValue('');
    }, []);
    const giveInspectionVariable = useCallback(() => {
        if (!canManageInspectionVariableAssignments || !selectedInspectionGiveDefinition) return;

        const parsedValue = Number(inspectionGiveValue.trim());
        const nextValue = clampWiredVariableValue(parsedValue);

        if (inspectionType === 'user' && selectedUser) {
            assignUserVariable(selectedUserHolderKey, selectedInspectionGiveDefinition.itemId, nextValue);
            setSelectedInspectionVariableKeys((prev) => ({ ...prev, user: selectedInspectionGiveDefinition.name }));
        } else if (inspectionType === 'furni' && selectedFurni) {
            assignFurniVariable(selectedFurni.objectId, selectedInspectionGiveDefinition.itemId, nextValue);
            setSelectedInspectionVariableKeys((prev) => ({ ...prev, furni: selectedInspectionGiveDefinition.name }));
        }

        refreshObjectInspection();
        setInspectionGiveValue('0');
        setIsInspectionGiveOpen(false);
    }, [
        canManageInspectionVariableAssignments,
        selectedInspectionGiveDefinition,
        inspectionGiveValue,
        inspectionType,
        selectedUser,
        selectedUserHolderKey,
        assignUserVariable,
        selectedFurni,
        assignFurniVariable,
        refreshObjectInspection
    ]);
    const removeInspectionVariable = useCallback(() => {
        if (!canManageInspectionVariableAssignments || !selectedInspectionCustomDefinition || selectedInspectionCustomDefinition.isReadOnly) return;

        cancelVariableEdit();

        if (inspectionType === 'user' && selectedUser) {
            removeUserVariable(selectedUserHolderKey, selectedInspectionCustomDefinition.itemId);
            setSelectedInspectionVariableKeys((prev) => ({ ...prev, user: '' }));
        } else if (inspectionType === 'furni' && selectedFurni) {
            removeFurniVariable(selectedFurni.objectId, selectedInspectionCustomDefinition.itemId);
            setSelectedInspectionVariableKeys((prev) => ({ ...prev, furni: '' }));
        }

        refreshObjectInspection();
        setIsInspectionGiveOpen(false);
    }, [
        canManageInspectionVariableAssignments,
        selectedInspectionCustomDefinition,
        inspectionType,
        selectedUser,
        removeUserVariable,
        selectedFurni,
        removeFurniVariable,
        refreshObjectInspection,
        selectedUserHolderKey,
        cancelVariableEdit
    ]);

    const onVariableInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        event.stopPropagation();
        // React clears currentTarget once the event is handled, so keep the input for the next frame.
        const input = event.currentTarget;

        switch (event.key) {
            case 'Enter':
            case 'NumpadEnter':
                event.preventDefault();
                commitVariableEdit();
                window.requestAnimationFrame(() => input?.blur());
                return;
            case 'Escape':
                event.preventDefault();
                cancelVariableEdit();
                window.requestAnimationFrame(() => input?.blur());
                return;
        }
    };
    const onManagedHolderValueInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        event.stopPropagation();
        const input = event.currentTarget;

        switch (event.key) {
            case 'Enter':
            case 'NumpadEnter':
                event.preventDefault();
                commitManagedHolderValueEdit();
                window.requestAnimationFrame(() => input?.blur());
                return;
            case 'Escape':
                event.preventDefault();
                setEditingManagedHolderVariableId(0);
                window.requestAnimationFrame(() => input?.blur());
                return;
        }
    };

    useEffect(() => {
        setEditingVariable(null);
        setEditingValue('');
    }, [selectedFurni?.objectId, selectedUser?.roomIndex, inspectionType]);
    useEffect(() => {
        if (!displayedVariables.length) {
            if (selectedInspectionVariableKey) {
                setSelectedInspectionVariableKeys((prev) => ({ ...prev, [inspectionType]: '' }));
            }

            return;
        }

        if (displayedVariables.some((variable) => variable.key === selectedInspectionVariableKey)) return;

        setSelectedInspectionVariableKeys((prev) => ({ ...prev, [inspectionType]: displayedVariables[0].key }));
    }, [displayedVariables, inspectionType, selectedInspectionVariableKey]);
    useEffect(() => {
        if (!availableInspectionDefinitions.length) {
            setInspectionGiveVariableItemId(0);
            return;
        }

        if (availableInspectionDefinitions.some((definition) => definition.itemId === inspectionGiveVariableItemId)) return;

        setInspectionGiveVariableItemId(availableInspectionDefinitions[0].itemId);
    }, [availableInspectionDefinitions, inspectionGiveVariableItemId]);
    useEffect(() => {
        setIsInspectionGiveOpen(false);
        setInspectionGiveValue('0');
    }, [inspectionType, selectedUser?.userId, selectedFurni?.objectId]);

    useEffect(() => {
        if (inspectionType !== 'furni' || !selectedFurni) {
            setSelectedFurniLiveState(null);

            return;
        }

        setSelectedFurniLiveState(getFurniLiveState(selectedFurni.objectId, selectedFurni.category));
    }, [inspectionType, selectedFurni?.objectId, selectedFurni?.category]);

    useEffect(() => {
        setSelectedFurniRuntimeState(null);
        if (!isVisible || inspectionType !== 'furni' || !roomSettings.canInspect || !selectedFurni || selectedFurni.category !== RoomObjectCategory.FLOOR)
            return;

        SendMessageComposer(new WiredFurniRuntimeStateRequestComposer(selectedFurni.objectId, WIRED_FURNI_RUNTIME_ACTION_READ, '@gravity', 0));
    }, [isVisible, inspectionType, roomSettings.canInspect, selectedFurni?.objectId, selectedFurni?.category]);

    useEffect(() => {
        if (inspectionType !== 'user' || !selectedUser) {
            setSelectedUserLiveState(null);

            return;
        }

        setSelectedUserLiveState(getUserLiveState(selectedUser.roomIndex));
    }, [inspectionType, selectedUser?.roomIndex]);

    if (!isVisible) return null;

    const monitorTabProps: WiredMonitorTabViewProps = {
        monitorStats,
        monitorLogs,
        monitorHistoryRows,
        onOpenMonitorInfo: () => setIsMonitorInfoOpen(true),
        onOpenMonitorHistory: () => setIsMonitorHistoryOpen(true),
        onOpenRoomLogs: () => setIsRoomLogsOpen(true),
        isClearCoolingDown: isMonitorClearCoolingDown,
        canClearLogs: !!roomSettings.canModify,
        onClearMonitorLogs: clearMonitorLogs,
        onOpenMonitorLogDetails: openMonitorLogDetails
    };
    const inspectionTabProps: WiredInspectionTabViewProps = {
        selectedFurni,
        selectedUser,
        roomId: roomSession?.roomId ?? null,
        previewRevision: furniInternalRevision,
        previewPlaceholder,
        keepSelected,
        onKeepSelectedChange: setKeepSelected,
        displayedVariables,
        selectedInspectionVariableKey,
        onSelectInspectionVariable: (variable) => {
            setSelectedInspectionVariableKeys((prev) => ({ ...prev, [inspectionType]: variable.key }));
            beginVariableEdit(variable);
        },
        onCancelVariableEdit: cancelVariableEdit,
        onVariableInputKeyDown,
        onBeginVariableEdit: (variable) => {
            setSelectedInspectionVariableKeys((prev) => ({ ...prev, [inspectionType]: variable.key }));
            beginVariableEdit(variable);
        },
        selectedInspectionGiveDefinition,
        onSelectGiveVariable: setInspectionGiveVariableItemId,
        availableInspectionDefinitions,
        inspectionGiveValue,
        onInspectionGiveValueChange: setInspectionGiveValue,
        canGiveInspectionVariable,
        onGiveInspectionVariable: () => giveInspectionVariable(),
        canRemoveInspectionVariable,
        onRemoveInspectionVariable: () => removeInspectionVariable(),
        canHighlightWireds: canHighlightConfiguredWireds,
        isHighlightingWireds: isHighlightingConfiguredWireds && canHighlightConfiguredWireds,
        onToggleHighlightWireds: () => setIsHighlightingConfiguredWireds((value) => !value)
    };
    const variablesTabProps: WiredVariablesTabViewProps = {
        variablePickerDefinitions,
        selectedVariableDefinition,
        onPickVariable: (key) => setSelectedVariableKeys((prev) => ({ ...prev, [variablesType]: key })),
        canVariableHighlight,
        variableManageCanOpen,
        canVariableClear,
        onClearVariable: confirmClearVariable,
        onOpenManagePanel: () => {
            requestUserVariables();
            setSelectedManagedVariableEntry(null);
            setIsVariableManageOpen(true);
        },
        arrayInspectorCanOpen: !!selectedVariableDefinition?.itemId,
        onOpenArrayInspector: () => setIsArrayInspectorOpen(true),
        selectedVariableProperties,
        selectedVariableTextValues,
        onOpenWebApiExplorer: () => openVariablesExplorer({ roomId: roomSession?.roomId })
    };
    // The windows the tools open over themselves; on a phone each of them is a page of its own (HandheldWiredPage).
    const roomWindows = (
        <>
            {isVariableManageOpen && !!selectedVariableDefinition?.itemId && variablesType !== 'context' && (
                <WiredVariableOwnersView
                    variableId={selectedVariableDefinition.variableId}
                    variableName={selectedVariableDefinition.key}
                    variablesType={variablesType}
                    hasValue={!!selectedVariableDefinition.hasValue}
                    describeHolder={describeVariableHolder}
                    onManage={setSelectedManagedVariableEntry}
                    onClose={() => setIsVariableManageOpen(false)}
                />
            )}
            {isArrayInspectorOpen && !!selectedVariableDefinition?.itemId && (
                <WiredArrayInspectorView
                    definitionItemId={selectedVariableDefinition.itemId}
                    variableName={selectedVariableDefinition.key}
                    variableType={wiredArrayVariableTypeOf(variablesType)}
                    onClose={() => setIsArrayInspectorOpen(false)}
                />
            )}
            {isRoomLogsOpen && <WiredRoomLogsView onClose={() => setIsRoomLogsOpen(false)} />}
            {isSelfDonationOpen && <WiredSelfDonationView onClose={() => setIsSelfDonationOpen(false)} />}
            {!!selectedManagedVariableEntry && !!selectedVariableDefinition && (
                <WiredVariableHolderPanelView
                    title={managedHolderPanelTitle}
                    warningText={managedHolderWarningText}
                    onRefresh={() => (absentHolderKey !== null ? absentHolder.refresh() : requestUserVariables())}
                    onClose={() => setSelectedManagedVariableEntry(null)}
                    preview={
                        <>
                            {variablesType === 'furni' && roomSession && (
                                <LayoutRoomObjectImageView
                                    category={managedHolderFurniCategory}
                                    objectId={selectedManagedVariableEntry.entityId}
                                    roomId={roomSession.roomId}
                                />
                            )}
                            {absentHolderKey !== null && !!absentHolder.figure && <LayoutAvatarImageView direction={2} figure={absentHolder.figure} />}
                            {variablesType === 'user' && managedHolderUserData && (
                                <>
                                    {managedHolderUserData.type === RoomObjectType.PET ? (
                                        <LayoutPetImageView direction={2} figure={managedHolderUserData.figure} />
                                    ) : (
                                        <LayoutAvatarImageView direction={2} figure={managedHolderUserData.figure} />
                                    )}
                                </>
                            )}
                            {variablesType === 'global' && (
                                <img
                                    alt={localizeWithFallback('octane.wired_tools.global_placeholder', 'Global placeholder')}
                                    className="max-w-full max-h-full object-contain p-3"
                                    src={wiredGlobalPlaceholderImage}
                                />
                            )}
                        </>
                    }
                    infoLines={managedHolderInfoLines}
                    variablesTitle={
                        variablesType === 'global'
                            ? localizeWithFallback('octane.wired_tools.room_variables', 'Room variables:')
                            : localizeWithFallback('octane.wired_tools.assigned_variables', 'Assigned variables:')
                    }
                    entries={managedHolderVariableEntries.map((entry) => ({
                        id: String(entry.variableItemId),
                        name: entry.name,
                        availability: entry.availability,
                        hasValue: entry.hasValue,
                        value: entry.value,
                        isReadOnly: entry.isReadOnly
                    }))}
                    selectedId={selectedManagedHolderVariableEntry ? String(selectedManagedHolderVariableEntry.variableItemId) : null}
                    onSelect={(id) => setSelectedManagedHolderVariableId(Number(id))}
                    canEdit={roomSettings.canModify}
                    editingId={editingManagedHolderVariableId ? String(editingManagedHolderVariableId) : null}
                    editingValue={editingManagedHolderValue}
                    onBeginEdit={(entry) => {
                        setSelectedManagedHolderVariableId(Number(entry.id));
                        setEditingManagedHolderVariableId(Number(entry.id));
                        setEditingManagedHolderValue(String(entry.value ?? 0));
                    }}
                    onEditingValueChange={setEditingManagedHolderValue}
                    onEditBlur={() => setEditingManagedHolderVariableId(0)}
                    onEditKeyDown={onManagedHolderValueInputKeyDown}
                    onCommitEdit={commitManagedHolderValueEdit}
                    isGiveOpen={isManagedGiveOpen}
                    onToggleGive={() => setIsManagedGiveOpen((value) => !value)}
                    giveOptions={availableManagedHolderDefinitions.map((definition) => ({
                        id: String(definition.itemId),
                        name: definition.name,
                        hasValue: !!definition.hasValue
                    }))}
                    giveSelectedId={selectedManagedGiveDefinition ? String(selectedManagedGiveDefinition.itemId) : ''}
                    onGiveSelect={(id) => setManagedGiveVariableItemId(Number(id))}
                    giveValue={managedGiveValue}
                    onGiveValueChange={setManagedGiveValue}
                    canGive={canGiveManagedHolderVariable}
                    onGive={() => giveManagedHolderVariable()}
                    canRemove={canRemoveManagedHolderVariable}
                    onRemove={() => removeManagedHolderVariable()}
                />
            )}
        </>
    );
    const title = localizeWithFallback('wiredmenu.title', 'Wired Creator Tools (:wired)');

    // A phone gets the tools as a sheet of its own (HandheldWiredToolsView): the same tabs, data and handlers, with
    // the monitor's extra windows as pages of the sheet and every other window as a page over it.
    if (isHandheld)
        return (
            <NativeTextTree>
                <>
                    {isVariableHighlightActive && !!variableHighlightOverlays.length && (
                        <div className="pointer-events-none absolute left-0 top-0 z-30">
                            {variableHighlightOverlays.map((overlay) => (
                                <div
                                    key={overlay.key}
                                    className="pointer-events-none absolute"
                                    style={{
                                        left: overlay.x,
                                        top: overlay.y,
                                        transform: 'translateX(-50%)'
                                    }}
                                >
                                    {overlay.hasValue && (
                                        <div className="absolute left-1/2 -top-7.5 -translate-x-1/2">
                                            <div className="relative min-w-6 rounded-lg bg-[#86aebccc] px-2 py-1 text-center text-[12px] font-bold leading-none text-white shadow-[inset_0_0_0_1px_rgba(176,211,225,.7)]">
                                                {overlay.value ?? 0}
                                                <span className="absolute left-1/2 -bottom-1.75 z-10 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[7px] border-x-transparent border-t-[#86aebccc]" />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    <HandheldWiredToolsView
                        activeTab={activeTab}
                        pickedKey={`${inspectionType}:${selectedFurni?.objectId ?? ''}:${selectedFurni?.category ?? ''}:${selectedUser?.roomIndex ?? ''}`}
                        pickHint={
                            inspectionType === 'user'
                                ? localizeWithFallback('octane.handheld.wired_tools.pick_user', 'Tap a user in the room')
                                : localizeWithFallback('octane.handheld.wired_tools.pick_furni', 'Tap a furni in the room')
                        }
                        tabs={TABS.map((tab) => ({ id: tab.key, label: localizeWithFallback(wiredMenuTabKey(tab.key), tab.label) }))}
                        title={title}
                        onClose={() => setIsVisible(false)}
                        onTab={(id) => setActiveTab(id as WiredToolsTab)}
                    >
                        {({ startPicking }) => (
                            <>
                                {activeTab === 'monitor' && (
                                    <HandheldWiredMonitorTab
                                        {...monitorTabProps}
                                        errorDetails={selectedMonitorLogDetails}
                                        errorInfo={selectedMonitorErrorInfo}
                                        errorSource={selectedMonitorDetailSource}
                                        formatSource={formatMonitorSource}
                                        historyRows={filteredMonitorHistoryRows}
                                        infoSections={monitorInfoSections}
                                        isHistoryOpen={isMonitorHistoryOpen}
                                        isInfoOpen={isMonitorInfoOpen}
                                        severityFilter={monitorHistorySeverityFilter}
                                        typeFilter={monitorHistoryTypeFilter}
                                        typeOptions={monitorHistoryTypeOptions}
                                        onCloseError={() => {
                                            setSelectedMonitorErrorType(null);
                                            setSelectedMonitorLogDetails(null);
                                        }}
                                        onCloseHistory={() => setIsMonitorHistoryOpen(false)}
                                        onCloseInfo={() => setIsMonitorInfoOpen(false)}
                                        onOpenHistoryDetails={openMonitorLogDetails}
                                        onSeverityFilterChange={setMonitorHistorySeverityFilter}
                                        onTypeFilterChange={setMonitorHistoryTypeFilter}
                                    />
                                )}
                                {activeTab === 'inspection' && (
                                    <HandheldWiredInspectionTab
                                        {...inspectionTabProps}
                                        onCommitVariableEdit={commitVariableEdit}
                                        onStartPicking={startPicking}
                                    />
                                )}
                                {activeTab === 'variables' && <HandheldWiredVariablesTab {...variablesTabProps} />}
                                {activeTab === 'settings' && <WiredToolsSettingsTabView onOpenSelfDonation={() => setIsSelfDonationOpen(true)} />}
                                {activeTab === 'chests' && <WiredChestsTabView />}
                                {activeTab === 'share' && <WiredShareTabView />}
                            </>
                        )}
                    </HandheldWiredToolsView>
                    {roomWindows}
                </>
            </NativeTextTree>
        );

    return (
        <NativeTextTree>
            <>
                {isVariableHighlightActive && !!variableHighlightOverlays.length && (
                    <div className="pointer-events-none absolute left-0 top-0 z-30">
                        {variableHighlightOverlays.map((overlay) => (
                            <div
                                key={overlay.key}
                                className="pointer-events-none absolute"
                                style={{
                                    left: overlay.x,
                                    top: overlay.y,
                                    transform: 'translateX(-50%)'
                                }}
                            >
                                {overlay.hasValue && (
                                    <div className="absolute left-1/2 -top-7.5 -translate-x-1/2">
                                        <div className="relative min-w-6 rounded-lg bg-[#86aebccc] px-2 py-1 text-center text-[12px] font-bold leading-none text-white shadow-[inset_0_0_0_1px_rgba(176,211,225,.7)]">
                                            {overlay.value ?? 0}
                                            <span className="absolute left-1/2 -bottom-1.75 z-10 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[7px] border-x-transparent border-t-[#86aebccc]" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                <OctaneCardView
                    handheldScale={HANDHELD_MIN_FRAME_SCALE}
                    handheldPeek={{ label: localizeWithFallback('wiredmenu.title', 'Wired Creator Tools (:wired)') }}
                    className="octane-wired-menu min-w-130 max-w-130"
                    theme="primary-slim"
                    uniqueKey="wired-creator-tools"
                    windowPosition={DraggableWindowPosition.TOP_LEFT}
                >
                    <OctaneCardHeaderView
                        headerText={localizeWithFallback('wiredmenu.title', 'Wired Creator Tools (:wired)')}
                        onCloseClick={() => setIsVisible(false)}
                    />
                    <OctaneCardTabsView justifyContent="start">
                        {TABS.map((tab) => (
                            <OctaneCardTabsItemView key={tab.key} isActive={activeTab === tab.key} onClick={() => setActiveTab(tab.key)}>
                                <Text>{localizeWithFallback(wiredMenuTabKey(tab.key), tab.label)}</Text>
                            </OctaneCardTabsItemView>
                        ))}
                    </OctaneCardTabsView>
                    <OctaneCardContentView className="text-black bg-[#e9e6d9]" gap={3}>
                        {activeTab === 'monitor' && <WiredMonitorTabView {...monitorTabProps} />}
                        {activeTab === 'inspection' && <WiredInspectionTabView {...inspectionTabProps} />}
                        {activeTab === 'variables' && <WiredVariablesTabView {...variablesTabProps} />}
                        {activeTab === 'settings' && <WiredToolsSettingsTabView onOpenSelfDonation={() => setIsSelfDonationOpen(true)} />}
                        {activeTab === 'chests' && <WiredChestsTabView />}
                        {activeTab === 'share' && <WiredShareTabView />}
                    </OctaneCardContentView>
                </OctaneCardView>
                {isMonitorHistoryOpen && (
                    <OctaneCardView
                        handheldScale={HANDHELD_MIN_FRAME_SCALE}
                        className="octane-wired-menu min-w-190 max-w-190 max-h-130"
                        theme="primary-slim"
                        uniqueKey="wired-monitor-history"
                        windowPosition={DraggableWindowPosition.TOP_LEFT}
                        offsetLeft={560}
                        offsetTop={40}
                    >
                        <OctaneCardHeaderView
                            headerText={localizeWithFallback('wiredmenu.monitor.history.title', 'Wired Monitor Logs')}
                            onCloseClick={() => setIsMonitorHistoryOpen(false)}
                        />
                        <OctaneCardContentView className="text-black bg-[#f4efe3] p-3 flex flex-col gap-3" overflow="hidden">
                            <div className="flex flex-wrap items-center gap-2 text-[12px]">
                                <span className="text-[#555]">{localizeWithFallback('octane.wired_tools.severity', 'Severity:')}</span>
                                {['ALL', 'WARNING', 'ERROR'].map((severity) => (
                                    <BaseButton
                                        key={severity}
                                        className={`rounded border px-2 py-0.5 ${monitorHistorySeverityFilter === severity ? 'border-[#4d7892] bg-[#dbeaf4] text-[#1a4d68]' : 'border-[#b8b2a4] bg-white text-[#555]'}`}
                                        type="button"
                                        onClick={() => setMonitorHistorySeverityFilter(severity as 'ALL' | 'ERROR' | 'WARNING')}
                                    >
                                        {severity}
                                    </BaseButton>
                                ))}
                                <span className="ml-2 text-[#555]">{localizeWithFallback('octane.wired_tools.type', 'Type:')}</span>
                                <Select
                                    className="rounded border border-[#b8b2a4] bg-white px-2 py-0.5 text-[12px]"
                                    value={monitorHistoryTypeFilter}
                                    onChange={(event) => setMonitorHistoryTypeFilter(event.target.value)}
                                >
                                    {monitorHistoryTypeOptions.map((type) => (
                                        <option key={type} value={type}>
                                            {type}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <div className="grow overflow-y-auto border border-[#d1ccbf] rounded bg-white">
                                <table className="w-full text-[12px]">
                                    <thead className="bg-[#efede5] sticky top-0">
                                        <tr>
                                            <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.type_2', 'Type')}</th>
                                            <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.severity_2', 'Severity')}</th>
                                            <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.trigger', 'Trigger')}</th>
                                            <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.motivation', 'Motivation')}</th>
                                            <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.occurred_at', 'Occurred at')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {!filteredMonitorHistoryRows.length && (
                                            <tr>
                                                <td className="px-2 py-3 text-center text-[#8b8678]" colSpan={5}>
                                                    {localizeWithFallback(
                                                        'octane.wired_tools.no_log_history_for_the_current',
                                                        'No log history for the current filters'
                                                    )}
                                                </td>
                                            </tr>
                                        )}
                                        {filteredMonitorHistoryRows.map((row, index) => (
                                            <tr
                                                key={row.id}
                                                className={`${index % 2 === 0 ? 'bg-white' : 'bg-[#f8f6f0]'} cursor-pointer hover:bg-[#e8eefc]`}
                                                onClick={() =>
                                                    openMonitorLogDetails(row.type, {
                                                        severity: row.category,
                                                        occurredAt: row.occurredAt,
                                                        reason: row.reason,
                                                        sourceLabel: row.sourceLabel,
                                                        sourceId: row.sourceId
                                                    })
                                                }
                                            >
                                                <td className="px-2 py-1 text-[#1b57b2]">{row.type}</td>
                                                <td className="px-2 py-1">{row.category}</td>
                                                <td className="px-2 py-1">{formatMonitorSource(row.sourceLabel, row.sourceId)}</td>
                                                <td className="px-2 py-1 text-[#555]">{row.reason}</td>
                                                <td className="px-2 py-1">{row.occurredAt}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </OctaneCardContentView>
                    </OctaneCardView>
                )}
                {isMonitorInfoOpen && (
                    <OctaneCardView
                        handheldScale={HANDHELD_MIN_FRAME_SCALE}
                        className="octane-wired-menu min-w-140 max-w-140 max-h-130"
                        theme="primary-slim"
                        uniqueKey="wired-monitor-info"
                        windowPosition={DraggableWindowPosition.TOP_LEFT}
                        offsetLeft={610}
                        offsetTop={80}
                    >
                        <OctaneCardHeaderView
                            headerText={localizeWithFallback('wiredmenu.monitor.info.title', 'Wired Monitor Information')}
                            onCloseClick={() => setIsMonitorInfoOpen(false)}
                        />
                        <OctaneCardContentView className="text-black bg-[#f4efe3] p-4 flex flex-col gap-4 overflow-y-auto">
                            {monitorInfoSections.map((section) => (
                                <div key={section.title} className="flex flex-col gap-1">
                                    <Text bold>{section.title}</Text>
                                    {section.lines.map((line, index) => (
                                        <Text key={`${section.title}-${index}`}>{line}</Text>
                                    ))}
                                </div>
                            ))}
                        </OctaneCardContentView>
                    </OctaneCardView>
                )}
                {roomWindows}
                {!!selectedMonitorErrorInfo && (
                    <OctaneCardView
                        handheldScale={HANDHELD_MIN_FRAME_SCALE}
                        className="octane-wired-menu min-w-117.5 max-w-117.5 max-h-125"
                        theme="primary-slim"
                        uniqueKey="wired-monitor-error-info"
                        windowPosition={DraggableWindowPosition.TOP_LEFT}
                        offsetLeft={660}
                        offsetTop={120}
                    >
                        <OctaneCardHeaderView
                            headerText={localizeWithFallback('wiredmenu.error_info.title', 'Wired Error Information')}
                            onCloseClick={() => {
                                setSelectedMonitorErrorType(null);
                                setSelectedMonitorLogDetails(null);
                            }}
                        />
                        <OctaneCardContentView className="text-black bg-[#f4efe3] p-4 flex flex-col gap-3 overflow-y-auto">
                            <div className="flex items-start justify-between gap-3">
                                <Text bold>{selectedMonitorErrorInfo.title}</Text>
                                <span
                                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${(selectedMonitorLogDetails?.severity ?? selectedMonitorErrorInfo.severity) === 'WARNING' ? 'bg-[#d4f0d0] text-[#2a6a24]' : 'bg-[#f6d7d7] text-[#8c2424]'}`}
                                >
                                    {selectedMonitorLogDetails?.severity ?? selectedMonitorErrorInfo.severity}
                                </span>
                            </div>
                            {!!selectedMonitorLogDetails && (
                                <div className="rounded border border-[#d8d2c3] bg-white/60 p-3 flex flex-col gap-1">
                                    <Text>
                                        <b>{localizeWithFallback('octane.wired_tools.trigger_2', 'Trigger:')}</b> {selectedMonitorDetailSource}
                                    </Text>
                                    <Text>
                                        <b>{localizeWithFallback('octane.wired_tools.motivation_2', 'Motivation:')}</b> {selectedMonitorLogDetails.reason}
                                    </Text>
                                    {!!selectedMonitorLogDetails.amount && (
                                        <Text>
                                            <b>{localizeWithFallback('octane.wired_tools.amount_2', 'Amount:')}</b> {selectedMonitorLogDetails.amount}
                                        </Text>
                                    )}
                                    {!!selectedMonitorLogDetails.latest && (
                                        <Text>
                                            <b>{localizeWithFallback('octane.wired_tools.latest_occurrence', 'Latest occurrence:')}</b>{' '}
                                            {selectedMonitorLogDetails.latest}
                                        </Text>
                                    )}
                                    {!!selectedMonitorLogDetails.occurredAt && (
                                        <Text>
                                            <b>{localizeWithFallback('octane.wired_tools.occurred_at_2', 'Occurred at:')}</b>{' '}
                                            {selectedMonitorLogDetails.occurredAt}
                                        </Text>
                                    )}
                                </div>
                            )}
                            {selectedMonitorErrorInfo.description.map((paragraph, index) => (
                                <Text key={index}>{paragraph}</Text>
                            ))}
                        </OctaneCardContentView>
                    </OctaneCardView>
                )}
            </>
        </NativeTextTree>
    );
};
