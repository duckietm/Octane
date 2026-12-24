import { NavigatorSearchComposer, type NavigatorSearchResultSet } from '@octane/renderer';
import { type FC, type FormEvent, type KeyboardEvent, useEffect, useState } from 'react';
import { getSearchFilterLabel, type INavigatorSearchFilter, LocalizeText, SearchFilterOptions, SendMessageComposer, withoutTagHash } from '../../../../api';
import refreshIcon from '../../../../assets/images/navigator/air/refresh-search.png';
import searchCloseIcon from '../../../../assets/images/navigator/air/search-close.png';
import searchPenIcon from '../../../../assets/images/navigator/air/search-pen.png';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useNavigatorData, useNavigatorUiStore } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { NavigatorFilterChipsView } from './NavigatorFilterChipsView';

interface NavigatorSearchViewProps {
    searchResult: NavigatorSearchResultSet | null;
}

const buildQuery = (filterIndex: number, value: string) => {
    const searchFilter: INavigatorSearchFilter = SearchFilterOptions[filterIndex] ?? SearchFilterOptions[0];
    const text = searchFilter.query === 'tag' ? withoutTagHash(value) : value;

    return (searchFilter.query ? `${searchFilter.query}:` : '') + text;
};

/** The filter and the text of a search; a text with a colon that names no filter ("12:30") is all text. */
export const splitSearchQuery = (query: string): { filterIndex: number; text: string } => {
    const colon = query.indexOf(':');
    const filterIndex = colon > 0 ? SearchFilterOptions.findIndex((option) => option.query === query.slice(0, colon)) : -1;

    return filterIndex > 0 ? { filterIndex, text: query.slice(colon + 1) } : { filterIndex: 0, text: query };
};

export const NavigatorSearchView: FC<NavigatorSearchViewProps> = (props) => {
    const { searchResult } = props;
    const [searchFilterIndex, setSearchFilterIndex] = useState(0);
    const [inputText, setInputText] = useState('');
    const { topLevelContext } = useNavigatorData();
    const tabCode = useNavigatorUiStore((state) => state.currentTabCode);
    const currentFilter = useNavigatorUiStore((state) => state.currentFilter);
    const placeholder = LocalizeText('navigator.filter.input.placeholder');
    const hasQuery = inputText.length > 0;
    const isHandheld = useIsHandheld();

    // Keyed on the search, not the result object: the 15 s user-count refresh answers with a new object for the same
    // search, which put the old text back over what the player was typing.
    const resultCode = searchResult?.code ?? null;
    const resultData = searchResult?.data ?? null;

    useEffect(() => {
        if (resultCode === null || resultData === null) return;
        if (!resultData && useNavigatorUiStore.getState().keepsTypedText) return;

        const { filterIndex, text } = splitSearchQuery(resultData);

        setSearchFilterIndex(filterIndex);
        setInputText(text);
    }, [resultCode, resultData]);

    const submitSearch = (value = inputText) => {
        if (!topLevelContext) return;

        const query = buildQuery(searchFilterIndex, value);

        // The same filter does not change the store, so the search is sent again directly.
        if (query === currentFilter && tabCode) {
            SendMessageComposer(new NavigatorSearchComposer(tabCode, query));
            return;
        }

        useNavigatorUiStore.getState().setFilter(query);
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submitSearch();
    };

    // The filter's hidden input counts as a second text field, so with no submit button on screen the browser never submits on Enter.
    const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;

        event.preventDefault();
        submitSearch();
    };

    const refreshSearch = () => {
        if (!tabCode) return;

        const query = currentFilter || buildQuery(searchFilterIndex, inputText);

        // A typed search that was never submitted goes through the store, so its reply matches the filter on screen.
        if (query !== currentFilter) {
            useNavigatorUiStore.getState().setFilter(query);
            return;
        }

        SendMessageComposer(new NavigatorSearchComposer(tabCode, query));
    };

    const clearSearch = () => {
        setInputText('');
    };

    // Phone layout: one tall box, the filter chooser behind its magnifier, the pen (or clear) button at its end.
    if (isHandheld) {
        const activeFilter = SearchFilterOptions[searchFilterIndex];

        return (
            <NativeTextTree>
                <form onSubmit={onSubmit} className="octane-handheld-nav__search">
                    <NavigatorFilterChipsView handheld value={searchFilterIndex} onChange={setSearchFilterIndex} />
                    <input
                        aria-label={placeholder}
                        autoCapitalize="none"
                        autoComplete="off"
                        autoCorrect="off"
                        className="octane-handheld-nav__search-input"
                        enterKeyHint="search"
                        name="q"
                        placeholder={searchFilterIndex > 0 && activeFilter ? getSearchFilterLabel(activeFilter) : placeholder}
                        type="text"
                        value={inputText}
                        onChange={(event) => setInputText(event.target.value)}
                        onKeyDown={onInputKeyDown}
                    />
                    <BaseButton
                        type={hasQuery ? 'button' : 'submit'}
                        className="octane-handheld-nav__search-action"
                        aria-label={hasQuery ? LocalizeText('generic.clear') : placeholder}
                        onClick={hasQuery ? clearSearch : undefined}
                    >
                        <img src={hasQuery ? searchCloseIcon : searchPenIcon} alt="" />
                    </BaseButton>
                </form>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <form onSubmit={onSubmit} className="octane-navigator-air__search">
                <NavigatorFilterChipsView value={searchFilterIndex} onChange={setSearchFilterIndex} />
                <div className={`octane-navigator-air__search-field${hasQuery ? '' : ' is-placeholder'}`}>
                    <input
                        className="octane-navigator-air__search-input"
                        name="q"
                        placeholder={placeholder}
                        type="text"
                        value={inputText}
                        onChange={(event) => setInputText(event.target.value)}
                        onKeyDown={onInputKeyDown}
                    />
                    <BaseButton
                        type={hasQuery ? 'button' : 'submit'}
                        className="octane-navigator-air__search-clear"
                        aria-label={hasQuery ? LocalizeText('generic.clear') : placeholder}
                        onClick={hasQuery ? clearSearch : undefined}
                    >
                        <img src={hasQuery ? searchCloseIcon : searchPenIcon} alt="" />
                    </BaseButton>
                </div>
                {hasQuery && (
                    <BaseButton
                        type="button"
                        className="octane-navigator-air__search-refresh"
                        aria-label={LocalizeText('generic.refresh')}
                        onClick={refreshSearch}
                    >
                        <img src={refreshIcon} alt="" />
                    </BaseButton>
                )}
            </form>
        </NativeTextTree>
    );
};
