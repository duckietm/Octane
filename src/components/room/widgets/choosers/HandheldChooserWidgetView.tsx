import { type FC, useState } from 'react';
import { localizeWithFallback, type RoomObjectItem } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { DraggableWindow } from '../../../../common/draggable-window';
import { HandheldActionBar, HandheldCheckRow, HandheldPageButton } from '../../../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../../../common/handheld/HandheldSheetFrame';
import { InfiniteScroll } from '../../../../common/InfiniteScroll';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { ToggleButton } from '../../../../common/ToggleButton';

export interface HandheldChooserRow {
    key: string;
    item: RoomObjectItem;
    name: string;
    /** The user's type, or the furni's owner ("-" for Builders Club and temporary furni). */
    detail: string;
    /** The furni's id (the desktop's ID column); null for users. */
    id: number | null;
    selected: boolean;
    checked: boolean;
}

export interface HandheldChooserWidgetViewProps {
    title: string;
    isUsers: boolean;
    /** The room owner's furni chooser: rows can be checked and picked up together. */
    pickall: boolean;
    search: string;
    onSearch: (value: string) => void;
    filter: string;
    /** The value of the menu's "all" entry. */
    filterAll: string;
    filterOptions: { value: string; label: string }[];
    onFilter: (value: string) => void;
    rows: HandheldChooserRow[];
    foundText: string;
    allChecked: boolean;
    onToggleAll: () => void;
    onChoose: (item: RoomObjectItem) => void;
    onToggleChecked: (item: RoomObjectItem) => void;
    canPickAll: boolean;
    onPickAll: () => void;
    onClose: () => void;
}

/**
 * The staff user / furni chooser on a phone: a sheet in the Octane handheld look (HandheldRoomTools.css) with the search
 * and the type / owner menu on top, the rows as 52 px cards (name, then type or owner and id), the number found and,
 * for the room owner, "select all" and "pick up" in a bar at the bottom. A row picked to select it in the room puts the
 * sheet aside behind the peek bar so the room and its selection show; the eye does the same. ChooserWidgetView keeps
 * the filters, the picks, the highlight and the packet.
 */
