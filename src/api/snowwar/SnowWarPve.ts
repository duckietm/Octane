import { applySnowWarPlural } from './SnowWarGamesUi';
import { SNOWWAR_PVE_LOSS, SNOWWAR_PVE_WIN, SnowWarSnowmanState } from './SnowWarSimulation';

/**
 * The cooperative "Snowman defence" mode: everyone on one team keeps a
 * snowman standing while waves of bots throw at it. Pure helpers for the
 * lobby, the arena status panel and the results.
 */

export const SNOWWAR_MODE_TEAMS = 0;
export const SNOWWAR_MODE_COOPERATIVE = 1;

/** The team every player is on in a cooperative match (the bots are the other one). */
export const SNOWWAR_PVE_PLAYER_TEAM = 0;

export interface SnowWarPveModeOption
{
    mode: number;
    nameKey: string;
    nameFallback: string;
    descriptionKey: string;
    descriptionFallback: string;
}

export const SNOWWAR_PVE_MODE_OPTIONS: readonly SnowWarPveModeOption[] = [
    {
        mode: SNOWWAR_MODE_TEAMS,
        nameKey: 'snowwar.mode.teams',
        nameFallback: 'Team battle',
        descriptionKey: 'snowwar.mode.teams.description',
        descriptionFallback: 'Two teams, most points wins.',
    },
    {
        mode: SNOWWAR_MODE_COOPERATIVE,
        nameKey: 'snowwar.pve.mode',
        nameFallback: 'Snowman defence',
        descriptionKey: 'snowwar.pve.description',
        descriptionFallback: 'Work together: keep the snowman standing against waves of snow bandits.',
    },
];

/** "Wave 2/5" from a text with %current% and %total%. */
export const getPveWaveText = (template: string, wave: number, totalWaves: number): string =>
    applySnowWarPlural(applySnowWarPlural(template, 'current', Math.max(0, wave)), 'total', Math.max(0, totalWaves));

/** "Enemies left: 3" from a text with %count%. */
export const getPveEnemiesText = (template: string, enemiesRemaining: number): string =>
    applySnowWarPlural(template, 'count', Math.max(0, enemiesRemaining));

/** How full the snowman's health bar is, 0-100. */
export const getPveHealthPercent = (snowman: Pick<SnowWarSnowmanState, 'hitPoints' | 'maxHitPoints'> | null): number =>
{
    if (!snowman || snowman.maxHitPoints <= 0) return 0;

    return Math.max(0, Math.min(100, Math.round((snowman.hitPoints / snowman.maxHitPoints) * 100)));
};

/** Green while healthy, orange under half, red under a quarter. */
export const getPveHealthTone = (percent: number): 'good' | 'low' | 'critical' =>
    (percent > 50) ? 'good' : (percent > 25) ? 'low' : 'critical';

export interface SnowWarPveHeadline
{
    won: boolean;
    textKey: string;
    fallback: string;
    color: string;
}

/** The results banner of a cooperative match; anything but a win counts as lost. */
export const getPveResultHeadline = (outcome: number): SnowWarPveHeadline =>
    (outcome === SNOWWAR_PVE_WIN)
        ? { won: true, textKey: 'snowwar.pve.win', fallback: 'The snowman stands. You win!', color: '#3a9b3f' }
        : { won: false, textKey: 'snowwar.pve.loss', fallback: 'The snowman fell...', color: (outcome === SNOWWAR_PVE_LOSS) ? '#d0453a' : '#1077ac' };
