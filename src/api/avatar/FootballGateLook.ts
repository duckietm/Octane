/**
 * The football gate (clothing change furni) editor, as AIR's FurnitureClothingChangeWidgetHandler:
 * it opens on the look the gate stored for the chosen gender (`furniture_clothing_boy` / `_girl`),
 * or on these looks when the gate has none, in the normal torso and legs tabs.
 */
export const DEFAULT_MALE_FOOTBALL_GATE_LOOK = 'hd-99999-99999.lg-270-62';
export const DEFAULT_FEMALE_FOOTBALL_GATE_LOOK = 'hd-99999-99999.ch-630-62.lg-695-62';

/** The look the gate editor opens on for `gender` ('M' or 'F'). */
export const getFootballGateLook = (gender: string, boyLook: string | null | undefined, girlLook: string | null | undefined): string => {
    if (gender === 'F') return girlLook || DEFAULT_FEMALE_FOOTBALL_GATE_LOOK;

    return boyLook || DEFAULT_MALE_FOOTBALL_GATE_LOOK;
};

/** Who may edit a gate: the room owner, an any-room controller, or anyone with rights in the room (controller level 1+). */
export const canEditFootballGate = (isRoomOwner: boolean, isAnyRoomController: boolean, controllerLevel: number): boolean =>
    !!isRoomOwner || !!isAnyRoomController || (controllerLevel ?? 0) >= 1;

/**
 * The football gate editor only offers football clothes: shirts, the number on the back, shorts and boots. Each list
 * holds figure set ids (figuredata); AIR's own default gate looks are in them, so the editor never opens on a part
 * that is not in its grid. A hotel can replace the lists with `avatareditor.footballgate.parts` and turn the limit off
 * with `avatareditor.footballgate.only.football.clothes: false` (then every torso and legs part is offered again).
 */
export const DEFAULT_FOOTBALL_GATE_PART_SETS: Readonly<Record<string, readonly number[]>> = {
    ch: [262, 265, 266, 630, 667, 690, 691, 3030, 3109, 3110, 3111, 3112, 3113, 3114],
    cp: [3119, 3120, 3121, 3122, 3123, 3124, 3125, 3126, 3127, 3128],
    lg: [270, 275, 281, 695, 696, 700, 715, 3006, 3116],
    sh: [906, 3068, 3115]
};

/**
 * The part sets the gate editor may offer per set type, or null when it offers every torso and legs part.
 * `configured` is the hotel's `avatareditor.footballgate.parts`: an object of set type to figure set ids; anything
 * else (missing, malformed, no usable list) keeps the defaults.
 */
export const getFootballGatePartSets = (onlyFootballClothes: boolean, configured: unknown): Readonly<Record<string, ReadonlySet<number>>> | null => {
    if (onlyFootballClothes === false) return null;

    const source = readConfiguredPartSets(configured) ?? DEFAULT_FOOTBALL_GATE_PART_SETS;
    const sets: Record<string, ReadonlySet<number>> = {};

    for (const [setType, ids] of Object.entries(source)) sets[setType] = new Set(ids);

    return sets;
};

const readConfiguredPartSets = (configured: unknown): Record<string, number[]> | null => {
    if (!configured || typeof configured !== 'object' || Array.isArray(configured)) return null;

    const sets: Record<string, number[]> = {};

    for (const [setType, ids] of Object.entries(configured as Record<string, unknown>)) {
        if (!Array.isArray(ids)) continue;

        const valid = ids.map(Number).filter((id) => Number.isInteger(id) && id > 0);

        if (valid.length) sets[setType] = valid;
    }

    return Object.keys(sets).length ? sets : null;
};

/** The set types the gate editor shows: those with a list, in the order given, or null for all of them. */
export const getFootballGateSetTypes = (setTypes: readonly string[], partSets: Readonly<Record<string, ReadonlySet<number>>> | null): string[] =>
    partSets ? setTypes.filter((setType) => !!partSets[setType]) : [...setTypes];
