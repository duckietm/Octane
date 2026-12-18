/**
 * The int params of the cinematic camera boxes (AIR wired_setup/actiontypes/cinematic), read with the editor's limits
 * and written in the editor's order. Pure, so each editor's read / write is tested without the views.
 */

const int = (params: readonly number[] | null | undefined, index: number, fallback = 0): number => {
    const value = params?.[index];

    return Number.isFinite(value) ? Math.trunc(value as number) : fallback;
};

const flag = (params: readonly number[] | null | undefined, index: number): boolean => int(params, index) !== 0;

export const clampCinematicInt = (value: number, min: number, max: number, fallback: number): number =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : fallback;

const bit = (value: boolean): number => (value ? 1 : 0);

/** NumberInputParam ranges of the editors. */
export const CINEMATIC_LIMITS = {
    zoom: { min: 50, max: 1600, initial: 200 },
    zoomDuration: { min: 0, max: 20000, initial: 800 },
    moveDuration: { min: 100, max: 20000, initial: 800 },
    shakeDuration: { min: 0, max: 60000, initial: 1000 },
    shakeStrength: { min: 1, max: 20, initial: 8 },
    fxDuration: { min: 1000, max: 60000, initial: 1000 },
    fxStrength: { min: 0, max: 100, initial: 50 },
    darknessAmount: { min: 0, max: 100, initial: 0 },
    darknessRadius: { min: 1, max: 25, initial: 1 },
    speechTimeout: { min: 1000, max: 60000, initial: 4000 },
    speechNext: { min: 0, max: 60000, initial: 1000 },
    speechText: 400
} as const;

type Limit = { min: number; max: number; initial: number };

const limited = (params: readonly number[] | null | undefined, index: number, limit: Limit): number =>
    clampCinematicInt(int(params, index, limit.initial), limit.min, limit.max, limit.initial);

// ---------------------------------------------------------------- 76 control camera

export interface IWiredCinematicControlBox {
    allowWalking: boolean;
    allowChat: boolean;
    allowZoom: boolean;
    /** ×100: 200 shows as 2. */
    initialZoom: number;
    zoomDuration: number;
    allowFurniInteraction: boolean;
    allowSkip: boolean;
    keepRoomSpeech: boolean;
    allowClickUsers: boolean;
    allowClickFurni: boolean;
}

export const readWiredCinematicControl = (params: readonly number[] | null | undefined): IWiredCinematicControlBox => ({
    allowWalking: flag(params, 0),
    // AIR: the chat bar is a child of "keep speech bubbles"; it reads as off without it.
    allowChat: flag(params, 7) && flag(params, 1),
    allowZoom: flag(params, 2),
    initialZoom: limited(params, 3, CINEMATIC_LIMITS.zoom),
    zoomDuration: limited(params, 4, CINEMATIC_LIMITS.zoomDuration),
    allowFurniInteraction: flag(params, 5),
    allowSkip: flag(params, 6),
    keepRoomSpeech: flag(params, 7),
    allowClickUsers: flag(params, 8),
    allowClickFurni: flag(params, 9)
});

export const writeWiredCinematicControl = (box: IWiredCinematicControlBox): number[] => [
    bit(box.allowWalking),
    bit(box.keepRoomSpeech && box.allowChat),
    bit(box.allowZoom),
    clampCinematicInt(box.initialZoom, CINEMATIC_LIMITS.zoom.min, CINEMATIC_LIMITS.zoom.max, CINEMATIC_LIMITS.zoom.initial),
    clampCinematicInt(box.zoomDuration, CINEMATIC_LIMITS.zoomDuration.min, CINEMATIC_LIMITS.zoomDuration.max, CINEMATIC_LIMITS.zoomDuration.initial),
    bit(box.allowFurniInteraction),
    bit(box.allowSkip),
    bit(box.keepRoomSpeech),
    bit(box.allowClickUsers),
    bit(box.allowClickFurni)
];

/** The zoom shown with precision 2: the stored int / 100. */
export const cinematicZoomText = (zoom: number): string => String(zoom / 100);

