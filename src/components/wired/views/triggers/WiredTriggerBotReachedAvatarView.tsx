import { type FC, useEffect, useState } from 'react';
import { LocalizeText, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { OctaneInput } from '../../../../layout';
import { type WiredSourceOption, WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

const BOT_SOURCE_OPTIONS: WiredSourceOption[] = [
    { value: 100, label: 'wiredfurni.params.sources.users.100' },
    { value: 200, label: 'wiredfurni.params.sources.users.200' }
];

const normalizeBotSource = (value: number) => (BOT_SOURCE_OPTIONS.some((option) => option.value === value) ? value : 100);

export const WiredTriggerBotReachedAvatarView: FC = () => {
    const [botName, setBotName] = useState('');
    const [botSource, setBotSource] = useState(100);
    const {
        trigger = null,
        setStringParam = null,
        setIntParams = null,
        setSourceTypes = null
    } = useWired('trigger', 'setStringParam', 'setIntParams', 'setSourceTypes');

    const save = () => {
        // Official: the bot name, no int params; the bot source in the official user slot.
        setStringParam(botName);
        setIntParams([]);
        setSourceTypes({ furni: [], users: [botSource] });
    };

    useEffect(() => {
        setBotName(trigger?.stringData ?? '');
        setBotSource(normalizeBotSource(trigger?.userSourceTypes?.[0] ?? 100));
    }, [trigger]);

    return (
        <NativeTextTree>
            <WiredTriggerBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={
                    <WiredSourcesSelector
                        showUsers={true}
                        userSource={botSource}
                        userSources={BOT_SOURCE_OPTIONS}
                        usersTitle="wiredfurni.params.sources.users.title.bots"
                        onChangeUsers={setBotSource}
                    />
                }
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{LocalizeText('wiredfurni.params.bot.name')}</Text>
                    <OctaneInput
                        maxLength={32}
                        title={LocalizeText('wiredfurni.tooltip.botname')}
                        type="text"
                        value={botName}
                        onChange={(event) => setBotName(event.target.value)}
                    />
                </div>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
