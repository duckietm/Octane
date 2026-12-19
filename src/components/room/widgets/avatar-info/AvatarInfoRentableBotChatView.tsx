import { BotSkillSaveComposer } from '@octane/renderer';
import { type FC, useState } from 'react';
import { BotSkillsEnum, GetConfigurationValue, LocalizeText, OpenUrl, type RoomWidgetUpdateRentableBotChatEvent, SendMessageComposer } from '../../../../api';
import { botChatLength, clampBotChatDelay, getBotChatMaxLength } from '../../../../api/room/botChat';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { AvatarInfoBotSkillButtonsView, AvatarInfoBotSkillWindowView } from './AvatarInfoBotSkillWindowView';

interface AvatarInfoRentableBotChatViewProps {
    chatEvent: RoomWidgetUpdateRentableBotChatEvent;
    onClose(): void;
    /** Phone layout: back to the bot's drawer. */
    onBack?: () => void;
}

const CHAT_TEXT_MAX_CHARS = 1000;

export const AvatarInfoRentableBotChatView: FC<AvatarInfoRentableBotChatViewProps> = (props) => {
    const { chatEvent = null, onClose = null, onBack } = props;

    const [newText, setNewText] = useState<string>(chatEvent.chat === '${bot.skill.chatter.configuration.text.placeholder}' ? '' : chatEvent.chat);
    const [automaticChat, setAutomaticChat] = useState<boolean>(chatEvent.automaticChat);
    const [mixSentences, setMixSentences] = useState<boolean>(chatEvent.mixSentences);
    const [chatDelay, setChatDelay] = useState<string>(String(chatEvent.chatDelay));
    const helpUrl = GetConfigurationValue<string>('link.format.bots.help', '');

    const formatChatString = (value: string) => value.replace(/;#;/g, ' ').replace(/\r\n|\r|\n/g, '\r');

    // The emulator keeps one budget of characters over all lines and drops what is past it, so the bot only ever said
    // the first lines; and it raised a delay under 7 seconds to 7.
    const chatLength = botChatLength(formatChatString(newText));
    const chatMaxLength = getBotChatMaxLength();
    const chatTooLong = chatLength > chatMaxLength;

    const save = () => {
        if (chatTooLong) return;

        const delay = clampBotChatDelay(parseInt(chatDelay, 10));
        const chatConfiguration = formatChatString(newText) + ';#;' + automaticChat + ';#;' + delay + ';#;' + mixSentences;

        SendMessageComposer(new BotSkillSaveComposer(chatEvent.botId, BotSkillsEnum.SETUP_CHAT, chatConfiguration));

        onClose();
    };

    return (
        <NativeTextTree>
            <AvatarInfoBotSkillWindowView
                category={chatEvent.category}
                layout="chatter"
                objectId={chatEvent.objectId}
                onBack={onBack}
                onClose={onClose}
                title={LocalizeText('bot.skill.chatter.configuration.title')}
            >
                <div className="air-bot-skill-label">{LocalizeText('bot.skill.chatter.configuration.chat.text')}</div>
                <textarea
                    className="air-bot-skill-input air-bot-skill-chat-text"
                    maxLength={CHAT_TEXT_MAX_CHARS}
                    placeholder={LocalizeText('bot.skill.chatter.configuration.text.placeholder')}
                    value={newText}
                    onChange={(event) => setNewText(event.target.value)}
                />
                <div className="air-bot-skill-label" data-too-long={chatTooLong}>
                    {chatLength} / {chatMaxLength}
                </div>
                <label className="air-bot-skill-row">
                    <span className="air-bot-skill-label">{LocalizeText('bot.skill.chatter.configuration.automatic.chat')}</span>
                    <Checkbox checked={automaticChat} className="air-bot-skill-checkbox" onCheckedChange={(nextChecked) => setAutomaticChat(nextChecked)} />
                </label>
                <label className="air-bot-skill-row">
                    <span className="air-bot-skill-label">{LocalizeText('bot.skill.chatter.configuration.markov')}</span>
                    <Checkbox checked={mixSentences} className="air-bot-skill-checkbox" onCheckedChange={(nextChecked) => setMixSentences(nextChecked)} />
                </label>
                <label className="air-bot-skill-row">
                    <span className="air-bot-skill-label">{LocalizeText('bot.skill.chatter.configuration.chat.delay')}</span>
                    <input
                        className="air-bot-skill-input air-bot-skill-chat-delay"
                        inputMode="numeric"
                        type="text"
                        value={chatDelay}
                        onChange={(event) => setChatDelay(event.target.value.replace(/[^0-9]/g, ''))}
                    />
                </label>
                <BaseButton className="air-bot-skill-help-link" disabled={!helpUrl} type="button" onClick={() => OpenUrl(helpUrl)}>
                    {LocalizeText('bot.skill.chatter.configuration.help.link')}
                </BaseButton>
                <AvatarInfoBotSkillButtonsView
                    cancelLabel={LocalizeText('cancel')}
                    saveDisabled={chatTooLong}
                    saveLabel={LocalizeText('save')}
                    onCancel={onClose}
                    onSave={save}
                />
            </AvatarInfoBotSkillWindowView>
        </NativeTextTree>
    );
};