/** A typed zoom (2, 0.5) back to the stored int (200, 50). */
export const parseCinematicZoomText = (text: string): number => {
    const value = parseFloat(String(text ?? '').replace(',', '.'));

    return Number.isFinite(value) ? Math.round(value * 100) : CINEMATIC_LIMITS.zoom.initial;
};

// ---------------------------------------------------------------- 70 stop camera

export interface IWiredCinematicStopBox {
    zoomBackDuration: number;
    stopEffects: boolean;
}

export const readWiredCinematicStop = (params: readonly number[] | null | undefined): IWiredCinematicStopBox => ({
    zoomBackDuration: limited(params, 0, CINEMATIC_LIMITS.zoomDuration),
    stopEffects: flag(params, 1)
});

export const writeWiredCinematicStop = (box: IWiredCinematicStopBox): number[] => [
    clampCinematicInt(box.zoomBackDuration, CINEMATIC_LIMITS.zoomDuration.min, CINEMATIC_LIMITS.zoomDuration.max, CINEMATIC_LIMITS.zoomDuration.initial),
    bit(box.stopEffects)
];

// ---------------------------------------------------------------- 71 shake

export interface IWiredCinematicShakeBox {
    duration: number;
    strength: number;
}

export const readWiredCinematicShake = (params: readonly number[] | null | undefined): IWiredCinematicShakeBox => ({
    duration: limited(params, 0, CINEMATIC_LIMITS.shakeDuration),
    strength: limited(params, 1, CINEMATIC_LIMITS.shakeStrength)
});

export const writeWiredCinematicShake = (box: IWiredCinematicShakeBox): number[] => [
    clampCinematicInt(box.duration, CINEMATIC_LIMITS.shakeDuration.min, CINEMATIC_LIMITS.shakeDuration.max, CINEMATIC_LIMITS.shakeDuration.initial),
    clampCinematicInt(box.strength, CINEMATIC_LIMITS.shakeStrength.min, CINEMATIC_LIMITS.shakeStrength.max, CINEMATIC_LIMITS.shakeStrength.initial)
];

// ---------------------------------------------------------------- 72 move, 73 follow, 86 close speech

/** Easing ids of the move editor (0 loads as 1). */
export const CINEMATIC_EASINGS: readonly number[] = [1, 2, 3, 4];

export const CINEMATIC_EASING_FALLBACKS: Record<number, string> = {
    1: 'Linear',
    2: 'Ease in',
    3: 'Ease out',
    4: 'Ease in and out'
};

export interface IWiredCinematicMoveBox {
    duration: number;
    easing: number;
    targetIsUser: boolean;
}

export const readWiredCinematicMove = (params: readonly number[] | null | undefined): IWiredCinematicMoveBox => {
    const easing = int(params, 1);

    return {
        duration: limited(params, 0, CINEMATIC_LIMITS.moveDuration),
        easing: CINEMATIC_EASINGS.includes(easing) ? easing : 1,
        targetIsUser: flag(params, 2)
    };
};

export const writeWiredCinematicMove = (box: IWiredCinematicMoveBox): number[] => [
    clampCinematicInt(box.duration, CINEMATIC_LIMITS.moveDuration.min, CINEMATIC_LIMITS.moveDuration.max, CINEMATIC_LIMITS.moveDuration.initial),
    CINEMATIC_EASINGS.includes(box.easing) ? box.easing : 1,
    bit(box.targetIsUser)
];

/** Follow (73) and close speech (86): only whether the target / speakers are users. */
export const readWiredCinematicTargetIsUser = (params: readonly number[] | null | undefined): boolean => flag(params, 0);

export const writeWiredCinematicTargetIsUser = (targetIsUser: boolean): number[] => [bit(targetIsUser)];

// ---------------------------------------------------------------- 74 zoom

export interface IWiredCinematicZoomBox {
    duration: number;
    zoom: number;
}

export const readWiredCinematicZoom = (params: readonly number[] | null | undefined): IWiredCinematicZoomBox => ({
    duration: limited(params, 0, CINEMATIC_LIMITS.zoomDuration),
    zoom: limited(params, 1, CINEMATIC_LIMITS.zoom)
});

