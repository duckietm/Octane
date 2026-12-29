import type { CSSProperties, FC } from 'react';
import { isAnonymousChatStyle } from '../../api/room/widgets/ChatStyleTraits';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useUserDataSnapshot } from '../../hooks/session/useSessionSnapshots';
import { CHAT_TEXT_SIZE_PIXELS, getStoredChatTextSize } from '../room/widgets/chat-input/chatTextSize';

/** `CollectiblesController.createChatItemPreview`: a chat bubble of the style, without a face and with only the name in it. */
export const CollectibleChatStylePreviewView: FC<{ styleId: number; name?: string }> = ({ styleId, name = '' }) => {
    const { userName = '' } = useUserDataSnapshot();

    return (
        <NativeTextTree>
            <div
                className="bubble-container chat-text-size octane-collectibles-chat-bubble"
                style={{ '--chat-text-size': `${CHAT_TEXT_SIZE_PIXELS[getStoredChatTextSize()]}px` } as CSSProperties}
            >
                <div className={`chat-bubble bubble-${styleId} type-0 relative z-1 min-h-6.5`}>
                    <div className="chat-content py-1.25 px-1.5 ml-6.75 leading-none min-h-6.25">
                        {!isAnonymousChatStyle(styleId) && <b className="username font-bold">{`${name || userName}: `}</b>}
                    </div>
                </div>
            </div>
        </NativeTextTree>
    );
};
