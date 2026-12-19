import { createContext, type FC, useContext } from 'react';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../api/handheld/handheldWindowFit';
import { OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { GroupText, GroupWindowTitle } from './GroupNativeLayout';
import { HandheldGroupAlertCard } from './handheld/HandheldGroupDialogs';

export interface GroupAlert {
    title: string;
    message: string;
}

/** Lets the step views raise the window manager's plain alert owned by the group window. */
export const GroupAlertContext = createContext<(alert: GroupAlert) => void>(() => undefined);

export const useGroupAlert = () => useContext(GroupAlertContext);

// habbo_window_alert_xml: 278x141 frame, text (27,14 210x57) and a thick Ok in the 215px button list at (26,81),
// both below the frame's 25px top margin and inside its 6px side margins.
export const GroupNativeAlertView: FC<{ alert: GroupAlert; onClose: () => void }> = ({ alert, onClose }) => {
    const isHandheld = useIsHandheld();

    if (isHandheld) return <HandheldGroupAlertCard message={alert.message} title={alert.title} onClose={onClose} />;

    return (
        <OctaneCardView
            handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
            handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
            aria-label={alert.title}
            className="octane-group-alert"
            frameStyle={3}
            isResizable={false}
            role="alertdialog"
            uniqueKey="group-alert"
        >
            <OctaneCardHeaderView headerText="" onCloseClick={onClose} />
            <GroupWindowTitle title={alert.title} width={278} />
            <GroupText height={57} text={alert.message} wrap width={210} x={33} y={39} />
            <BaseButton autoFocus className="octane-group-native__button octane-group-alert__ok" type="button" onClick={onClose}>
                <GroupText blend="multiply" className="is-static" text="Ok" textStyle="u_bold" x={0} y={0} />
            </BaseButton>
        </OctaneCardView>
    );
};