export const writeWiredCinematicZoom = (box: IWiredCinematicZoomBox): number[] => [
    clampCinematicInt(box.duration, CINEMATIC_LIMITS.zoomDuration.min, CINEMATIC_LIMITS.zoomDuration.max, CINEMATIC_LIMITS.zoomDuration.initial),
    clampCinematicInt(box.zoom, CINEMATIC_LIMITS.zoom.min, CINEMATIC_LIMITS.zoom.max, CINEMATIC_LIMITS.zoom.initial)
];

// ---------------------------------------------------------------- 75 fx

export const CINEMATIC_FX_FALLBACKS: Record<number, string> = {
    0: 'Damage',
    1: 'Poison',
    2: 'Dizziness',
    3: 'Blind / Flash',
    4: 'Heal',
    5: 'Shock',
    6: 'Low health',
    8: 'Clear effects',
    9: 'Blur'
};

export interface IWiredCinematicFxBox {
    type: number;
    /** True: duration 0, the fx stays (types 1, 2, 6, 9 only). */
    stayActive: boolean;
    duration: number;
    strength: number;
    shake: boolean;
}

const FX_TYPES = [0, 1, 2, 3, 4, 5, 6, 8, 9];

export const wiredCinematicFxCanStay = (type: number): boolean => type === 1 || type === 2 || type === 6 || type === 9;

/** AIR shows the camera control warning for dizziness, flash and blur. */
export const wiredCinematicFxNeedsControl = (type: number): boolean => type === 2 || type === 3 || type === 9;

export const readWiredCinematicFx = (params: readonly number[] | null | undefined): IWiredCinematicFxBox => {
    const stored = int(params, 0);
    const type = FX_TYPES.includes(stored) ? stored : 0;
    const duration = int(params, 1);

    return {
        type,
        stayActive: duration <= 0 && wiredCinematicFxCanStay(type),
        duration: duration > 0 ? clampCinematicInt(duration, CINEMATIC_LIMITS.fxDuration.min, CINEMATIC_LIMITS.fxDuration.max, 1000) : 1000,
        strength: limited(params, 2, CINEMATIC_LIMITS.fxStrength),
        shake: flag(params, 3)
    };
};

export const writeWiredCinematicFx = (box: IWiredCinematicFxBox): number[] => [
    box.type,
    box.stayActive && wiredCinematicFxCanStay(box.type)
        ? 0
        : clampCinematicInt(box.duration, CINEMATIC_LIMITS.fxDuration.min, CINEMATIC_LIMITS.fxDuration.max, CINEMATIC_LIMITS.fxDuration.initial),
    clampCinematicInt(box.strength, CINEMATIC_LIMITS.fxStrength.min, CINEMATIC_LIMITS.fxStrength.max, CINEMATIC_LIMITS.fxStrength.initial),
    bit(box.shake)
];

// ---------------------------------------------------------------- 79 darkness

export interface IWiredCinematicDarknessBox {
    /** 0 enable, 1 disable. */
    action: number;
    amountIsVariable: boolean;
    amount: number;
    amountTarget: number;
    radiusIsVariable: boolean;
    radius: number;
    radiusTarget: number;
    shape: number;
    edge: number;
    transition: number;
    spotIsUser: boolean;
}

export const readWiredCinematicDarkness = (params: readonly number[] | null | undefined): IWiredCinematicDarknessBox => ({
    action: int(params, 0) === 1 ? 1 : 0,
    amountIsVariable: flag(params, 1),
    amount: limited(params, 2, CINEMATIC_LIMITS.darknessAmount),
    amountTarget: int(params, 3),
    radiusIsVariable: flag(params, 4),
    radius: limited(params, 5, CINEMATIC_LIMITS.darknessRadius),
    radiusTarget: int(params, 6),
    shape: clampCinematicInt(int(params, 7), 0, 3, 0),
    edge: clampCinematicInt(int(params, 8), 0, 2, 0),
    transition: int(params, 9) === 1 ? 1 : 0,
    spotIsUser: flag(params, 10)
});

