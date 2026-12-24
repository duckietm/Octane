import {
    GroupDetailsChangedMessageEvent,
    GroupInformationComposer,
    GroupInformationEvent,
    type GroupInformationParser,
    HabboGroupDeactivatedMessageEvent
} from '@octane/renderer';
import { type FC, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { useMessageEvent } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { GroupInformationNativeView } from './GroupInformationNativeView';
import { HandheldGroupSheet } from './handheld/HandheldGroupParts';

export const GroupInformationStandaloneView: FC = () => {
    const [groupInformation, setGroupInformation] = useState<GroupInformationParser>(null);
    const isHandheld = useIsHandheld();

    useMessageEvent<GroupInformationEvent>(GroupInformationEvent, (event) => {
        const parser = event.getParser();

        if ((groupInformation && groupInformation.id === parser.id) || parser.flag) setGroupInformation(parser);
    });

    useMessageEvent<GroupDetailsChangedMessageEvent>(GroupDetailsChangedMessageEvent, (event) => {
        const { groupId } = event.getParser();

        if (groupId > 0 && groupId === groupInformation?.id) SendMessageComposer(new GroupInformationComposer(groupId, false));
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
            className="octane-groups-window octane-group-info"
            isResizable={false}
            role="dialog"
            theme="primary-slim"
            uniqueKey="group-information"
        >
            <OctaneCardHeaderView headerText={LocalizeText('group.window.title')} onCloseClick={() => setGroupInformation(null)} />
            <OctaneCardContentView className="octane-groups-content octane-group-info__content">
                <GroupInformationNativeView groupInformation={groupInformation} />
            </OctaneCardContentView>
        </OctaneCardView>
    );
};
