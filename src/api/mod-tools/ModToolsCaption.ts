/** AIR's heading boxes are a few pixels tighter than its own English headings ("Messages" is 61px in a 60px box): only a wider heading moves. */
export const CAPTION_SLACK = 10;

/**
 * Where a mod tools heading starts. AIR placed each heading by hand for its English text; a (translated) heading clearly wider than that box ran off
 * to the right, so it is centred in its column instead. `drawnWidth` is 0 until the heading has been measured.
 */
export const centredCaptionX = (drawnWidth: number, airX: number, airWidth: number, columnWidth: number): number =>
    drawnWidth > airWidth + CAPTION_SLACK ? Math.max(0, Math.floor((columnWidth - drawnWidth) / 2)) : airX;
