import type { NavigatorSavedSearch, NavigatorSearchResultSet, NavigatorTopLevelContext } from '@octane/renderer';
import type { FC, RefObject } from 'react';
import { CreateLinkEvent, type INavigatorLiftedRoom, LocalizeText, localizeWithFallback, NAVIGATOR_LIFTED_VIEW_CODE } from '../../../api';
import { WidgetErrorBoundary } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { TabBar, TabBarTab } from '../../../common/TabBar';
import { useNavigatorRoomInfoPopupStore, useNavigatorUiStore } from '../../../hooks';
import { NavigatorRoomCreatorView } from './NavigatorRoomCreatorView';
import { NavigatorEmptyStateView } from './search/NavigatorEmptyStateView';
import { NavigatorLiftedRoomsView } from './search/NavigatorLiftedRoomsView';
import { NavigatorSearchResultView } from './search/NavigatorSearchResultView';
import { deleteSavedSearch, openSavedSearch, savedSearchLabel } from './search/NavigatorSearchSavesResultItemView';
import { NavigatorSearchView } from './search/NavigatorSearchView';

export interface HandheldNavigatorViewProps {
    title: string;
    tabs: NavigatorTopLevelContext[] | null;
    /** The code of the tab on screen, or null while the room creator is open. */
    activeTabCode: string | null;
    searchResult: NavigatorSearchResultSet | null;
    liftedRooms: INavigatorLiftedRoom[];
    savedSearches: NavigatorSavedSearch[];
    isFetching: boolean;
    isCreatorOpen: boolean;
    /** The second large button promotes the room instead of leading somewhere new. */
    showPromote: boolean;
    resultsRef: RefObject<HTMLDivElement | null>;
    onCreateRoom: () => void;
    onRandomRoom: () => void;
    onPromoteRoom: () => void;
}

/** One saved search: a chip that opens it, with its own cross to forget it. */
const HandheldSavedSearchView: FC<{ search: NavigatorSavedSearch }> = ({ search }) => {
    const title = savedSearchLabel(search);

    return (
        <NativeTextTree>
            <span className="octane-handheld-nav__saved-chip">
                <BaseButton className="octane-handheld-nav__saved-open" onClick={() => openSavedSearch(search)}>
                    {title}
                </BaseButton>
                <BaseButton
                    aria-label={`${LocalizeText('navigator.tooltip.remove.saved.search')} ${title}`}
                    className="octane-handheld-nav__saved-delete"
                    onClick={() => deleteSavedSearch(search)}
                >
                    <svg aria-hidden="true" viewBox="0 0 16 16">
                        <path d="M4 4 L12 12 M12 4 L4 12" />
                    </svg>
                </BaseButton>
            </span>
        </NativeTextTree>
    );
};

/**
 * The navigator on a phone: one full sheet with our deep-blue header (navigator icon, title, help, close), the tabs as a
 * row of pills, the search box, the rooms and the two large buttons (create room is the primary one). One markup serves both orientations; the stylesheet stacks it in
 * portrait and puts search and buttons in a column left of the rooms in landscape.
 */
