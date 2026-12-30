/** AIR InfoStandUserView.motto: a motto with "crikey" in it, in any case, shows a crocodile in place of the avatar. */
export const isCrikeyMotto = (motto: string | null | undefined): boolean => (motto ?? '').toLowerCase().includes('crikey');
