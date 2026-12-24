import type { GroupListEntryData } from '@octane/renderer';
import type { FC, KeyboardEvent } from 'react';
import {
    GROUP_LIST_SORTS,
    GroupInvitationText,
    GroupsOverviewText,
    getGroupResultText,
    getGroupsOverviewRowLook,
    isGroupListSortable,
    NotificationBubbleType
} from '../../../../api';
import groupsInvitesIcon from '../../../../assets/images/groups/overview/groups_invites_icon.png';
import groupsNewIcon from '../../../../assets/images/groups/overview/groups_new_icon.png';
import groupsSearchIcon from '../../../../assets/images/groups/overview/groups_search_icon.png';
import groupsSettingsIcon from '../../../../assets/images/groups/overview/groups_settings_icon.png';
import groupsSmallIcon from '../../../../assets/images/groups/overview/groups_small_icon.png';
import groupsTrendingIcon from '../../../../assets/images/groups/overview/groups_trending_icon.png';
import { Button, LayoutBadgeImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { TabBar, TabBarTab } from '../../../../common/TabBar';
import { Hint } from '../../../../common/Tooltip';
import { useGroupInvitationActions, useGroupsOverviewActions, useGroupsOverviewEvents, useNotificationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { GroupsOverviewList, selectGroupsOverviewPageCount, useGroupsOverviewStore } from '../../../../state/groupsOverviewStore';
import { HandheldGroupsOverviewView } from './HandheldGroupsOverviewView';

/** AIR's navigation: Discover (trending, newest), then Your groups (all, owned, administrated, invitations). */
export const GROUPS_OVERVIEW_DISCOVER = [GroupsOverviewList.TRENDING, GroupsOverviewList.NEWEST] as const;
export const GROUPS_OVERVIEW_YOURS = [
    GroupsOverviewList.ALL,
    GroupsOverviewList.OWNED,
    GroupsOverviewList.ADMINISTRATED,
    GroupsOverviewList.INVITATIONS
] as const;

/** What both twins draw and call. */
export interface GroupsOverviewModel {
    listType: number;
    /** The order of the list on screen; null for a list with an order of its own. */
    sortOrder: number | null;
    searchText: string;
    entries: GroupListEntryData[];
    pageIndex: number;
    pageCount: number;
    totalResults: number;
    isLoading: boolean;
    /** The loading, error or empty text over the list; null when rows show. */
    statusText: string | null;
    pendingCount: number;
    canRejectAll: boolean;
    isRowBusy: (row: GroupListEntryData) => boolean;
    onSelectList: (listType: number) => void;
    onSort: (sortOrder: number) => void;
    onSearch: (text: string) => void;
    onSubmitSearch: () => void;
    onPage: (delta: number) => void;
    onOpenGroup: (row: GroupListEntryData) => void;
    onHomeRoom: (row: GroupListEntryData) => void;
    onAccept: (row: GroupListEntryData) => void;
    onReject: (row: GroupListEntryData) => void;
    onRejectAll: () => void;
    onSettings: () => void;
    onCreateGroup: () => void;
    onClose: () => void;
}

/** AIR's navigation icons (groups_overview: group_groups_*_icon, newnavigator_icon_group_owner / _admin). */
const LIST_ICONS: Record<number, string> = {
    [GroupsOverviewList.ALL]: groupsSmallIcon,
    [GroupsOverviewList.INVITATIONS]: groupsInvitesIcon,
    [GroupsOverviewList.TRENDING]: groupsTrendingIcon,
    [GroupsOverviewList.NEWEST]: groupsNewIcon
};

/** The navigation icon of a list. */
const ListIcon: FC<{ listType: number }> = ({ listType }) => {
    if (listType === GroupsOverviewList.OWNED) return <i aria-hidden="true" className="octane-icon icon-group-small-owner" />;
    if (listType === GroupsOverviewList.ADMINISTRATED) return <i aria-hidden="true" className="octane-icon icon-group-small-admin" />;

    return <img alt="" className="octane-groups-overview__nav-image" draggable={false} src={LIST_ICONS[listType]} />;
};

/**
 * AIR's groups overview (GroupsController / GroupsView, layout groups_overview): the six lists at the left, the list's
 * title and description in the header with the invitation settings, the name search, pages of 20 group rows and the
 * paging. Opened by `groups/open` (the Me menu) and `groups/invites`; the invitations list is list 3. Holds the state
 * of both twins and the one reader of the overview packets.
 */
export const GroupsOverviewView: FC = () => {
    useGroupsOverviewEvents();

    const isOpen = useGroupsOverviewStore((state) => state.isOpen);
    const listType = useGroupsOverviewStore((state) => state.listType);
    const sortOrder = useGroupsOverviewStore((state) => state.sortOrder);
    const searchText = useGroupsOverviewStore((state) => state.searchText);
    const query = useGroupsOverviewStore((state) => state.query);
    const entries = useGroupsOverviewStore((state) => state.entries);
    const pageIndex = useGroupsOverviewStore((state) => state.pageIndex);
    const totalResults = useGroupsOverviewStore((state) => state.totalResults);
    const isLoading = useGroupsOverviewStore((state) => state.isLoading);
    const errorCode = useGroupsOverviewStore((state) => state.errorCode);
    const pageCount = useGroupsOverviewStore(selectGroupsOverviewPageCount);
    const pendingCount = useGroupInvitationsStore((state) => state.pendingCount);
    const pendingActionIds = useGroupInvitationsStore((state) => state.pendingActionIds);
    const rejectAllPending = useGroupInvitationsStore((state) => state.rejectAllPending);
    const overviewActions = useGroupsOverviewActions();
    const { respondGroupInvitation, rejectAllGroupInvitations, openGroupInvitationSettings } = useGroupInvitationActions();
    const { showConfirm = null, showSingleBubble = null } = useNotificationActions();
    const isHandheld = useIsHandheld();

    if (!isOpen) return null;

    let statusText: string | null = null;

    if (isLoading) statusText = GroupsOverviewText.loading();
    else if (errorCode) statusText = getGroupResultText(errorCode);
    else if (!entries.length) statusText = GroupsOverviewText.empty(listType, query);

    const model: GroupsOverviewModel = {
        listType,
        sortOrder: isGroupListSortable(listType) ? sortOrder : null,
        searchText,
        entries,
        pageIndex,
        pageCount,
        totalResults,
        isLoading,
        statusText,
        pendingCount,
        canRejectAll: !rejectAllPending && pendingCount > 0,
        isRowBusy: (row) => rejectAllPending || pendingActionIds.includes(row.invitationId),
        onSelectList: overviewActions.selectGroupsList,
        onSort: overviewActions.selectGroupsSort,
        onSearch: overviewActions.changeGroupsSearch,
        onSubmitSearch: overviewActions.submitGroupsSearch,
        onPage: overviewActions.changeGroupsPage,
        onOpenGroup: (row) => overviewActions.openOverviewGroup(row.groupId),
        onHomeRoom: (row) => overviewActions.openOverviewHomeRoom(row.homeRoomId),
        onAccept: (row) => respondGroupInvitation(row.invitationId, true),
        onReject: (row) => respondGroupInvitation(row.invitationId, false),
        onRejectAll: () => {
            if (rejectAllPending || pendingCount <= 0) return;

            showConfirm?.(
                GroupInvitationText.rejectAllConfirm(),
                () => {
                    rejectAllGroupInvitations();
                },
                null,
                null,
                null,
                GroupInvitationText.rejectAllTitle()
            );
        },
        onSettings: openGroupInvitationSettings,
        onCreateGroup: () => {
            if (!overviewActions.createGroupFromOverview()) showSingleBubble?.(GroupsOverviewText.createHcRequired(), NotificationBubbleType.INFO);
        },
        onClose: overviewActions.closeGroupsOverview
    };

    if (isHandheld) return <HandheldGroupsOverviewView {...model} />;

    return <DesktopGroupsOverviewView {...model} />;
};

/** The order menu of the player's own lists (groups.sort.*); nothing on a list with an order of its own. */
export const GroupsOverviewSort: FC<{ model: GroupsOverviewModel; className: string }> = ({ model, className }) =>
    model.sortOrder === null ? null : (
        <Select
            aria-label={GroupsOverviewText.sortBy()}
            className={className}
            data-testid="groups-overview-sort"
            value={model.sortOrder}
            onChange={(event) => model.onSort(Number(event.target.value))}
        >
            {GROUP_LIST_SORTS.map((sortOrder) => (
                <option key={sortOrder} value={sortOrder}>
                    {GroupsOverviewText.sort(sortOrder)}
                </option>
            ))}
        </Select>
    );

const DesktopGroupsOverviewView: FC<GroupsOverviewModel> = (model) => {
    const { listType, searchText, entries, pageIndex, pageCount, totalResults, isLoading, statusText, pendingCount, canRejectAll } = model;
    const isInvitations = listType === GroupsOverviewList.INVITATIONS;

    const navigation = (lists: readonly number[], label: string) => (
        <>
            <span className="octane-groups-overview__nav-heading">{label}</span>
            <TabBar aria-label={label} className="octane-groups-overview__nav-list" value={lists.includes(listType) ? listType : null}>
                {lists.map((type) => (
                    <TabBarTab
                        key={type}
                        className={`octane-groups-overview__nav-item${type === listType ? ' is-active' : ''}`}
                        data-testid={`groups-overview-list-${type}`}
                        value={type}
                        onClick={() => model.onSelectList(type)}
                    >
                        <span className="octane-groups-overview__nav-icon-box">
                            <ListIcon listType={type} />
                        </span>
                        <span className="octane-groups-overview__nav-label">{GroupsOverviewText.list(type)}</span>
                        {type === GroupsOverviewList.INVITATIONS && pendingCount > 0 && (
                            <span className="octane-groups-overview__count" data-testid="groups-overview-invitation-count">
                                {pendingCount}
                            </span>
                        )}
                    </TabBarTab>
                ))}
            </TabBar>
        </>
    );

    const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') model.onSubmitSearch();
    };

    return (
        <NativeTextTree>
            <OctaneCardView className="octane-groups-window octane-groups-overview" isResizable={false} theme="primary-slim" uniqueKey="groups-overview">
                <OctaneCardHeaderView headerText={GroupsOverviewText.title()} onCloseClick={model.onClose} />
                <OctaneCardContentView className="octane-groups-content octane-groups-overview__content" overflow="hidden">
                    <header className="octane-groups-overview__header">
                        <div className="octane-groups-overview__header-inner">
                            <span className="octane-groups-overview__section-title">{GroupsOverviewText.list(listType)}</span>
                            <span className="octane-groups-overview__section-description">{GroupsOverviewText.listDescription(listType)}</span>
                            <Hint content={GroupsOverviewText.settings()}>
                                <BaseButton aria-label={GroupsOverviewText.settings()} className="octane-groups-overview__settings" onClick={model.onSettings}>
                                    <img alt="" draggable={false} src={groupsSettingsIcon} />
                                </BaseButton>
                            </Hint>
                        </div>
                    </header>
                    <nav className="octane-groups-overview__nav">
                        {navigation(GROUPS_OVERVIEW_DISCOVER, GroupsOverviewText.discover())}
                        <span aria-hidden="true" className="octane-groups-overview__nav-rule" />
                        {navigation(GROUPS_OVERVIEW_YOURS, GroupsOverviewText.yours())}
                        <BaseButton className="octane-groups-overview__nav-item is-create" onClick={model.onCreateGroup}>
                            <span className="octane-groups-overview__nav-icon-box">
                                <i aria-hidden="true" className="octane-icon icon-add" />
                            </span>
                            <span className="octane-groups-overview__nav-label">{GroupsOverviewText.create()}</span>
                        </BaseButton>
                    </nav>
                    <section className="octane-groups-overview__main">
                        <div className="octane-groups-overview__toolbar">
                            <label className={`octane-groups-overview__search${isInvitations ? ' is-narrow' : ''}`}>
                                <img alt="" className="octane-groups-overview__search-icon" draggable={false} src={groupsSearchIcon} />
                                <input
                                    aria-label={GroupsOverviewText.search()}
                                    className="octane-groups-overview__search-input"
                                    maxLength={30}
                                    placeholder={GroupsOverviewText.search()}
                                    type="text"
                                    value={searchText}
                                    onChange={(event) => model.onSearch(event.target.value)}
                                    onKeyDown={onSearchKey}
                                />
                            </label>
                            <GroupsOverviewSort className="octane-groups-overview__sort" model={model} />
                            {isInvitations && (
                                <Button className="octane-groups-overview__reject-all" disabled={!canRejectAll} onClick={model.onRejectAll}>
                                    {GroupInvitationText.rejectAll()}
                                </Button>
                            )}
                        </div>
                        <div aria-busy={isLoading} className="octane-groups-overview__list-box">
                            <ul className="octane-groups-overview__list" data-testid="groups-overview-list">
                                {entries.map((row) => (
                                    <GroupsOverviewRow key={`${row.groupId}:${row.invitationId}`} listType={listType} model={model} row={row} />
                                ))}
                            </ul>
                            {statusText && (
                                <span className="octane-groups-overview__status" role="status">
                                    {statusText}
                                </span>
                            )}
                        </div>
                        <footer className="octane-groups-overview__paging">
                            <Button className="octane-groups-overview__page-button" disabled={isLoading || pageIndex === 0} onClick={() => model.onPage(-1)}>
                                {GroupsOverviewText.previous()}
                            </Button>
                            <span className="octane-groups-overview__page-text">{GroupsOverviewText.page(pageIndex + 1, pageCount, totalResults)}</span>
                            <Button
                                className="octane-groups-overview__page-button"
                                disabled={isLoading || pageIndex + 1 >= pageCount}
                                onClick={() => model.onPage(1)}
                            >
                                {GroupsOverviewText.next()}
                            </Button>
                        </footer>
                    </section>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};

/** One group (AIR GroupRowView, group_row): badge, name, members and role, description, then the row's link or answers. */
const GroupsOverviewRow: FC<{ row: GroupListEntryData; listType: number; model: GroupsOverviewModel }> = ({ row, listType, model }) => {
    const look = getGroupsOverviewRowLook(row, listType);
    const isBusy = model.isRowBusy(row);

    return (
        <NativeTextTree>
            <li className="octane-groups-overview__row" data-testid={`groups-overview-row-${row.groupId}`}>
                <div className="octane-groups-overview__row-head">
                    <BaseButton aria-label={row.name} className="octane-groups-overview__badge" onClick={() => model.onOpenGroup(row)}>
                        <LayoutBadgeImageView badgeCode={row.badgeCode} isGroup={true} />
                    </BaseButton>
                    <span className="octane-groups-overview__heading">
                        <BaseButton className="octane-groups-overview__name" onClick={() => model.onOpenGroup(row)}>
                            {row.name}
                        </BaseButton>
                        <span className="octane-groups-overview__members">{GroupsOverviewText.members(row.memberCount)}</span>
                    </span>
                    {look.role && (
                        <span className="octane-groups-overview__role" data-role={look.role.tone}>
                            {look.role.text}
                        </span>
                    )}
                </div>
                <p className="octane-groups-overview__description">{row.description}</p>
                <div className="octane-groups-overview__row-foot">
                    {look.isInvitation && (
                        <span className="octane-groups-overview__answers">
                            <Button className="octane-groups-overview__accept" disabled={isBusy} onClick={() => model.onAccept(row)}>
                                {GroupInvitationText.accept()}
                            </Button>
                            <Button disabled={isBusy} onClick={() => model.onReject(row)}>
                                {GroupInvitationText.reject()}
                            </Button>
                        </span>
                    )}
                    {look.showHomeRoom && (
                        <BaseButton className="octane-groups-overview__home-room" onClick={() => model.onHomeRoom(row)}>
                            {GroupsOverviewText.homeRoom()}
                        </BaseButton>
                    )}
                    {look.metadata &&
                        (look.metadataTooltip ? (
                            <Hint content={look.metadataTooltip}>
                                {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the Hint target must take focus or its tooltip is mouse-only. */}
                                <span className={`octane-groups-overview__metadata${look.isInvitation ? ' is-invitation' : ''}`} tabIndex={0}>
                                    {look.metadata}
                                </span>
                            </Hint>
                        ) : (
                            <span className={`octane-groups-overview__metadata${look.isInvitation ? ' is-invitation' : ''}`}>{look.metadata}</span>
                        ))}
                    <Button className="octane-groups-overview__details" onClick={() => model.onOpenGroup(row)}>
                        {GroupsOverviewText.details()}
                    </Button>
                </div>
            </li>
        </NativeTextTree>
    );
};
