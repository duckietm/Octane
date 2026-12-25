import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { Popover, PopoverContent, PopoverTrigger } from '../../../../common/FloatingPopover';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useSessionInfo } from '../../../../hooks/session/useSessionInfo';
import { CHAT_TEXT_SIZE_EVENT, CHAT_TEXT_SIZES, type ChatTextSize, getChatTextSizeLabel, getStoredChatTextSize } from './chatTextSize';

interface ChatInputStyleSelectorViewProps {
    chatStyleId: number;
    chatStyleIds: number[];
    selectChatStyleId: (styleId: number) => void;
}

export const ChatInputStyleSelectorView: FC<ChatInputStyleSelectorViewProps> = (props) => {
    const { chatStyleId = 0, chatStyleIds = null, selectChatStyleId = null } = props;
    const [selectorVisible, setSelectorVisible] = useState(false);
    const [chatTextSize, setChatTextSize] = useState<ChatTextSize>(() => getStoredChatTextSize());
    const { updateChatTextSize } = useSessionInfo();

    /* The size stored on the account arrives after sign-in. */
    useEffect(() => {
        const onSizeChange = () => setChatTextSize(getStoredChatTextSize());

        window.addEventListener(CHAT_TEXT_SIZE_EVENT, onSizeChange);

        return () => window.removeEventListener(CHAT_TEXT_SIZE_EVENT, onSizeChange);
    }, []);

    const selectStyle = (styleId: number) => {
        selectChatStyleId(styleId);
        setSelectorVisible(false);
    };

    const selectTextSize = (size: ChatTextSize) => {
        setChatTextSize(size);
        updateChatTextSize(size);
    };

    return (
        <NativeTextTree>
            <Popover open={selectorVisible} onOpenChange={(open) => setSelectorVisible(open)}>
                <PopoverTrigger
                    nativeButton={false}
                    render={<div />}
                    className="swf-chat-style-trigger flex items-center cursor-pointer select-none"
                    aria-label={localizeWithFallback('widgets.chatinput.styles', 'Chat styles')}
                >
                    <svg aria-hidden="true" className="swf-chat-style-arrow shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                    </svg>
                    <div className="swf-chat-style-icon" />
                </PopoverTrigger>
                <PopoverContent align="start" className="swf-chat-style-menu" side="top" sideOffset={9}>
                    <div className="swf-chat-style-menu-grid">
                        {chatStyleIds &&
                            chatStyleIds.length > 0 &&
                            chatStyleIds.map((styleId) => (
                                <BaseButton
                                    key={styleId}
                                    type="button"
                                    className={`swf-chat-style-option ${chatStyleId === styleId ? 'is-active' : ''}`}
                                    onClick={() => selectStyle(styleId)}
                                >
                                    <span className="swf-chat-style-preview bubble-container">
                                        <span className={`chat-bubble bubble-${styleId}`} />
                                    </span>
                                </BaseButton>
                            ))}
                    </div>
                    <div className="swf-chat-font-row">
                        <span className="swf-chat-font-label">{localizeWithFallback('widgets.chatinput.text_size', 'Text size')}</span>
                        {CHAT_TEXT_SIZES.map((size) => (
                            <BaseButton
                                key={size}
                                type="button"
                                className={`swf-chat-font-option ${chatTextSize === size ? 'is-active' : ''}`}
                                onClick={() => selectTextSize(size)}
                            >
                                {getChatTextSizeLabel(size)}
                            </BaseButton>
                        ))}
                    </div>
                </PopoverContent>
            </Popover>
        </NativeTextTree>
    );
};
