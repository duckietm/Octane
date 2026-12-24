import { type FC, useEffect, useRef } from 'react';
import type { CommandDefinition } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';

interface ChatInputCommandSelectorViewProps {
    commands: CommandDefinition[];
    selectedIndex: number;
    onSelect: (command: CommandDefinition) => void;
    onHover: (index: number) => void;
}

export const ChatInputCommandSelectorView: FC<ChatInputCommandSelectorViewProps> = (props) => {
    const { commands = [], selectedIndex = 0, onSelect = null, onHover = null } = props;
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!listRef.current) return;

        const selected = listRef.current.children[selectedIndex] as HTMLElement;

        if (selected) selected.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    return (
        <NativeTextTree>
            <div className="chat-input-command-popover octane-card-shell octane-card-frame-3">
                <div className="octane-card-header-shell">
                    <span className="octane-card-title">: Command</span>
                </div>
                <div ref={listRef} className="chat-input-command-popover-list has-classic-scrollbar" role="listbox">
                    {commands.map((cmd, index) => {
                        const isSelected = index === selectedIndex;
                        const rowClass = ['chat-input-command-row', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ');

                        return (
                            // biome-ignore lint/a11y/useKeyWithClickEvents: the chat input drives the list with the arrow keys and Enter; the option only adds the pointer
                            // biome-ignore lint/a11y/useFocusableInteractive: an option of a list the chat input drives: focus stays there and the list follows it, so the option takes none
                            <div
                                key={cmd.key}
                                aria-selected={isSelected}
                                className={rowClass}
                                role="option"
                                onClick={() => onSelect(cmd)}
                                onMouseEnter={() => onHover(index)}
                            >
                                <div className="chat-input-command-row-body">
                                    <span className="chat-input-command-row-name">:{cmd.key}</span>
                                    {cmd.description && <span className="chat-input-command-row-desc">{cmd.description}</span>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </NativeTextTree>
    );
};
