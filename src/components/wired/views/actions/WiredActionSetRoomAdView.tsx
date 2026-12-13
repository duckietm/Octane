import { FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { OctaneInput } from '../../../../layout';
import { WiredActionBaseView } from './WiredActionBaseView';

const CAPTION_MAX_LENGTH = 60;
const DESCRIPTION_MAX_LENGTH = 200;

/** The caption and the description are saved as one string split on a TAB, so a pasted TAB must not reach either. */
export const withoutTabs = (value: string) => value.replace(/\t/g, ' ');

export const WiredActionSetRoomAdView: FC<{}> = (props) => {
    const { trigger = null, setStringParam = null, setIntParams = null } = useWired('trigger', 'setStringParam', 'setIntParams');
    const [caption, setCaption] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [category, setCategory] = useState<number>(0);

    useEffect(() => {
        if (!trigger) return;

        const parts = (trigger.stringData ?? '').split('\t');

        setCaption(parts.length > 0 ? parts[0] : '');
        setDescription(parts.length > 1 ? parts[1] : '');
        setCategory((trigger.intData?.length ?? 0) > 0 ? trigger.intData[0] : 0);
    }, [trigger]);

    const save = () => {
        setStringParam(`${withoutTabs(caption)}\t${withoutTabs(description)}`);
        setIntParams([category]);
    };

    return (
        <NativeTextTree>
            <WiredActionBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={save}>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.room_ad.caption', 'Room ad caption')}</Text>
                    <OctaneInput maxLength={CAPTION_MAX_LENGTH} type="text" value={caption} onChange={(event) => setCaption(withoutTabs(event.target.value))} />
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.room_ad.description', 'Room ad description')}</Text>
                    <textarea
                        className="form-control form-control-sm octane-wired__resizable-textarea"
                        maxLength={DESCRIPTION_MAX_LENGTH}
                        rows={3}
                        value={description}
                        onChange={(event) => setDescription(withoutTabs(event.target.value))}
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('octane.wired.category', 'Category')}</Text>
                    <NumberInput
                        className="form-control form-control-sm"
                        min={0}
                        max={50}
                        value={category}
                        onChange={(event) => setCategory(parseInt(event.target.value, 10) || 0)}
                    />
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
