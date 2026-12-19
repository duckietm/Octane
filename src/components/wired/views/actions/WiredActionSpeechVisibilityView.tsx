import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { readSpeechVisibilityColor, SPEECH_INDICATOR_COLORS } from '../../../../api/wired/WiredSpeechVisibility';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../common/ToggleButton';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredActionBaseView } from './WiredActionBaseView';

/**
 * Official wf_act_set_speech_visibility (82, AIR `?_-01i?`): only the selected users see the message that set off the
 * stack's "user says keyword" trigger, marked with a coloured indicator. intParams `[colour 0-8]`; no delay (AIR
 * allowDelaying false, sent as 0). The warning shows while the stack has no keyword trigger (wired context 12).
 */
export const WiredActionSpeechVisibilityView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null,
        setActionDelay = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes', 'setActionDelay');
    const [color, setColor] = useState(0);
    const [userSource, setUserSource] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setColor(readSpeechVisibilityColor(trigger.intData));
        setUserSource(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams([color]);
        setStringParam('');
        setSourceTypes({ furni: [], users: [userSource] });
        setActionDelay?.(0);
    };

    const showWarning = trigger?.hasKeywordTrigger !== true;

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                hideDelay={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={
                    <WiredSourcesSelector
                        showUsers={true}
                        userSource={userSource}
                        usersTitle="wiredfurni.params.speech_visibility.audience"
                        onChangeUsers={setUserSource}
                    />
                }
            >
                {showWarning && (
                    <Text small data-testid="wired-speech-visibility-warning" variant="danger">
                        {localizeWithFallback(
                            'wiredfurni.params.speech_visibility.warning',
                            "This effect does not work like this yet. Stack it with 'WIRED Trigger: Habbo says keyword'."
                        )}
                    </Text>
                )}
                <Text small>
                    {localizeWithFallback(
                        'wiredfurni.params.speech_visibility.usage_info',
                        "Decides who can see the triggering message. This effect does not work for whispers. If 'Hide message' is on in the trigger, the message keeps looking like a whisper"
                    )}
                </Text>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.speech_visibility.indicator_color', 'Indicator colour')}</Text>
                    <div className="flex flex-wrap gap-1">
                        {SPEECH_INDICATOR_COLORS.map((hex, index) => (
                            <ToggleButton
                                key={hex}
                                aria-label={hex}
                                className={`h-3.5 w-3.5 border ${color === index ? 'border-black' : 'border-[#9a9a9a]'}`}
                                data-testid={`wired-speech-visibility-color-${index}`}
                                pressed={color === index}
                                style={{ background: hex }}
                                type="button"
                                onClick={() => setColor(index)}
                            />
                        ))}
                    </div>
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
