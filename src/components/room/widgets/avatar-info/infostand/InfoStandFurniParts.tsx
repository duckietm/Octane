import { type FC, type ReactNode, useEffect, useState } from 'react';
import { CopyToClipboard, LocalizeText, localizeWithFallback } from '../../../../../api';
import { PIXEL_ART_RENDERING, Text } from '../../../../../common';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../../common/Tooltip';

/** The furni infostand's pickup modes, stat cells and helpers (plant age, the next allowed rotation). */

export const PICKUP_MODE_NONE: number = 0;
export const PICKUP_MODE_EJECT: number = 1;
export const PICKUP_MODE_FULL: number = 2;

export const removeLandscapeLabel = () => {
    const localized = LocalizeText('infostand.button.remove_landscape');

    return !localized || localized === 'infostand.button.remove_landscape'
        ? localizeWithFallback('octane.room.remove_landscape', 'Remove Landscape')
        : localized;
};

// One cell of the infostand stats grid: an icon and a value. Clicking copies the
// value (a check replaces it for a moment); the cell lights up under the mouse.
export const InfoStandStat: FC<{ icon: ReactNode; label: string; value: string | number; iconAfter?: boolean; tooltip?: string }> = ({
    icon,
    label,
    value,
    iconAfter = false,
    tooltip
}) => {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;

        const timeout = setTimeout(() => setCopied(false), 1200);

        return () => clearTimeout(timeout);
    }, [copied]);

    const shown = copied ? '✓' : value;

    return (
        <NativeTextTree>
            <Hint content={`${tooltip ?? label}: ${value} - ${localizeWithFallback('infostand.copy.tooltip', 'Click to copy')}`}>
                <BaseButton
                    type="button"
                    className={`octane-infostand-stat group flex items-center gap-1.5 min-w-0 w-full h-6 rounded-sm border-0 bg-[#0000002e] shadow-[inset_0_0_0_1px_#ffffff0f] cursor-pointer transition-colors duration-100 hover:bg-[#ffffff14] active:bg-[#ffffff24] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#7ec8e3] ${iconAfter ? 'flex-row-reverse pl-1.5 pr-0.5' : 'pl-0.5 pr-1.5'}`}
                    onClick={() => void CopyToClipboard(String(value)).then((ok) => setCopied(ok))}
                >
                    {icon}
                    <Text
                        small
                        truncate
                        variant="white"
                        className={`flex-1 min-w-0 font-bold tabular-nums transition-colors duration-100 ${iconAfter ? 'text-right' : 'text-left'} ${copied ? '!text-[#7ec8e3]' : 'group-hover:!text-[#7ec8e3]'}`}
                    >
                        {shown}
                    </Text>
                </BaseButton>
            </Hint>
        </NativeTextTree>
    );
};

export const StatIcon: FC<{ src: string }> = ({ src }) => (
    <NativeTextTree>
        <img
            alt=""
            className="shrink-0 w-5.5 h-5.5 -my-[1px] transition-[filter] duration-100 group-hover:brightness-150 group-active:brightness-125"
            draggable={false}
            src={src}
            style={{ imageRendering: PIXEL_ART_RENDERING }}
        />
    </NativeTextTree>
);

export function formatPlantDuration(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${secs}s`;

    return `${secs}s`;
}

/** What the rotation helper reads of a room object. */
interface DirectedRoomObject {
    type: string;
    model: { getValue: (key: string) => unknown } | null;
    getDirection: () => { x: number };
}

export function getValidRoomObjectDirection(roomObject: DirectedRoomObject | null, isPositive: boolean) {
    if (!roomObject?.model) return 0;

    let allowedDirections: number[] = [];

    if (roomObject.type === 'monster_plant') {
        allowedDirections = roomObject.model.getValue('pet_allowed_directions') as number[];
    } else {
        allowedDirections = roomObject.model.getValue('furniture_allowed_directions') as number[];
    }

    let direction = roomObject.getDirection().x;

    if (allowedDirections?.length) {
        let index = allowedDirections.indexOf(direction);

        if (index < 0) {
            index = 0;

            for (let i = 0; i < allowedDirections.length; i++) {
                if (direction <= allowedDirections[i]) break;

                index++;
            }

            index = index % allowedDirections.length;
        }

        if (isPositive) {
            index = (index + 1) % allowedDirections.length;
        } else {
            index = (index - 1 + allowedDirections.length) % allowedDirections.length;
        }

        direction = allowedDirections[index];
    }

    return direction;
}
