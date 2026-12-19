import type { FC } from 'react';
import { WiredActionCinematicTargetView } from './WiredActionCinematicTargetView';

/** Official wf_act_cine_follow_object (73, AIR CameraFollowsObject): the camera follows the target; no inputs. */
export const WiredActionCinematicFollowView: FC<{}> = () => (
    <WiredActionCinematicTargetView testId="wired-cinematic-follow-target" titleFallback="Camera target" titleKey="wiredfurni.params.cinematic.subject" />
);
