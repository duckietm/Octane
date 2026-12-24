/** A room tag without the "#" typed in front of it: tags are shown with one, and stored and searched without. */
export const withoutTagHash = (tag: string): string => (tag.startsWith('#') ? tag.slice(1) : tag);
