import { GroupInformationEvent, GroupInformationParser, HabboGroupDeactivatedMessageEvent } from '@octane/renderer';
import { FC, useState } from 'react';
import { LocalizeText } from '../../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../api/handheld/handheldWindowFit';
import { OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { useMessageEvent } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { GroupInformationNativeView } from './GroupInformationNativeView';
import { GroupWindowTitle } from './GroupNativeLayout';
import { HandheldGroupSheet } from './handheld/HandheldGroupParts';

export const GroupInformationStandaloneView: FC<{}> = (props) => {
    const [groupInformation, setGroupInformation] = useState<GroupInformationParser>(null);
    const isHandheld = useIsHandheld();

    useMessageEvent<GroupInformationEvent>(GroupInformationEvent, (event) => {
        const parser = event.getParser();

        if ((groupInformation && groupInformation.id === parser.id) || parser.flag) setGroupInformation(parser);
    });

    // A deleted group closes its window.
    useMessageEvent<HabboGroupDeactivatedMessageEvent>(HabboGroupDeactivatedMessageEvent, (event) => {
        if (groupInformation && event.getParser().groupId === groupInformation.id) setGroupInformation(null);
    });

    if (!groupInformation) return null;

    if (isHandheld)
        return (
            <HandheldGroupSheet
                className="octane-handheld-groups-info"
                title={LocalizeText('group.window.title')}
                uniqueKey="group-information"
                onClose={() => setGroupInformation(null)}
            >
                <GroupInformationNativeView groupInformation={groupInformation} />
            </HandheldGroupSheet>
        );

    return (
        <OctaneCardView
            handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
            handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
            aria-label={LocalizeText('group.window.title')}
            className="octane-group-info"
            frameStyle={3}
            isResizable={false}
            role="dialog"
            uniqueKey="group-information"
        >
            <OctaneCardHeaderView headerText="" onCloseClick={() => setGroupInformation(null)} />
            <GroupWindowTitle title={LocalizeText('group.window.title')} width={363} />
            <GroupInformationNativeView groupInformation={groupInformation} />
        </OctaneCardView>
    );
};
