import { NavigatorDeleteSavedSearchComposer, type NavigatorSavedSearch } from '@octane/renderer';
import type { FC, MouseEvent } from 'react';
import { LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useNavigatorUiStore } from '../../../../hooks';

export interface NavigatorSearchSavesResultItemViewProps {
    search: NavigatorSavedSearch;
}

export const savedSearchLabel = (search: NavigatorSavedSearch) => {
    let code = search.code || '';

    if (code.startsWith('${')) code = code.slice(2, code.length - 1);
    if (code.startsWith('category__')) code = code.slice('category__'.length);

    const title = localizeWithFallback(`navigator.searchcode.title.${code}`, search.code || code);

    return search.filter ? `${title} - ${search.filter}` : title;
};

export const openSavedSearch = (search: NavigatorSavedSearch) => {
    useNavigatorUiStore.getState().setSearch(search.code, search.filter || '');
    useNavigatorUiStore.getState().show();
};

export const deleteSavedSearch = (search: NavigatorSavedSearch) => SendMessageComposer(new NavigatorDeleteSavedSearchComposer(search.id));

export const NavigatorSearchSavesResultItemView: FC<NavigatorSearchSavesResultItemViewProps> = (props) => {
    const { search = null } = props;
    const title = savedSearchLabel(search);

    const openSearch = () => {
        openSavedSearch(search);
    };

    const deleteSearch = (event: MouseEvent) => {
        event.stopPropagation();
        deleteSavedSearch(search);
    };

    return (
        <NativeTextTree>
            <div className="saved-search-row">
                <Hint content={LocalizeText('navigator.tooltip.open.saved.search')}>
                    <BaseButton
                        aria-label={LocalizeText('navigator.tooltip.open.saved.search')}
                        type="button"
                        className="saved-search-row__open"
                        onClick={openSearch}
                    >
                        <span className="saved-search-row__label">{title}</span>
                    </BaseButton>
                </Hint>
                <Hint content={LocalizeText('navigator.tooltip.remove.saved.search')}>
                    <BaseButton
                        type="button"
                        className="saved-search-row__delete"
                        aria-label={`${LocalizeText('navigator.tooltip.remove.saved.search')} ${title}`}
                        onClick={deleteSearch}
                    />
                </Hint>
            </div>
        </NativeTextTree>
    );
};
