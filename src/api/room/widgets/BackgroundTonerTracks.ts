/** Which value of the background toner a track shows. */
export type BackgroundTonerChannel = 'hue' | 'saturation' | 'lightness';

/** Turns the toner's packed 8-bit hue / saturation / lightness (0x00HHSSLL) into 0xRRGGBB, as the room does. */
export type BackgroundTonerToRgb = (hsl: number) => number;

/** Points along a track, enough for the hue ramp to pass every primary and secondary colour. */
export const BACKGROUND_TONER_TRACK_STOPS = 13;

const pack = (hue: number, saturation: number, lightness: number) => ((hue & 0xff) << 16) + ((saturation & 0xff) << 8) + (lightness & 0xff);

const hex = (rgb: number) => `#${(rgb & 0xffffff).toString(16).padStart(6, '0')}`;

/**
 * The colours a toner slider runs through with the other two values where they are: the hue track walks the colour
 * wheel at the chosen saturation and lightness, the saturation track goes from grey to full colour, the lightness track
 * from black through the colour to white. The phone draws each track with it, so the slider shows what it will do.
 */
export const backgroundTonerTrackColours = (
    channel: BackgroundTonerChannel,
    hue: number,
    saturation: number,
    lightness: number,
    toRgb: BackgroundTonerToRgb,
    stops = BACKGROUND_TONER_TRACK_STOPS
): string[] => {
    const count = Math.max(2, Math.floor(stops));

    return Array.from({ length: count }, (_, index) => {
        const value = Math.round((index / (count - 1)) * 255);

        switch (channel) {
            case 'hue':
                return hex(toRgb(pack(value, saturation, lightness)));
            case 'saturation':
                return hex(toRgb(pack(hue, value, lightness)));
            default:
                return hex(toRgb(pack(hue, saturation, value)));
        }
    });
};

/** The track as a left-to-right CSS gradient. */
export const backgroundTonerTrackGradient = (
    channel: BackgroundTonerChannel,
    hue: number,
    saturation: number,
    lightness: number,
    toRgb: BackgroundTonerToRgb
): string => `linear-gradient(90deg, ${backgroundTonerTrackColours(channel, hue, saturation, lightness, toRgb).join(', ')})`;
