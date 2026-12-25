import { HabboSearchComposer, type HabboSearchResultData } from '@octane/renderer';
import { type FC, type FormEvent, useEffect, useRef, useState } from 'react';
import { GetConfigurationValue, GetUserProfile, LocalizeText, OpenMessengerChat, SendMessageComposer } from '../../../../api';
import { LayoutAvatarImageView, UserProfileIconView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useFriends, useNotificationActions } from '../../../../hooks';
import { resolveAvatarFigure } from './resolveAvatarFigure';
import { resolveAvatarGender } from './resolveAvatarGender';

interface FriendsSearchViewProps {
    className?: string;
    friendResults: HabboSearchResultData[];
    otherResults: HabboSearchResultData[];
    /** Told when this view sends a search, so only its answer fills the results. */
    onSearchSent?: () => void;
}

/** The server's SearchUserEvent.SEARCH_INTERVAL_MS: a new search sooner than this gets no answer. */
const FRIEND_SEARCH_INTERVAL_MS = 3000;

/** AIR SearchView: the results of the last search (kept by the friend list) and the search footer. */
export const FriendsSearchView: FC<FriendsSearchViewProps> = ({ className = '', friendResults = null, otherResults = null, onSearchSent = null }) => {
    const [searchValue, setSearchValue] = useState('');
    const [askedIds, setAskedIds] = useState<number[]>([]);
    const lastSearchRef = useRef(0);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        },
        []
    );
    const {
        canRequestFriend = null,
        requestFriend = null,
        isFriendListFull = null,
        showFriendListFullAlert = null
    } = useFriends('canRequestFriend', 'requestFriend', 'isFriendListFull', 'showFriendListFullAlert');
    const { simpleAlert = null } = useNotificationActions();
    const messagesPersisted = GetConfigurationValue<boolean>('friend_list.persistent_message_status.enabled', true) !== false;

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const value = searchValue.trim();

        if (!value.length) return;

        onSearchSent?.();

        // The server answers a new search once every 3 s and drops one sent sooner: it waits until then instead.
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

        const wait = Math.max(0, lastSearchRef.current + FRIEND_SEARCH_INTERVAL_MS - Date.now());
        const send = () => {
            searchTimerRef.current = null;
            lastSearchRef.current = Date.now();
            SendMessageComposer(new HabboSearchComposer(value));
        };

        if (wait > 0) searchTimerRef.current = setTimeout(send, wait);
        else send();
    };

    // AIR onAskForFriend: refused when the list is full, otherwise the "request sent" alert and the add icon goes.
    const askForFriend = (result: HabboSearchResultData) => {
        if (isFriendListFull?.() || requestFriend?.(result.avatarId, result.avatarName) === false) {
            showFriendListFullAlert?.();
            return;
        }

        setAskedIds((prev) => [...prev, result.avatarId]);
        simpleAlert?.(
            LocalizeText('friendlist.friendrequestsent.text', ['user_name'], [result.avatarName]),
            null,
            null,
            null,
            LocalizeText('friendlist.friendrequestsent.title')
        );
    };

    const figure = (result: HabboSearchResultData) => {
        const typed = result as HabboSearchResultData & {
            figureString?: string;
            avatarFigure?: string;
            figure?: string;
            avatarFigureString?: string;
            gender?: string | number;
            avatarGender?: string | number;
        };
        const gender = resolveAvatarGender(typed.avatarGender ?? typed.gender);

        return { gender, value: resolveAvatarFigure(typed.figureString || typed.avatarFigure || typed.figure || typed.avatarFigureString, gender) };
    };

    const renderResult = (result: HabboSearchResultData, other: boolean, row: number) => {
        const avatar = figure(result);
        const canChat = !other && (result.isAvatarOnline || messagesPersisted);
        const canAsk = other && askedIds.indexOf(result.avatarId) === -1 && canRequestFriend?.(result.avatarId);

        return (
            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the row holds its own buttons, so it cannot be one; a click on it opens the profile, as the profile icon in it does
            <div key={result.avatarId} className={`hfl-search-result${row % 2 === 1 ? ' hfl-row-odd' : ''}`} onClick={() => GetUserProfile(result.avatarId)}>
                <div className="hfl-search-avatar">
                    <LayoutAvatarImageView figure={avatar.value} gender={avatar.gender} headOnly direction={2} />
                </div>
                {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: only keeps the click on the profile icon from reaching the row */}
                <span className="hfl-search-profile" onClick={(event) => event.stopPropagation()}>
                    <UserProfileIconView userId={result.avatarId} />
                </span>
                <span className="hfl-search-name">{result.avatarName}</span>
                {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: only keeps the clicks on the action buttons from reaching the row */}
                <div className="hfl-search-actions" onClick={(event) => event.stopPropagation()}>
                    {canChat && (
                        <Hint content={LocalizeText('friendlist.tip.im')}>
                            <BaseButton
                                aria-label={LocalizeText('friendlist.tip.im')}
                                type="button"
                                className="hfl-action chat"
                                onClick={() => OpenMessengerChat(result.avatarId)}
                            />
                        </Hint>
                    )}
                    {canAsk && (
                        <Hint content={LocalizeText('friendlist.tip.addfriend')}>
                            <BaseButton
                                aria-label={LocalizeText('friendlist.tip.addfriend')}
                                type="button"
                                className="hfl-action add"
                                onClick={() => askForFriend(result)}
                            />
                        </Hint>
                    )}
                </div>
            </div>
        );
    };

    // AIR getFriendsCaption / getOthersCaption.
    const caption = (results: HabboSearchResultData[], key: string, emptyKey: string) =>
        results.length ? LocalizeText(key, ['cnt'], [results.length.toString()]) : LocalizeText(emptyKey);

    // AIR SearchView.refreshShading: one stripe over the friends caption, the friends, the others caption, the others.
    const othersCaptionRow = 1 + (friendResults?.length ?? 0);
    const rowClass = (row: number) => (row % 2 === 1 ? 'hfl-row-odd' : undefined);

    return (
        <NativeTextTree>
            <div className={`hfl-search-results ${className}`}>
                <div className="hfl-search-results-scroll">
                    {friendResults && (
                        <section className="hfl-search-section">
                            <h4 className={rowClass(0)}>{caption(friendResults, 'friendlist.search.friendscaption', 'friendlist.search.nofriendsfound')}</h4>
                            {friendResults.map((result, index) => renderResult(result, false, 1 + index))}
                        </section>
                    )}
                    {otherResults && (
                        <section className="hfl-search-section">
                            <h4 className={rowClass(othersCaptionRow)}>
                                {caption(otherResults, 'friendlist.search.otherscaption', 'friendlist.search.noothersfound')}
                            </h4>
                            {otherResults.map((result, index) => renderResult(result, true, othersCaptionRow + 1 + index))}
                        </section>
                    )}
                </div>
                <form className="hfl-search-form" onSubmit={submitSearch}>
                    <input maxLength={50} value={searchValue} onChange={(event) => setSearchValue(event.target.value)} />
                    <BaseButton type="submit">
                        <span />
                        {LocalizeText('generic.search')}
                    </BaseButton>
                </form>
            </div>
        </NativeTextTree>
    );
};
