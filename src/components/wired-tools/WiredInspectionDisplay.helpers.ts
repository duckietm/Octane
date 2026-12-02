import { GetRoomEngine, GetSessionDataManager, RoomObjectCategory, RoomObjectVariable } from '@octane/renderer';
import { LocalizeText } from '../../api/utils/LocalizeText';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { TEAM_COLOR_NAMES } from './WiredCreatorTools.constants';
import type { HotelDateTimeParts, InspectionUserTeamData, ParsedWallLocation, TeamEffectData } from './WiredCreatorTools.types';
import { wiredVariableAvailabilityLabel } from './WiredVariableCatalog.helpers';

/**
 * How the inspection tab of the Wired creator tools names and reads the built-in values of a user, a furni and the room:
 * wall locations, the localized names of signs / dances / hand items / effects / teams, team scores and hotel dates.
 * `roomId` is the active room's id, or null outside a room.
 */

export const parseWallLocation = (wallLocation: string): ParsedWallLocation => {
    if (!wallLocation) return null;

    const match = wallLocation.match(/^:w=(-?\d+),(-?\d+)\s+l=(-?\d+),(-?\d+)\s+([^\s]+)$/i);

    if (!match) return null;

    return {
        width: parseInt(match[1], 10),
        height: parseInt(match[2], 10),
        localX: parseInt(match[3], 10),
        localY: parseInt(match[4], 10),
        direction: match[5]
    };
};

export const getSignDisplayName = (value: number): string => {
    if (value < 0) return '';

    const localizationKey = `wiredfurni.params.action.sign.${value}`;
    const localizedName = LocalizeText(localizationKey);

    if (localizedName && localizedName !== localizationKey) return localizedName;

    return localizeWithFallback('octane.wired_tools.sign_value', 'Sign %value%', ['value'], [String(value)]);
};

export const getDanceDisplayName = (value: number): string => {
    if (value <= 0) return '';

    const localizationKey = `widget.memenu.dance${value}`;
    const localizedName = LocalizeText(localizationKey);

    if (localizedName && localizedName !== localizationKey) return localizedName;

    return localizeWithFallback('octane.wired_tools.dance_value', 'Dance %value%', ['value'], [String(value)]);
};

export const getHandItemDisplayName = (value: number): string => {
    if (value <= 0) return '';

    const localizationKey = `handitem${value}`;
    const localizedName = LocalizeText(localizationKey);

    if (localizedName && localizedName !== localizationKey) return localizedName;

    return localizeWithFallback('octane.wired_tools.item_value', 'Item %value%', ['value'], [String(value)]);
};

export const getEffectDisplayName = (value: number): string => {
    if (value <= 0) return '';

    const localizationKey = `fx_${value}`;
    const localizedName = LocalizeText(localizationKey);

    if (localizedName && localizedName !== localizationKey) return localizedName;

    return localizeWithFallback('octane.wired_tools.effect_value', 'Effect %value%', ['value'], [String(value)]);
};

export const getRoomEntryMethodNumericValue = (value: string): number => {
    switch ((value || '').trim().toLowerCase()) {
        case 'door':
            return 1;
        case 'teleport':
            return 2;
        case 'unknown':
        case '':
            return 0;
        default:
            return 3;
    }
};

export const getTimeZoneOffsetMinutes = (epochMs: number, timeZone: string): number => {
    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            timeZoneName: 'shortOffset',
            hour: '2-digit',
            minute: '2-digit'
        });
        const timeZonePart = formatter.formatToParts(new Date(epochMs)).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
        const match = timeZonePart.match(/^GMT(?:(\+|-)(\d{1,2})(?::?(\d{2}))?)?$/i);

        if (!match?.[1]) return 0;

        const sign = match[1] === '-' ? -1 : 1;
        const hours = parseInt(match[2] ?? '0', 10);
        const minutes = parseInt(match[3] ?? '0', 10);

        return sign * (hours * 60 + minutes);
    } catch {
        return 0;
    }
};

