import type { FC } from 'react';
import { GetConfigurationValue } from '../../api';
import { livecamClock } from '../../api/livecam/LivecamTour';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

/** Top right: the time on a pixel display, and which hotel and room this is live from. */
export const LivecamClockView: FC<{ now: number; roomName: string }> = ({ now, roomName }) => {
    const { hours, minutes } = livecamClock(now);

    return (
        <NativeTextTree>
            <div className="octane-livecam__sign">
                <div className="octane-livecam__time" data-browser-text>
                    {hours}
                    <span className={Math.floor(now / 1000) % 2 ? 'is-off' : ''}>:</span>
                    {minutes}
                </div>
                <div className="octane-livecam__place" data-browser-text>
                    {localizeWithFallback(
                        'octane.livecam.place',
                        'Live %hotel% room %room%',
                        ['hotel', 'room'],
                        [GetConfigurationValue<string>('hotel.name', 'Habbo IT'), roomName]
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
