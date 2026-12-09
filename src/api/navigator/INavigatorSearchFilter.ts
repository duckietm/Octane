export interface INavigatorSearchFilter {
    name: string;
    query: string;
    /** English text for a filter the official texts have no `navigator.filter.<name>` key for. */
    fallback?: string;
}
