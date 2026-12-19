import type { FC } from 'react';
import { WiredFurniType } from '../../../../api';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

/** Official wf_trg_cine_skip_camera (34, AIR `?_-8F?`, USER_SKIPS_CAMERA_CONTROL): a user skips the cinematic camera. No params. */
export const WiredTriggerCinematicSkipView: FC<{}> = () => (
    <WiredTriggerBaseView hasSpecialInput={false} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={null} />
);
