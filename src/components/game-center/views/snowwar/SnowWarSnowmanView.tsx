import { FC } from 'react';
import { getPveHealthPercent, getPveHealthTone, SnowWarSnowmanState } from '../../../../api/snowwar';

export interface SnowWarSnowmanViewProps
{
    snowman: SnowWarSnowmanState;
    x: number;
    y: number;
    label: string;
}

/**
 * The snowman of the cooperative "Snowman defence" mode, standing on its
 * tile with its health bar above. Drawn here (no hotel furni or AIR bitmap
 * needed), so it looks the same on every arena. It lets clicks through: the
 * tile under it cannot be walked on, and snowballs thrown at it are aimed at
 * the floor.
 */
export const SnowWarSnowmanView: FC<SnowWarSnowmanViewProps> = ({ snowman, x, y, label }) =>
{
    const percent = getPveHealthPercent(snowman);
    const fallen = (snowman.hitPoints <= 0);

    return (
        <div
            aria-label={ `${ label } ${ snowman.hitPoints }/${ snowman.maxHitPoints }` }
            className={ `snowwar-snowman${ fallen ? ' snowwar-snowman--fallen' : '' }` }
            role="img"
            style={ { left: x, top: y, zIndex: 100 + Math.round(y) } }>
            <div className="snowwar-snowman__bar">
                <div className={ `snowwar-snowman__bar-fill snowwar-snowman__bar-fill--${ getPveHealthTone(percent) }` } style={ { width: `${ percent }%` } } />
            </div>
            <svg aria-hidden="true" className="snowwar-snowman__body" height="40" viewBox="0 0 32 40" width="32">
                <ellipse cx="16" cy="37" fill="rgba(40, 80, 120, 0.25)" rx="12" ry="3" />
                <circle cx="16" cy="28" fill="#ffffff" r="10" stroke="#9cc3dd" strokeWidth="1" />
                <circle cx="16" cy="13" fill="#ffffff" r="7" stroke="#9cc3dd" strokeWidth="1" />
                <rect fill="#2b2f3a" height="6" rx="1" width="9" x="11.5" y="1" />
                <rect fill="#2b2f3a" height="1.6" rx="0.8" width="14" x="9" y="6.4" />
                <rect fill="#d0453a" height="1.4" width="9" x="11.5" y="5" />
                <circle cx="13.5" cy="12" fill="#2b2f3a" r="1" />
                <circle cx="18.5" cy="12" fill="#2b2f3a" r="1" />
                <path d="M16 14 l6 1.4 l-6 1 z" fill="#f08b22" />
                <path d="M9.5 19.5 h13 v2.2 h-13 z M18 21 l2.5 6 l-2.6 0.4 z" fill="#d0453a" />
                <circle cx="16" cy="25" fill="#2b2f3a" r="0.9" />
                <circle cx="16" cy="29" fill="#2b2f3a" r="0.9" />
                <circle cx="16" cy="33" fill="#2b2f3a" r="0.9" />
            </svg>
        </div>
    );
};
