import { type FC, useCallback, useMemo } from 'react';
import { CatalogType, getCatalogNodeKey, type ICatalogNode, LocalizeText, localizeWithFallback } from '../../../../api';
import { ClassicScrollAreaView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useCatalogActions, useCatalogData, useCatalogUiState } from '../../../../hooks';
import { useCatalogAdmin } from '../../CatalogAdminContext';
import { CatalogNavigationItemView } from './CatalogNavigationItemView';
import type { CatalogNavigationRuntime } from './CatalogNavigationRuntime';
import { CatalogNavigationSetView } from './CatalogNavigationSetView';

export interface CatalogNavigationViewProps {
    node: ICatalogNode;
    catalogType?: string;
}

const NO_ACTIVE_NODES: ICatalogNode[] = [];

export const CatalogNavigationView: FC<CatalogNavigationViewProps> = (props) => {
    const { node = null, catalogType = CatalogType.NORMAL } = props;
    const { searchResult = null } = useCatalogData();
    const { activeNodes = NO_ACTIVE_NODES } = useCatalogUiState();
    const { activateNode = null } = useCatalogActions();
    const catalogAdmin = useCatalogAdmin();
    const adminMode = catalogAdmin?.adminMode ?? false;
    const deletePage = catalogAdmin?.deletePage;
    const reorderPage = catalogAdmin?.reorderPage;
    const setCreatingPage = catalogAdmin?.setCreatingPage;
    const setEditingPageData = catalogAdmin?.setEditingPageData;
    const setEditingPageNode = catalogAdmin?.setEditingPageNode;
    const setEditingRootPage = catalogAdmin?.setEditingRootPage;

    const createSubpage = useCallback(
        (targetNode: ICatalogNode) => {
            setCreatingPage?.(true);
            setEditingRootPage?.(false);
            setEditingPageNode?.(targetNode);
            setEditingPageData?.(true);
        },
        [setCreatingPage, setEditingPageData, setEditingPageNode, setEditingRootPage]
    );

    const removePage = useCallback(
        (targetNode: ICatalogNode) => {
            if (!deletePage || !confirm(LocalizeText('catalog.admin.delete.page.confirm', ['name'], [targetNode.localization]))) return;

            deletePage(targetNode.pageId);
        },
        [deletePage]
    );

    const runtime = useMemo<CatalogNavigationRuntime>(
        () => ({
            activateNode,
            activeNodes,
            adminMode,
            createSubpage,
            deletePage: removePage,
            reorderPage: (pageId, parentId, index) => reorderPage?.(pageId, parentId, index)
        }),
        [activateNode, activeNodes, adminMode, createSubpage, removePage, reorderPage]
    );

    return (
        <NativeTextTree>
            <ClassicScrollAreaView
                aria-label={localizeWithFallback('octane.catalog.catalog_categories', 'Catalog categories')}
                className="octane-catalog-navigation-scroll-area"
                contentClassName={`octane-catalog-navigation-list ${catalogType === CatalogType.BUILDER ? 'is-builders-club' : 'is-normal'}`}
                role="tree"
            >
                {/* CatalogNavigator.addSearchNodesToList: the filtered rows, sub-item templates from depth 3. */}
                {searchResult &&
                    searchResult.filteredNodes.map(({ node: n, depth }, index) => (
                        <CatalogNavigationItemView key={getCatalogNodeKey(n, index)} child={depth > 2} node={n} runtime={runtime} searchDepth={depth} />
                    ))}
                {!searchResult && <CatalogNavigationSetView node={node} runtime={runtime} />}
            </ClassicScrollAreaView>
        </NativeTextTree>
    );
};