export const getVariableAvailabilityLabel = (value: number, targetType: 'user' | 'furni' | 'global' | 'context'): string => {
    if (targetType === 'context') return localizeWithFallback('octane.wired_tools.current_wired_execution', 'Current wired execution');
    if (value === 11) return localizeWithFallback('wiredfurni.params.variables.availability.11', 'Permanent, shared between rooms');
    if (value === 10) return localizeWithFallback('wiredfurni.params.variables.availability.10', 'Permanent');
    // 20 and 21 (a reference, an echo) have their own official text.
    if (value >= 20) return wiredVariableAvailabilityLabel(value);

    // Official availability 0 (user in the room) and 1 (room active).
    return targetType === 'furni' || targetType === 'global'
        ? localizeWithFallback('wiredfurni.params.variables.availability.1', 'While the room is active')
        : localizeWithFallback('wiredfurni.params.variables.availability.0', 'While the user is in the room');
};

export const getTeamColorDisplayName = (value: number): string => {
    if (value <= 0) return '';

    const localizationKey = `wiredfurni.params.team.${value}`;
    const localizedName = LocalizeText(localizationKey);

    if (localizedName && localizedName !== localizationKey) return localizedName;

    return TEAM_COLOR_NAMES[value] ?? localizeWithFallback('octane.wired_tools.team_value', 'Team %value%', ['value'], [String(value)]);
};

export const getTeamTypeDisplayName = (value: number): string => {
    const localizationKey = `wiredfurni.params.team_type.${value}`;
    const localizedName = LocalizeText(localizationKey);

    if (localizedName && localizedName !== localizationKey) return localizedName;

    switch (value) {
        case 1:
            return 'Battle Banzai';
        case 2:
            return 'Freeze';
        default:
            return 'Wired';
    }
};

export const getTeamEffectData = (roomId: number | null, effectValue: number): TeamEffectData => {
    if (roomId === null || effectValue <= 0) return null;

    let teamType = -1;
    let teamColor = 0;

    if (effectValue >= 223 && effectValue <= 226) {
        teamType = 0;
        teamColor = effectValue - 222;
    } else if (effectValue >= 33 && effectValue <= 36) {
        teamType = 1;
        teamColor = effectValue - 32;
    } else if (effectValue >= 40 && effectValue <= 43) {
        teamType = 2;
        teamColor = effectValue - 39;
    }

    if (teamType < 0 || !(teamColor in TEAM_COLOR_NAMES)) return null;

    return {
        colorId: teamColor,
        typeId: teamType
    };
};

export const getRoomTeamScore = (roomId: number | null, colorId: number): number => {
    if (roomId === null || !(colorId in TEAM_COLOR_NAMES)) return 0;

    const classNames = [
        `battlebanzai_counter_${TEAM_COLOR_NAMES[colorId]}`,
        `freeze_counter_${TEAM_COLOR_NAMES[colorId]}`,
        `football_counter_${TEAM_COLOR_NAMES[colorId]}`
    ];

    const roomObjects = GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.FLOOR);

    for (const targetClassName of classNames) {
        for (const roomObject of roomObjects) {
            if (!roomObject) continue;

            const typeId = roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID);
            const furnitureData = GetSessionDataManager().getFloorItemData(typeId);

            if (!furnitureData || furnitureData.className !== targetClassName) continue;

            return Number(roomObject.getState(0) ?? 0);
        }
    }

    return 0;
};

export const getSelectedUserTeamData = (roomId: number | null, effectValue: number): InspectionUserTeamData => {
    const teamData = getTeamEffectData(roomId, effectValue);

    if (!teamData) return null;

    return {
        colorId: teamData.colorId,
        typeId: teamData.typeId,
        score: teamData.typeId === 0 ? 0 : getRoomTeamScore(roomId, teamData.colorId)
    };
};

export const createUtcDateFromHotelParts = (parts: HotelDateTimeParts): Date => {
    return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond));
};

export const getMondayBasedWeekday = (parts: HotelDateTimeParts): number => {
    const jsDay = createUtcDateFromHotelParts(parts).getUTCDay();
    return jsDay === 0 ? 7 : jsDay;
};

export const getDayOfYear = (parts: HotelDateTimeParts): number => {
    const currentDate = createUtcDateFromHotelParts(parts);
    const startOfYear = new Date(Date.UTC(parts.year, 0, 1));
    const millisecondsPerDay = 86400000;

    return Math.floor((currentDate.getTime() - startOfYear.getTime()) / millisecondsPerDay) + 1;
};

export const getIsoWeekOfYear = (parts: HotelDateTimeParts): number => {
    const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    const dayOfWeek = utcDate.getUTCDay() || 7;

    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayOfWeek);

    const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));

    return Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};
