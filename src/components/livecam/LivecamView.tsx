import { GetCommunication, GetRenderer } from '@octane/renderer';
import { type FC, useEffect, useRef } from 'react';
import { formatLivecamCountdown } from '../../api/livecam/LivecamStatus';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { WidgetErrorBoundary } from '../../common/error-boundary/WidgetErrorBoundary';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useRoom } from '../../hooks';
import { useLivecam } from '../../hooks/livecam/useLivecam';
import { useLivecamCamera } from '../../hooks/livecam/useLivecamCamera';
import { useLivecamRoomReady } from '../../hooks/livecam/useLivecamRoomReady';
import { ChatWidgetView } from '../room/widgets/chat/ChatWidgetView';
import { LivecamClockView } from './LivecamClockView';
import { LivecamCurtainView } from './LivecamCurtainView';
import { LivecamNameTagsView } from './LivecamNameTagsView';

/**
 * The hotel livecam (a CMS page logged in with a `livecamticket`): the room on air, names above the avatars, the chat
 * as the server scrambled it, and which room it is. Nothing here can be clicked: a viewer only watches.
 */
export const LivecamView: FC = () => {
    const { roomSession = null } = useRoom('roomSession');
    const { now, status, covering, closed, onAir, secondsLeft, turnLeft } = useLivecam();
    const stageRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        GetCommunication().connection.ready();
    }, []);

    useEffect(() => {
        const canvas = GetRenderer().canvas;
        const stage = stageRef.current;

        if (!canvas || !stage) return;

        canvas.classList.add('bg-black');
        stage.appendChild(canvas);
    }, []);

    const showRoom = onAir && !closed && !!roomSession;
    const ready = useLivecamRoomReady(showRoom && roomSession.roomId === status.roomId ? status.roomId : 0);

    useLivecamCamera(ready ? status.roomId : 0, status?.rotateSeconds ?? 0);

    let message: string = null;

    if (closed) message = localizeWithFallback('octane.livecam.closed', 'The livecam has stopped. Reload the page to watch again.');
    else if (!status) message = localizeWithFallback('octane.livecam.connecting', 'Tuning in...');
    else if (!onAir) message = localizeWithFallback('octane.livecam.off_air', 'Nothing on air right now. Check back soon!');

    return (
        <NativeTextTree>
            <div className="octane-livecam">
                <div ref={stageRef} className={`octane-livecam__stage${showRoom ? '' : ' is-hidden'}`} />
                {showRoom && (
                    <>
                        <LivecamNameTagsView />
                        <WidgetErrorBoundary name="LivecamChat">
                            <ChatWidgetView />
                        </WidgetErrorBoundary>
                    </>
                )}
                <LivecamCurtainView closed={covering || !ready} />
                {onAir && !closed && status && (
                    <div className={`octane-livecam__next${covering || ready ? '' : ' is-shown'}`}>
                        <div className="octane-livecam__next-label" data-browser-text>
                            {localizeWithFallback('octane.livecam.next', 'Now going to')}
                        </div>
                        <div className="octane-livecam__next-name" data-browser-text>
                            {status.roomName}
                        </div>
                        <div className="octane-livecam__next-owner" data-browser-text>
                            {localizeWithFallback('octane.livecam.owner', 'by %owner%', ['owner'], [status.ownerName])}
                        </div>
                    </div>
                )}
                {onAir && !closed && status && (
                    <div className="octane-livecam__badge">
                        <div className="octane-livecam__live">{localizeWithFallback('octane.livecam.live', 'LIVE')}</div>
                        <div className="octane-livecam__room">
                            <div className="octane-livecam__name">{status.roomName}</div>
                            <div className="octane-livecam__owner">
                                {localizeWithFallback('octane.livecam.owner', 'by %owner%', ['owner'], [status.ownerName])}
                                {' · '}
                                {localizeWithFallback('octane.livecam.users', '%count% in the room', ['count'], [String(status.usersInRoom)])}
                            </div>
                            <div className="octane-livecam__turn">
                                <div className="octane-livecam__turn-fill" style={{ width: `${Math.round(turnLeft * 100)}%` }} />
                            </div>
                        </div>
                        <div className="octane-livecam__clock">{formatLivecamCountdown(secondsLeft)}</div>
                    </div>
                )}
                {onAir && !closed && status && <LivecamClockView now={now} roomName={status.roomName} />}
                {message && (
                    <div className="octane-livecam__message">
                        <div className="octane-livecam__message-card">{message}</div>
                    </div>
                )}
            </div>
        </NativeTextTree>
    );
};
