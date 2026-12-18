/**
 * The official user effect boxes: wf_act_give_user_effect (83) and wf_cnd_user_has_effect / wf_cnd_not_user_has_effect
 * (49 / 52), AIR `?_-AA?` / `?_-3A?`. intParams `[effectId, fromFxFurni]`; the dropdown offers the effect ids of wired
 * context 13 in the server's order, with the "use the selected effect furni" pseudo-option right after the 0 ("None").
 */

/** The pseudo-option that takes the effect from the picked FX furni (intParams[1] = 1). */
export const USER_EFFECT_FROM_FX_FURNI = -1;

/** "None": removes the active WIRED effect (action) / the user has no effect (condition). */
export const USER_EFFECT_NONE = 0;

/**
 * The dropdown's values: the server's ids in order, -1 right after the 0. A stored effect the server no longer offers is
 * kept at the front so reopening and saving the box does not change it.
 */
export const buildUserEffectOptions = (effectIds: readonly number[] | null | undefined, selected: number): number[] => {
    const options: number[] = [];

    for (const id of effectIds ?? []) {
        if (options.includes(id)) continue;

        options.push(id);

        if (id === USER_EFFECT_NONE) options.push(USER_EFFECT_FROM_FX_FURNI);
    }

    if (!options.includes(selected)) options.unshift(selected);

    return options;
};

/** AIR onEditStart: -1 when the box takes the effect from the FX furni, else the stored effect id. */
export const readUserEffectSelection = (intData: readonly number[] | null | undefined): number =>
    intData?.[1] === 1 ? USER_EFFECT_FROM_FX_FURNI : Math.max(0, Math.trunc(intData?.[0] ?? 0) || 0);

/** AIR readIntParamsFromForm: `[fromFx ? 0 : effectId, fromFx ? 1 : 0]`. */
export const writeUserEffectSelection = (selected: number): number[] =>
    selected === USER_EFFECT_FROM_FX_FURNI ? [0, 1] : [Math.max(0, Math.trunc(selected) || 0), 0];

/** The sandbox box (84) takes any non-negative id up to int max; the hotel's blocked list is checked by the server. */
export const USER_EFFECT_SANDBOX_MAX = 2_147_483_647;

export const clampSandboxEffectId = (value: number): number => (Number.isFinite(value) ? Math.min(USER_EFFECT_SANDBOX_MAX, Math.max(0, Math.trunc(value))) : 0);
