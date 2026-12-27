/**
 * AIR FurniView.filterItems: the furni list splits the search on spaces and shows a furni whose name holds every word,
 * in any order. The user list looks for the text as it was typed.
 */
export const matchesChooserSearch = (name: string, search: string, everyWord: boolean): boolean => {
    const value = (name ?? '').toLocaleLowerCase();
    const text = (search ?? '').toLocaleLowerCase();

    if (!everyWord) return value.includes(text);

    return text
        .split(' ')
        .filter((word) => word.length > 0)
        .every((word) => value.includes(word));
};