export const HandheldChooserWidgetView: FC<HandheldChooserWidgetViewProps> = (props) => {
    const {
        title,
        isUsers,
        pickall,
        search,
        onSearch,
        filter,
        filterAll,
        filterOptions,
        onFilter,
        rows,
        foundText,
        allChecked,
        onToggleAll,
        onChoose,
        onToggleChecked,
        canPickAll,
        onPickAll,
        onClose
    } = props;
    // The hint of the peek bar while the sheet is aside (what was picked), or null while it is on screen.
    const [aside, setAside] = useState<string | null>(null);
    const filterLabel = isUsers ? localizeWithFallback('new_user_chooser.col.type', 'Type') : localizeWithFallback('new_furni_chooser.col.owner', 'Owner');
    const idLabel = localizeWithFallback('new_furni_chooser.col.id', 'ID');
    const showRoom = localizeWithFallback('octane.handheld.window.peek', 'Show the room');

    const choose = (row: HandheldChooserRow) => {
        onChoose(row.item);

        // One pick selects it in the room: show the room. The owner's checks stay on the sheet.
        if (!pickall) setAside(row.name);
    };

    return (
        <NativeTextTree>
            <DraggableWindow
                handheldSheet
                handheldPeek={aside !== null ? { label: title, hint: aside || undefined, forced: true, onReturn: () => setAside(null) } : undefined}
                uniqueKey={isUsers ? 'user-chooser' : 'furni-chooser'}
            >
                <HandheldSheetFrame
                    className="octane-handheld-page octane-handheld-chooser"
                    headerExtra={
                        <BaseButton
                            aria-label={showRoom}
                            className="octane-handheld-sheet__caption-button octane-handheld-chooser__look"
                            data-testid="chooser-show-room"
                            onClick={() => setAside('')}
                        >
                            <svg aria-hidden="true" viewBox="0 0 16 16">
                                <path d="M1.5 8 C3.5 4.5 5.6 3 8 3 C10.4 3 12.5 4.5 14.5 8 C12.5 11.5 10.4 13 8 13 C5.6 13 3.5 11.5 1.5 8 Z" />
                                <circle cx="8" cy="8" r="2.2" />
                            </svg>
                        </BaseButton>
                    }
                    icon={isUsers ? 'icon-me-profile' : 'icon-inventory'}
                    title={title}
                    onClose={onClose}
                >
                    <div className="octane-handheld-page__detail" data-testid="handheld-chooser" data-kind={isUsers ? 'users' : 'furni'}>
                        <div className="octane-handheld-chooser__bar">
                            <div className="octane-handheld-chooser__search">
                                <input
                                    aria-label={localizeWithFallback('new_chooser.search', 'Search')}
                                    className="octane-handheld-chooser__input"
                                    enterKeyHint="search"
                                    placeholder={localizeWithFallback('new_chooser.search', 'Search')}
                                    type="search"
                                    value={search}
                                    onChange={(event) => onSearch(event.target.value)}
                                />
                                {search.length > 0 && (
                                    <BaseButton
                                        aria-label={localizeWithFallback('generic.clear', 'Clear')}
                                        className="octane-handheld-chooser__clear"
                                        onClick={() => onSearch('')}
                                    >
                                        <svg aria-hidden="true" viewBox="0 0 16 16">
                                            <path d="M4 4 L12 12 M12 4 L4 12" />
                                        </svg>
                                    </BaseButton>
                                )}
                            </div>
                            <Select
                                aria-label={filterLabel}
                                className="octane-handheld-chooser__filter"
                                value={filter}
                                onChange={(event) => onFilter(event.target.value)}
                            >
                                <option value={filterAll}>
                                    {isUsers
                                        ? localizeWithFallback('new_user_chooser.usertype.all', 'All types')
                                        : localizeWithFallback('new_furni_chooser.owner_selector.default', 'All owners')}
                                </option>
                                {filterOptions.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </Select>
                        </div>
                        {pickall && (
                            <div className="octane-handheld-chooser__all">
                                <HandheldCheckRow
                                    checked={allChecked}
                                    label={localizeWithFallback('widget.chooser.checkall', 'Select all')}
                                    testId="chooser-check-all"
                                    onChange={onToggleAll}
                                />
                            </div>
                        )}
                        {/* biome-ignore lint/a11y/useSemanticElements: the scroller puts its own boxes between the list and its rows, which a ul cannot hold */}
                        <div className="octane-handheld-chooser__list" role="list">
                            {rows.length === 0 ? (
                                <div className="octane-handheld-chooser__empty">{foundText}</div>
                            ) : (
                                <InfiniteScroll
                                    rows={rows}
                                    rowRender={(row: HandheldChooserRow) => (
                                        // biome-ignore lint/a11y/useSemanticElements: an item of the list above, which is not a ul
                                        <div className={`octane-handheld-chooser__row${row.selected ? ' is-selected' : ''}`} role="listitem">
                                            {pickall && (
                                                <Checkbox
                                                    aria-label={row.name}
                                                    checked={row.checked}
                                                    className="octane-handheld-chooser__check"
                                                    onCheckedChange={() => onToggleChecked(row.item)}
                                                />
                                            )}
                                            <ToggleButton className="octane-handheld-chooser__pick" pressed={row.selected} onClick={() => choose(row)}>
                                                <span className="octane-handheld-chooser__name">{row.name}</span>
                                                <span className="octane-handheld-chooser__meta">
                                                    <span className="octane-handheld-chooser__detail">{row.detail}</span>
                                                    {row.id !== null && <span className="octane-handheld-chooser__id">{`${idLabel} ${row.id}`}</span>}
                                                </span>
                                            </ToggleButton>
                                        </div>
                                    )}
                                />
                            )}
                        </div>
                        <HandheldActionBar className="octane-handheld-chooser__foot">
                            {rows.length > 0 && (
                                <span aria-live="polite" className="octane-handheld-chooser__count">
                                    {foundText}
                                </span>
                            )}
                            {pickall && (
                                <HandheldPageButton disabled={!canPickAll} testId="chooser-pick-all" tone="primary" onClick={onPickAll}>
                                    {localizeWithFallback('widget.chooser.btn.pickall', 'Pick up selected')}
                                </HandheldPageButton>
                            )}
                        </HandheldActionBar>
                    </div>
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};
