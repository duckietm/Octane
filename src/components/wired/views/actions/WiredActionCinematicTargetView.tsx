import { type FC, type ReactNode, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { readWiredCinematicTargetIsUser, writeWiredCinematicTargetIsUser } from '../../../../api/wired/WiredCinematicBoxes';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicMergedSource, CinematicViewersSelector } from './WiredCinematicParts';

/** The merged target of the camera boxes: [furni slot 0, user slot 1]; user slot 0 is the viewers. */
export interface ICinematicTargetSources {
    targetIsUser: boolean;
    targetFurni: number;
    targetUser: number;
    viewers: number;
}

export const readCinematicTargetSources = (
    trigger: { intData?: number[]; furniSourceTypes?: number[]; userSourceTypes?: number[]; selectedItems?: number[] } | null,
    targetIsUserIndex = 0
): ICinematicTargetSources => ({
    targetIsUser: !!trigger?.intData?.[targetIsUserIndex],
    targetFurni: slotFurniSource(trigger),
    targetUser: slotUserSource(trigger, 1),
    viewers: slotUserSource(trigger)
});

/** The sources a camera box saves: furni [target], users [viewers, target]. */
export const writeCinematicTargetSources = (sources: ICinematicTargetSources) => ({
    furni: [sources.targetFurni],
    users: [sources.viewers, sources.targetUser]
});

export const cinematicTargetRequiresFurni = (sources: ICinematicTargetSources): number =>
    !sources.targetIsUser && sources.targetFurni === 100 ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID : WiredFurniType.STUFF_SELECTION_OPTION_NONE;

/** The target row and the viewers row, shared by move camera, follow object and close speech. */
export const CinematicTargetSourcesFooter: FC<{
    sources: ICinematicTargetSources;
    titleKey: string;
    titleFallback: string;
    testId: string;
    onChange: (patch: Partial<ICinematicTargetSources>) => void;
}> = ({ sources, titleKey, titleFallback, testId, onChange }) => (
    <div className="flex flex-col gap-2">
        <CinematicMergedSource
            furniSlot={0}
            furniSource={sources.targetFurni}
            isUser={sources.targetIsUser}
            testId={testId}
            titleFallback={titleFallback}
            titleKey={titleKey}
            userSlot={1}
            userSource={sources.targetUser}
            onFurniSourceChange={(targetFurni) => onChange({ targetFurni })}
            onIsUserChange={(targetIsUser) => onChange({ targetIsUser })}
            onUserSourceChange={(targetUser) => onChange({ targetUser })}
        />
        <hr className="m-0 bg-dark" />
        <CinematicViewersSelector source={sources.viewers} onChange={(viewers) => onChange({ viewers })} />
    </div>
);

/**
 * A camera box whose only param is "the target is users": official wf_act_cine_follow_object (73,
 * CameraFollowsObject, target "Camera target") and wf_act_cine_close_speech (86, `?_-61V?`, the speakers whose bubbles
 * close). intParams `[targetIsUser]`; merged [furni 0, user 1]; user slot 0 the viewers.
 */
export const WiredActionCinematicTargetView: FC<{ titleKey: string; titleFallback: string; testId: string; children?: ReactNode }> = ({
    titleKey,
    titleFallback,
    testId,
    children = null
}) => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [sources, setSources] = useState<ICinematicTargetSources>(() => readCinematicTargetSources(null));

    useEffect(() => {
        if (!trigger) return;

        setSources({ ...readCinematicTargetSources(trigger), targetIsUser: readWiredCinematicTargetIsUser(trigger.intData) });
    }, [trigger]);

    const save = () => {
        setIntParams(writeWiredCinematicTargetIsUser(sources.targetIsUser));
        setStringParam('');
        setSourceTypes(writeCinematicTargetSources(sources));
    };

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={cinematicTargetRequiresFurni(sources)}
                save={save}
                footer={
                    <CinematicTargetSourcesFooter
                        sources={sources}
                        testId={testId}
                        titleFallback={titleFallback}
                        titleKey={titleKey}
                        onChange={(patch) => setSources((current) => ({ ...current, ...patch }))}
                    />
                }
            >
                {children}
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
