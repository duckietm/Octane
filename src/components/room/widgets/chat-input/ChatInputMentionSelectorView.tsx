import { type FC, useEffect, useRef } from 'react';
import { localizeWithFallback } from '../../../../api';
import { LayoutAvatarImageView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import type { MentionSuggestion } from '../../../../hooks/rooms/widgets/useChatMentions.helpers';

interface ChatInputMentionSelectorViewProps {
    suggestions: MentionSuggestion[];
    selectedIndex: number;
    onSelect: (suggestion: MentionSuggestion) => void;
    onHover: (index: number) => void;
}

/**
 * @-mention autocomplete popover. Wears the Habbo OctaneCard chrome: cream
 * cardstock, habbo-blue header, UbuntuCondensed names, kind chips and the
 * custom Habbo scrollbar.
 */
export const ChatInputMentionSelectorView: FC<ChatInputMentionSelectorViewProps> = (props) => {
    const { suggestions = [], selectedIndex = 0, onSelect = null, onHover = null } = props;
    const listRef = useRef<HTMLDivElement>(null);
    // On a phone the same list is a glass panel above the composer and the keyboard, with 44 px rows (HandheldInventoryDialogs.css).
    const isHandheld = useIsHandheld();

    useEffect(() => {
        if (!listRef.current) return;

        const selected = listRef.current.children[selectedIndex] as HTMLElement;

        if (selected) selected.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    if (suggestions.length === 0) return null;

    return (
        <NativeTextTree>
            <div className={isHandheld ? 'chat-input-mention-popover is-handheld' : 'chat-input-mention-popover'}>
                <div className="chat-input-mention-popover-header">
                    <span className="chat-input-mention-popover-header-dot" aria-hidden />
                    <span>{localizeWithFallback('mentions.selector.title', '@ Mention')}</span>
                </div>
                <div
                    ref={listRef}
                    className="chat-input-mention-popover-list has-classic-scrollbar"
                    role="listbox"
                    aria-label={localizeWithFallback('mentions.selector.title', '@ Mention')}
                >
                    {suggestions.map((suggestion, index) => {
                        const isSelected = index === selectedIndex;
                        const rowClass = ['chat-input-mention-row', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ');

                        return (
                            // mousedown, not click: the chat input must keep its focus while the pick is made.
                            // biome-ignore lint/a11y/useFocusableInteractive: an option of a list the chat input drives: focus stays there and the list follows it, so the option takes none
                            <div
                                key={suggestion.key}
                                className={rowClass}
                                role="option"
                                aria-selected={isSelected}
                                onMouseDown={(event) => {
                                    event.preventDefault();
                                    onSelect(suggestion);
                                }}
                                onMouseEnter={() => onHover(index)}
                            >
                                {suggestion.kind === 'user' && suggestion.figure ? (
                                    <div className="chat-input-mention-row-tile">
                                        <LayoutAvatarImageView figure={suggestion.figure} direction={2} headOnly />
                                    </div>
                                ) : (
                                    <div className="chat-input-mention-row-tile is-alias">@</div>
                                )}
                                <div className="chat-input-mention-row-body">
                                    <span className="chat-input-mention-row-name">@{suggestion.name}</span>
                                    {suggestion.description && <span className="chat-input-mention-row-desc">{suggestion.description}</span>}
                                </div>
                                <span className={`chat-input-mention-row-kind ${suggestion.kind === 'alias' ? 'is-alias' : ''}`}>
                                    {suggestion.kind === 'alias'
                                        ? localizeWithFallback('mentions.selector.kind.alias', 'Broadcast')
                                        : localizeWithFallback('mentions.selector.kind.user', 'User')}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </NativeTextTree>
    );
};
