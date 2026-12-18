/**
 * The official speech visibility (wf_act_set_speech_visibility, action 82) and the indicator a chat bubble shows for a
 * message it limited. AIR SpeechIndicatorColors: index 0-8.
 */
export const SPEECH_INDICATOR_COLORS: readonly string[] = ['#64B5F6', '#66CDAA', '#F3C447', '#B39DDB', '#EF8F8F', '#F3A261', '#DD88BC', '#4FCBD3', '#E5E9EF'];

/** True for an index a bubble draws (0-8); -1 (the packet's default) and anything else draws nothing. */
export const isSpeechIndicatorColor = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < SPEECH_INDICATOR_COLORS.length;

/** The colour of an index, null when it draws nothing. */
export const getSpeechIndicatorColor = (value: number | null | undefined): string | null =>
    isSpeechIndicatorColor(value) ? SPEECH_INDICATOR_COLORS[value] : null;

/** The editor shows an invalid stored index as 0, as AIR does. */
export const readSpeechVisibilityColor = (intData: readonly number[] | null | undefined): number => {
    const value = intData?.[0] ?? 0;

    return isSpeechIndicatorColor(value) ? value : 0;
};