export const writeWiredCinematicDarkness = (box: IWiredCinematicDarknessBox): number[] => [
    box.action === 1 ? 1 : 0,
    bit(box.amountIsVariable),
    clampCinematicInt(box.amount, CINEMATIC_LIMITS.darknessAmount.min, CINEMATIC_LIMITS.darknessAmount.max, CINEMATIC_LIMITS.darknessAmount.initial),
    box.amountTarget,
    bit(box.radiusIsVariable),
    clampCinematicInt(box.radius, CINEMATIC_LIMITS.darknessRadius.min, CINEMATIC_LIMITS.darknessRadius.max, CINEMATIC_LIMITS.darknessRadius.initial),
    box.radiusTarget,
    clampCinematicInt(box.shape, 0, 3, 0),
    clampCinematicInt(box.edge, 0, 2, 0),
    box.transition === 1 ? 1 : 0,
    bit(box.spotIsUser)
];

// ---------------------------------------------------------------- 80 speech

/** Completion reasons, bit by bit: next, timeout, replaced, closed by wired, speaker left. */
export const CINEMATIC_SPEECH_REASONS: readonly { bit: number; key: string; fallback: string }[] = [
    { bit: 0, key: 'next', fallback: '"Next" is clicked' },
    { bit: 1, key: 'timeout', fallback: 'The display time runs out' },
    { bit: 2, key: 'replaced', fallback: 'The speech bubble was replaced' },
    { bit: 3, key: 'wired', fallback: 'Closed by wired' },
    { bit: 4, key: 'speaker_left', fallback: 'The speaker leaves the room' }
];

export interface IWiredCinematicSpeechBox {
    speakerIsUser: boolean;
    timeoutEnabled: boolean;
    timeout: number;
    reveal: boolean;
    nextEnabled: boolean;
    nextDelay: number;
    operator: number;
    operandIsVariable: boolean;
    operand: number;
    operandTarget: number;
    rightSide: boolean;
    reasonMask: number;
}

export const readWiredCinematicSpeech = (params: readonly number[] | null | undefined): IWiredCinematicSpeechBox => ({
    speakerIsUser: flag(params, 0),
    timeoutEnabled: flag(params, 1),
    timeout: limited(params, 2, CINEMATIC_LIMITS.speechTimeout),
    reveal: flag(params, 3),
    nextEnabled: flag(params, 4),
    nextDelay: limited(params, 5, CINEMATIC_LIMITS.speechNext),
    operator: int(params, 6),
    operandIsVariable: flag(params, 7),
    operand: int(params, 8),
    operandTarget: int(params, 9),
    rightSide: flag(params, 10),
    reasonMask: int(params, 11) & 0x1f
});

/** `unary`: the operator needs no operand, so the operand option is sent as 0 (AIR operatorRequiresOperand). */
export const writeWiredCinematicSpeech = (box: IWiredCinematicSpeechBox, unary = false): number[] => [
    bit(box.speakerIsUser),
    bit(box.timeoutEnabled),
    clampCinematicInt(box.timeout, CINEMATIC_LIMITS.speechTimeout.min, CINEMATIC_LIMITS.speechTimeout.max, CINEMATIC_LIMITS.speechTimeout.initial),
    bit(box.reveal),
    bit(box.nextEnabled),
    clampCinematicInt(box.nextDelay, CINEMATIC_LIMITS.speechNext.min, CINEMATIC_LIMITS.speechNext.max, CINEMATIC_LIMITS.speechNext.initial),
    box.operator,
    unary ? 0 : bit(box.operandIsVariable),
    Number.isFinite(box.operand) ? Math.trunc(box.operand) : 0,
    box.operandTarget,
    bit(box.rightSide),
    box.reasonMask & 0x1f
];

export const toggleCinematicReason = (mask: number, reason: number, on: boolean): number => (on ? mask | (1 << reason) : mask & ~(1 << reason)) & 0x1f;

/** The message as the editor keeps it: at most 400 characters. */
export const clampCinematicSpeechText = (text: string): string => String(text ?? '').slice(0, CINEMATIC_LIMITS.speechText);
