import {
    ActivityPointNotificationMessageEvent,
    UserCreditsEvent,
    UserCurrencyComposer,
    UserCurrencyEvent,
    UserSubscriptionComposer,
    UserSubscriptionEvent,
    UserSubscriptionParser
} from '@octane/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import { CloneObject, ClubStatus, GetRenamedSwitch, type IPurse, PlaySound, Purse, SendMessageComposer, SoundNames } from '../../api';
import { useMessageEvent } from '../events';

const usePurseState = () => {
    const [purse, setPurse] = useState<IPurse>(new Purse());
    const creditsRef = useRef(purse.credits);
    const hcDisabled = useMemo(() => !GetRenamedSwitch('hc.enabled', 'hc.disabled'), []);

    const clubStatus = useMemo(() => {
        if (hcDisabled || purse.clubDays > 0) return ClubStatus.ACTIVE;

        if (purse.pastClubDays > 0 || purse.pastVipDays > 0) return ClubStatus.EXPIRED;

        return ClubStatus.NONE;
    }, [purse, hcDisabled]);

    const getCurrencyAmount = (type: number) => {
        if (type === -1) return purse.credits;

        for (const [key, value] of purse.activityPoints.entries()) {
            if (key !== type) continue;

            return value;
        }

        return 0;
    };

    useMessageEvent<UserCreditsEvent>(UserCreditsEvent, (event) => {
        const parser = event.getParser();
        const credits = parseFloat(parser.credits);

        // Sounds stay out of the updater: StrictMode runs updaters twice, which played them twice.
        if (creditsRef.current !== credits) PlaySound(SoundNames.CREDITS);

        creditsRef.current = credits;

        setPurse((prevValue) => {
            const newValue = CloneObject(prevValue);

            newValue.credits = credits;

            return newValue;
        });
    });

    useMessageEvent<UserCurrencyEvent>(UserCurrencyEvent, (event) => {
        const parser = event.getParser();

        setPurse((prevValue) => {
            const newValue = CloneObject(prevValue);

            newValue.activityPoints = parser.currencies;

            return newValue;
        });
    });

    useMessageEvent<ActivityPointNotificationMessageEvent>(ActivityPointNotificationMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.type === 0) PlaySound(SoundNames.DUCKETS);

        setPurse((prevValue) => {
            const newValue = CloneObject(prevValue);

            newValue.activityPoints = new Map(newValue.activityPoints);

            newValue.activityPoints.set(parser.type, parser.amount);

            return newValue;
        });
    });

    useMessageEvent<UserSubscriptionEvent>(UserSubscriptionEvent, (event) => {
        const parser = event.getParser();
        const productName = parser.productName;

        if (productName !== 'club_habbo' && productName !== 'habbo_club') return;

        setPurse((prevValue) => {
            const newValue = CloneObject(prevValue);

            newValue.clubDays = Math.max(0, parser.daysToPeriodEnd);
            newValue.clubPeriods = Math.max(0, parser.periodsSubscribedAhead);
            newValue.isVip = parser.isVip;
            newValue.pastClubDays = parser.pastClubDays;
            newValue.pastVipDays = parser.pastVipDays;
            newValue.isExpiring = parser.responseType === UserSubscriptionParser.RESPONSE_TYPE_DISCOUNT_AVAILABLE ? true : false;
            newValue.minutesUntilExpiration = parser.minutesUntilExpiration;
            newValue.minutesSinceLastModified = parser.minutesSinceLastModified;

            return newValue;
        });
    });

    useEffect(() => {
        if (hcDisabled) return;

        SendMessageComposer(new UserSubscriptionComposer('habbo_club'));

        const interval = setInterval(() => SendMessageComposer(new UserSubscriptionComposer('habbo_club')), 50000);

        return () => clearInterval(interval);
    }, [hcDisabled]);

    useEffect(() => {
        SendMessageComposer(new UserCurrencyComposer());
    }, []);

    return { purse, hcDisabled, clubStatus, getCurrencyAmount };
};

export const usePurse = createSharedFieldsHook(usePurseState);

registerSharedHook(usePurseState);
