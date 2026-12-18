/**
 * The official wf_act_play_trax_sound (85, AIR `?_-2y?` + TraxSoundSamplePreset). intParams
 * `[packId, sampleIsVariable, sample 1-9, variable target, pack source, audience]`; variableIds `[sample variable | n]`.
 */

/** AIR `?_-ww?.packIds`: the two game sound packs first, then the 72 Trax packs. */
export const WIRED_TRAX_PACK_IDS: readonly number[] = [80, 81, ...Array.from({ length: 72 }, (_, index) => index + 1)];

export const WIRED_TRAX_DEFAULT_PACK = WIRED_TRAX_PACK_IDS[0];
export const WIRED_TRAX_SAMPLE_MIN = 1;
export const WIRED_TRAX_SAMPLE_MAX = 9;

export const WIRED_TRAX_PACK_SOURCE_CONFIGURED = 0;
export const WIRED_TRAX_PACK_SOURCE_CUSTOM = 1;
export const WIRED_TRAX_AUDIENCE_EVERYONE = 0;
export const WIRED_TRAX_AUDIENCE_CUSTOM = 1;

export const isWiredTraxPack = (packId: number): boolean => WIRED_TRAX_PACK_IDS.includes(packId);

export const clampWiredTraxSample = (value: number): number =>
    Number.isFinite(value) ? Math.min(WIRED_TRAX_SAMPLE_MAX, Math.max(WIRED_TRAX_SAMPLE_MIN, Math.trunc(value))) : WIRED_TRAX_SAMPLE_MIN;

/** AIR getSampleId: packs 1-72 hold samples `(pack - 1) * 9 + index`, pack 80 starts at 737 and pack 81 at 746. */
export const getWiredTraxSampleId = (packId: number, index: number): number => {
    const sample = clampWiredTraxSample(index);

    if (packId === 80) return 737 + sample - 1;
    if (packId === 81) return 746 + sample - 1;

    return (packId - 1) * 9 + sample;
};

/** The furnidata classname of a pack's sound set furni. */
export const wiredTraxPackClassName = (packId: number): string => `sound_set_${packId}`;

export interface IWiredTraxSoundState {
    packId: number;
    sampleIsVariable: boolean;
    sample: number;
    valueTarget: number;
    packSource: number;
    audience: number;
}

/** AIR onEditStart (a missing int reads 0; a pack that is not one of AIR's falls back to the first). */
export const readWiredTraxSound = (intData: readonly number[] | null | undefined): IWiredTraxSoundState => {
    const data = intData ?? [];
    const packId = data[0] ?? 0;

    return {
        packId: isWiredTraxPack(packId) ? packId : WIRED_TRAX_DEFAULT_PACK,
        sampleIsVariable: data[1] === 1,
        sample: clampWiredTraxSample(data[2] ?? WIRED_TRAX_SAMPLE_MIN),
        valueTarget: data[3] ?? 0,
        packSource: data[4] === WIRED_TRAX_PACK_SOURCE_CUSTOM ? WIRED_TRAX_PACK_SOURCE_CUSTOM : WIRED_TRAX_PACK_SOURCE_CONFIGURED,
        audience: data[5] === WIRED_TRAX_AUDIENCE_CUSTOM ? WIRED_TRAX_AUDIENCE_CUSTOM : WIRED_TRAX_AUDIENCE_EVERYONE
    };
};

/** AIR readIntParamsFromForm. */
export const writeWiredTraxSound = (state: IWiredTraxSoundState): number[] => [
    state.packId,
    state.sampleIsVariable ? 1 : 0,
    clampWiredTraxSample(state.sample),
    state.valueTarget,
    state.packSource,
    state.audience
];