export const HandheldNavigatorView: FC<HandheldNavigatorViewProps> = (props) => {
    const {
        title,
        tabs,
        activeTabCode,
        searchResult,
        liftedRooms,
        savedSearches,
        isFetching,
        isCreatorOpen,
        showPromote,
        resultsRef,
        onCreateRoom,
        onRandomRoom,
        onPromoteRoom
    } = props;
    const hasBlocks = !!searchResult?.results && searchResult.results.length > 0;

    return (
        <NativeTextTree>
            <div className="octane-handheld-nav">
                <header className="octane-handheld-nav__caption">
                    <span aria-hidden="true" className="octane-handheld-nav__mark octane-icon icon-rooms" />
                    <span className="octane-handheld-nav__title">{title}</span>
                    <BaseButton
                        aria-label={LocalizeText('generic.help')}
                        className="octane-handheld-nav__caption-button is-help"
                        onClick={() => CreateLinkEvent('habbopages/navigator')}
                    >
                        <svg aria-hidden="true" viewBox="0 0 16 16">
                            <path d="M5.4 6 C5.4 4.4 6.5 3.4 8 3.4 C9.5 3.4 10.6 4.4 10.6 5.8 C10.6 7.8 8 7.8 8 10" />
                            <circle cx="8" cy="12.6" r="0.6" />
                        </svg>
                    </BaseButton>
                    <BaseButton
                        aria-label={LocalizeText('generic.close')}
                        className="octane-handheld-nav__caption-button is-close"
                        onClick={() => useNavigatorUiStore.getState().hide()}
                    >
                        <svg aria-hidden="true" viewBox="0 0 16 16">
                            <path d="M4 4 L12 12 M12 4 L4 12" />
                        </svg>
                    </BaseButton>
                </header>
                <TabBar className="octane-handheld-nav__tabs" value={activeTabCode}>
                    {(tabs ?? []).map((context) => (
                        <TabBarTab
                            key={context.code}
                            value={context.code}
                            className={`octane-handheld-nav__tab${context.code === activeTabCode ? ' is-active' : ''}`}
                            onClick={() => {
                                useNavigatorRoomInfoPopupStore.getState().hide();
                                useNavigatorUiStore.getState().setTab(context.code);
                            }}
                        >
                            <span className="octane-handheld-nav__tab-label">{LocalizeText(`navigator.toplevelview.${context.code}`)}</span>
                        </TabBarTab>
                    ))}
                </TabBar>
                {!isCreatorOpen && (
                    <main className="octane-handheld-nav__body" aria-label={localizeWithFallback('navigator.title', 'Navigator')}>
                        <div className="octane-handheld-nav__find">
                            <NavigatorSearchView searchResult={searchResult} />
                            {savedSearches.length > 0 && (
                                <fieldset aria-label={LocalizeText('navigator.quick.links.title')} className="octane-handheld-nav__saved min-w-auto">
                                    {savedSearches.map((search) => (
                                        <HandheldSavedSearchView key={search.id} search={search} />
                                    ))}
                                </fieldset>
                            )}
                        </div>
                        <div ref={resultsRef} className="octane-handheld-nav__results">
                            {isFetching && <div className="octane-handheld-nav__busy" aria-hidden="true" />}
                            {searchResult?.code === NAVIGATOR_LIFTED_VIEW_CODE && !searchResult.data && <NavigatorLiftedRoomsView rooms={liftedRooms} />}
                            {hasBlocks &&
                                searchResult.results.map((result, index) => (
                                    <NavigatorSearchResultView
                                        key={result.code || index}
                                        searchResult={result}
                                        parentCode={searchResult.code}
                                        parentFilter={searchResult.data}
                                        forceOpen={searchResult.results.length === 1}
                                    />
                                ))}
                            {searchResult && !hasBlocks && <NavigatorEmptyStateView code={searchResult.code} />}
                        </div>
                        <div className="octane-handheld-nav__actions">
                            <BaseButton className="octane-handheld-nav__action is-create" onClick={onCreateRoom}>
                                {localizeWithFallback('navigator.create.room', LocalizeText('navigator.createroom.create'))}
                            </BaseButton>
                            {showPromote ? (
                                <BaseButton className="octane-handheld-nav__action is-promote" onClick={onPromoteRoom}>
                                    {LocalizeText('navigator.promote.room')}
                                </BaseButton>
                            ) : (
                                <BaseButton className="octane-handheld-nav__action is-random" onClick={onRandomRoom}>
                                    {LocalizeText('navigator.random.room')}
                                </BaseButton>
                            )}
                        </div>
                    </main>
                )}
                {isCreatorOpen && (
                    <WidgetErrorBoundary name="NavigatorRoomCreator">
                        <NavigatorRoomCreatorView />
                    </WidgetErrorBoundary>
                )}
            </div>
        </NativeTextTree>
    );
};
