import { useEffect, useEffectEvent } from 'react';
import { GetConfigurationValue } from '../../api';

const ACTIVITY_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];
const CHECK_INTERVAL_MS = 1000;

/**
 * AIR GuideSessionController: a guide who touches nothing for `guidetool.idle.timeout` seconds goes off duty, so no
 * request is sent to somebody who left the computer. 0 (the default) keeps a guide on duty.
 */
export const useGuideIdleOffDuty = (isWaiting: boolean, onIdle: () => void) => {
    const timeoutMs = Number(GetConfigurationValue<number>('guidetool.idle.timeout', 0)) * 1000;
    const goIdle = useEffectEvent(() => onIdle());

    useEffect(() => {
        if (!isWaiting || !(timeoutMs > 0)) return;

        let lastActivity = Date.now();
        const onActivity = () => {
            lastActivity = Date.now();
        };
        const interval = setInterval(() => {
            if (Date.now() - lastActivity < timeoutMs) return;

            lastActivity = Date.now();
            goIdle();
        }, CHECK_INTERVAL_MS);

        for (const type of ACTIVITY_EVENTS) window.addEventListener(type, onActivity, { capture: true, passive: true });

        return () => {
            clearInterval(interval);
            for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, onActivity, { capture: true });
        };
    }, [isWaiting, timeoutMs]);
};
