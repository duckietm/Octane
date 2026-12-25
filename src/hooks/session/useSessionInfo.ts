import { GetSessionDataManager, RoomUnitChatStyleComposer, type UserInfoDataParser, UserInfoEvent, UserSettingsEvent } from '@octane/renderer';
import { useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { SendMessageComposer } from '../../api';
import { CHAT_TEXT_SIZES, type ChatTextSize, getStoredChatTextSize, setStoredChatTextSize } from '../../components/room/widgets/chat-input/chatTextSize';
import { useMessageEvent } from '../events';
import { useUserDataSnapshot } from './useSessionSnapshots';

// Singleton source published through the Zustand-backed shared-hook bridge.
const useSessionInfoState = () => {
    const [userInfo, setUserInfo] = useState<UserInfoDataParser>(null);
    const [chatStyleId, setChatStyleId] = useState<number>(0);

    const updateChatStyleId = (styleId: number) => {
        setChatStyleId(styleId);

        SendMessageComposer(new RoomUnitChatStyleComposer(styleId));
    };

    /** Saves the chat text size on the account; this browser keeps it too, for a server that does not store it. */
    const updateChatTextSize = (size: ChatTextSize) => {
        setStoredChatTextSize(size);

        SendMessageComposer(new RoomUnitChatStyleComposer(chatStyleId, CHAT_TEXT_SIZES.indexOf(size)));
    };

    const respectUser = (userId: number) => GetSessionDataManager().giveRespect(userId);
    const respectPet = (petId: number) => GetSessionDataManager().givePetRespect(petId);
    const replenishRespect = () => GetSessionDataManager().replenishRespect();

    useMessageEvent<UserInfoEvent>(UserInfoEvent, (event) => {
        setUserInfo(event.getParser().userInfo);
    });

    useMessageEvent<UserSettingsEvent>(UserSettingsEvent, (event) => {
        const parser = event.getParser();
        const storedSize = CHAT_TEXT_SIZES[parser.chatFontSize ?? -1];

        setChatStyleId(parser.chatType);

        if (storedSize && storedSize !== getStoredChatTextSize()) setStoredChatTextSize(storedSize);
    });

    return { userInfo, chatStyleId, respectUser, respectPet, replenishRespect, updateChatStyleId, updateChatTextSize };
};

// Public surface. SessionDataManager already invalidates the
// snapshot on UserInfoEvent / FigureUpdateEvent / giveRespect /
// givePetRespect, so userFigure / respectsLeft / respectsPetLeft stay
// in sync without local useState mirrors.
export const useSessionInfo = () => {
    const shared = useSharedHook(useSessionInfoState);
    const userData = useUserDataSnapshot();

    return {
        ...shared,
        userFigure: userData.figure,
        userRespectRemaining: userData.respectsLeft,
        respectReplenishesLeft: userData.respectReplenishesLeft ?? 0,
        petRespectRemaining: userData.respectsPetLeft
    };
};

registerSharedHook(useSessionInfoState);
