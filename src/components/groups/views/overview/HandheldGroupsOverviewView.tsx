import type { FC } from 'react';
import { GroupInvitationText, GroupsOverviewText, getGroupsOverviewRowLook } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { GROUPS_OVERVIEW_NAVIGATION, GroupsOverviewList } from '../../../../state/groupsOverviewStore';
import { GroupIcon, HandheldGroupBadge, HandheldGroupSheet } from '../handheld/HandheldGroupParts';
import { type GroupsOverviewModel, GroupsOverviewSort } from './GroupsOverviewView';

/**
 * The groups overview on a phone: the six lists as pill tabs (the invitations one with the pending count), the list's
 * description, the search, the groups as cards (badge, name, members and role, description, then the answers to an
 * invitation, the home room or the date / inviter), the pages, and the settings and "create group" or "reject all"
 * in the bottom bar. GroupsOverviewView keeps the state and the packets.
 */
export const HandheldGroupsOverviewView: FC<GroupsOverviewModel> = (model) => {
    const { listType, searchText, entries, pageIndex, pageCount, totalResults, isLoading, statusText, pendingCount, canRejectAll } = model;
    const isInvitations = listType === GroupsOverviewList.INVITATIONS;
    const tabs = GROUPS_OVERVIEW_NAVIGATION.map((type) => ({
        id: type.toString(),
        label: GroupsOverviewText.list(type),
        count: type === GroupsOverviewList.INVITATIONS ? pendingCount : 0
    }));

    return (
        <HandheldGroupSheet
            activeTab={listType.toString()}
            className="octane-handheld-groups-overview"
            tabs={tabs}
            tabsLabel={GroupsOverviewText.title()}
            title={GroupsOverviewText.title()}
            uniqueKey="groups-overview"
            onClose={model.onClose}
            onTab={(id) => model.onSelectList(Number(id))}
        >
            <p className="octane-handheld-groups__note">{GroupsOverviewText.listDescription(listType)}</p>
            <div className="octane-handheld-groups__search">
                <input
                    aria-label={GroupsOverviewText.search()}
                    className="octane-handheld-groups__input"
                    enterKeyHint="search"
                    maxLength={30}
                    placeholder={GroupsOverviewText.search()}
                    type="search"
                    value={searchText}
                    onChange={(event) => model.onSearch(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') model.onSubmitSearch();
                    }}
                />
            </div>
            <GroupsOverviewSort className="octane-handheld-groups__select" model={model} />
            <div aria-busy={isLoading} className="octane-handheld-groups__members" data-testid="groups-overview-list">
                {statusText && (
                    <p className="octane-handheld-groups__empty" role="status">
                        {statusText}
                    </p>
                )}
                {entries.map((row) => {
                    const look = getGroupsOverviewRowLook(row, listType);
                    const isBusy = model.isRowBusy(row);

                    return (
                        <article
                            key={`${row.groupId}:${row.invitationId}`}
                            className="octane-handheld-groups__member octane-handheld-groups-overview__card"
                            data-rank={look.role?.tone ?? 'none'}
                            data-testid={`groups-overview-row-${row.groupId}`}
                        >
                            <div className="octane-handheld-groups-overview__card-head">
                                <BaseButton className="octane-handheld-groups__member-profile" onClick={() => model.onOpenGroup(row)}>
                                    <span className="octane-handheld-groups__member-head">
                                        <HandheldGroupBadge badgeCode={row.badgeCode} />
                                    </span>
                                    <span className="octane-handheld-groups__member-text">
                                        <span className="octane-handheld-groups__member-name">{row.name}</span>
                                        <span className="octane-handheld-groups__member-meta">
                                            {look.role && (
                                                <span className="octane-handheld-groups__rank" data-rank={look.role.tone}>
                                                    {look.role.text}
                                                </span>
                                            )}
                                            <span className="octane-handheld-groups__member-since">{GroupsOverviewText.members(row.memberCount)}</span>
                                        </span>
                                    </span>
                                </BaseButton>
                                {look.isInvitation && (
                                    <span className="octane-handheld-groups__member-answers">
                                        <BaseButton
                                            aria-label={`${GroupInvitationText.accept()}: ${row.name}`}
                                            className="octane-handheld-groups__round"
                                            data-tone="ok"
                                            disabled={isBusy}
                                            onClick={() => model.onAccept(row)}
                                        >
                                            <GroupIcon name="check" />
                                        </BaseButton>
                                        <BaseButton
                                            aria-label={`${GroupInvitationText.reject()}: ${row.name}`}
                                            className="octane-handheld-groups__round"
                                            data-tone="danger"
                                            disabled={isBusy}
                                            onClick={() => model.onReject(row)}
                                        >
                                            <GroupIcon name="cross" />
                                        </BaseButton>
                                    </span>
                                )}
                                {look.showHomeRoom && (
                                    <BaseButton
                                        aria-label={`${GroupsOverviewText.homeRoom()}: ${row.name}`}
                                        className="octane-handheld-groups__round"
                                        onClick={() => model.onHomeRoom(row)}
                                    >
                                        <GroupIcon name="home" />
                                    </BaseButton>
                                )}
                            </div>
                            {!!row.description && <p className="octane-handheld-groups-overview__description">{row.description}</p>}
                            {look.metadata && <p className="octane-handheld-groups-overview__metadata">{look.metadataTooltip ?? look.metadata}</p>}
                        </article>
                    );
                })}
            </div>
            {pageCount > 1 && (
                <nav aria-label={GroupsOverviewText.list(listType)} className="octane-handheld-groups__pager">
                    <BaseButton
                        aria-label={GroupsOverviewText.previous()}
                        className="octane-handheld-groups__pager-button"
                        disabled={isLoading || pageIndex === 0}
                        onClick={() => model.onPage(-1)}
                    >
                        <GroupIcon name="back" />
                    </BaseButton>
                    <span className="octane-handheld-groups__pager-page">{GroupsOverviewText.page(pageIndex + 1, pageCount, totalResults)}</span>
                    <BaseButton
                        aria-label={GroupsOverviewText.next()}
                        className="octane-handheld-groups__pager-button"
                        disabled={isLoading || pageIndex + 1 >= pageCount}
                        onClick={() => model.onPage(1)}
                    >
                        <GroupIcon name="forward" />
                    </BaseButton>
                </nav>
            )}
            <footer className="octane-handheld-groups__bar">
                <BaseButton className="octane-handheld-groups__button is-secondary" onClick={model.onSettings}>
                    {GroupsOverviewText.settings()}
                </BaseButton>
                {isInvitations ? (
                    <BaseButton
                        className="octane-handheld-groups__button is-primary"
                        data-testid="groups-overview-reject-all"
                        disabled={!canRejectAll}
                        onClick={model.onRejectAll}
                    >
                        {GroupInvitationText.rejectAll()}
                    </BaseButton>
                ) : (
                    <BaseButton className="octane-handheld-groups__button is-primary" onClick={model.onCreateGroup}>
                        {GroupsOverviewText.create()}
                    </BaseButton>
                )}
            </footer>
        </HandheldGroupSheet>
    );
};
