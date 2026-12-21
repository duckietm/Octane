import type { FC } from 'react';
import type { IWiredContextMenuRow } from '../../../../api/wired/WiredContextMenu';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ContextMenuHeaderView } from './ContextMenuHeaderView';
import { ContextMenuListItemView } from './ContextMenuListItemView';
import { ContextMenuView } from './ContextMenuView';

interface WiredContextMenuViewProps {
    objectId: number;
    category: number;
    userType?: number;
    /** AIR places the wall furni menu 20 px over its anchor, everything else 10. */
    anchorGap?: number;
    /** The unit's or furni's name. */
    title: string;
    rows: IWiredContextMenuRow[];
    onRow: (row: IWiredContextMenuRow) => void;
    onClose: () => void;
}

/**
 * AIR WiredContextMenuContents: the WIRED menu a room's context menu item add-ons give a unit or furni, shown in place
 * of its normal menu. Rows are 107 to 198 px wide and at least 26 px high, the list scrolls past 360 px; a disabled row
 * stays readable but does nothing. Inside the phone drawer the rows are the drawer's action buttons.
 */
export const WiredContextMenuView: FC<WiredContextMenuViewProps> = ({ objectId, category, userType, anchorGap, title, rows, onRow, onClose }) => (
    <NativeTextTree>
        <ContextMenuView
            anchorGap={anchorGap}
            category={category}
            classNames={['octane-wired-context-menu']}
            data-testid="wired-context-menu"
            freezePositionOnHover={true}
            objectId={objectId}
            userType={userType}
            onClose={onClose}
        >
            <ContextMenuHeaderView>{title}</ContextMenuHeaderView>
            <div className="octane-wired-context-menu__list">
                {rows.map((row) => (
                    <ContextMenuListItemView
                        key={row.back ? 'back' : row.id}
                        classNames={
                            row.back ? ['octane-wired-context-menu__item', 'octane-wired-context-menu__item--back'] : ['octane-wired-context-menu__item']
                        }
                        data-wired-menu-item={row.back ? undefined : row.id}
                        disabled={!row.enabled}
                        onClick={() => onRow(row)}
                    >
                        {row.text}
                    </ContextMenuListItemView>
                ))}
            </div>
        </ContextMenuView>
    </NativeTextTree>
);
