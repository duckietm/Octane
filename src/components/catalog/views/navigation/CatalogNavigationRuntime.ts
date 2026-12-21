import type { ICatalogNode } from '../../../../api';

export interface CatalogNavigationRuntime {
    activateNode: (node: ICatalogNode) => void;
    /**
     * The active path. Nodes open and activate in place, so the rows read their state from the same objects: a new
     * path makes a new runtime, which redraws the rows the React Compiler would otherwise keep (a disabled branch
     * opens without changing the page, so nothing else changes).
     */
    activeNodes: readonly ICatalogNode[];
    adminMode: boolean;
    createSubpage: (node: ICatalogNode) => void;
    deletePage: (node: ICatalogNode) => void;
    reorderPage: (pageId: number, parentId: number, index: number) => void;
}
