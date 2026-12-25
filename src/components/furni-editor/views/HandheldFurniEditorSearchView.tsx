import type { FC } from 'react';
import { localizeWithFallback } from '../../../api';
import {
    furniEditorFlaggedHint,
    furniEditorFlaggedLabel,
    furniEditorIdLabel,
    furniEditorSpriteLabel,
    furniEditorTotalLabel,
    furniEditorTypeLabel
} from '../../../api/furni-editor/FurniEditorSearchTexts';
import { LayoutFurniIconImageView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../common/ToggleButton';
import type { FurniItem } from '../../../hooks/furni-editor';

export type HandheldFurniSortField = 'id' | 'spriteId' | 'itemName' | 'publicName' | 'type' | 'interactionType';

export interface HandheldFurniEditorSearchViewProps {
    query: string;
    typeFilter: string;
    sortField: HandheldFurniSortField;
    sortDir: 'asc' | 'desc';
    /** The desktop table's columns, in order: each one is a sort chip here. */
    sortFields: { field: HandheldFurniSortField; label: string }[];
    rows: { item: FurniItem; note: string | null }[];
    /** Furni on this page at all (before the "to check" filter). */
    itemCount: number;
    flaggedCount: number;
    onlyFlagged: boolean;
    total: number;
    from: number;
    to: number;
    loading: boolean;
    page: number;
    totalPages: number;
    pageInput: string;
    onQuery: (query: string) => void;
    onType: (type: string) => void;
    onSort: (field: HandheldFurniSortField) => void;
    onToggleFlagged: () => void;
    onPageInput: (text: string) => void;
    onGoTo: (page: number) => void;
    onSelect: (id: number) => void;
}

const TYPE_KEYS = ['', 's', 'i'];

const PagerStep: FC<{ label: string; disabled: boolean; path: string; testId: string; onClick: () => void }> = ({ label, disabled, path, testId, onClick }) => (
    <BaseButton aria-label={label} className="octane-handheld-staff__page-step" data-testid={testId} disabled={disabled} type="button" onClick={onClick}>
        <svg aria-hidden="true" viewBox="0 0 16 16">
            <path d={path} />
        </svg>
    </BaseButton>
);

/**
 * The furni search on a phone (HandheldStaffTools.css): a 16 px search field, the Floor / Wall chips, the desktop's
 * columns as sort chips (a second tap turns the order around, as a second click on a column head does), the furni as
 * finger-sized cards that open the editor, and the pager. Every query, filter and page is FurniEditorSearchView's own.
 */
export const HandheldFurniEditorSearchView: FC<HandheldFurniEditorSearchViewProps> = (props) => {
    const {
        query,
        typeFilter,
        sortField,
        sortDir,
        sortFields,
        rows,
        itemCount,
        flaggedCount,
        onlyFlagged,
        total,
        from,
        to,
        loading,
        page,
        totalPages,
        pageInput
    } = props;
    const searchLabel = localizeWithFallback('octane.furni_editor.search_by_id_name_or_sprite', 'Search by ID, name or sprite ID…');

    return (
        <NativeTextTree>
            <div className="octane-handheld-staff-furni__search">
                <div className="octane-handheld-staff-furni__filters">
                    <div className="octane-handheld-staff__search">
                        <input
                            aria-label={searchLabel}
                            className="octane-handheld-staff__input"
                            placeholder={searchLabel}
                            type="search"
                            value={query}
                            onChange={(event) => props.onQuery(event.target.value)}
                        />
                        {query && (
                            <BaseButton
                                aria-label={localizeWithFallback('generic.clear', 'Clear')}
                                className="octane-handheld-staff__clear"
                                type="button"
                                onClick={() => props.onQuery('')}
                            >
                                <svg aria-hidden="true" viewBox="0 0 16 16">
                                    <path d="M4 4 L12 12 M12 4 L4 12" />
                                </svg>
                            </BaseButton>
                        )}
                    </div>
                    <fieldset className="octane-handheld-staff__chips min-w-auto" aria-label={localizeWithFallback('octane.furni_editor.type', 'Type')}>
                        {TYPE_KEYS.map((type) => (
                            <ToggleButton
                                key={type || 'all'}
                                className="octane-handheld-staff__chip"
                                data-testid={`furni-type-${type || 'all'}`}
                                pressed={typeFilter === type}
                                onClick={() => props.onType(type)}
                            >
                                {furniEditorTypeLabel(type)}
                            </ToggleButton>
                        ))}
                    </fieldset>
                    <fieldset
                        className="octane-handheld-staff__chips is-scroll min-w-auto"
                        aria-label={localizeWithFallback('octane.furni_editor.sort', 'Sort')}
                    >
                        {sortFields.map((column) => {
                            const active = column.field === sortField;

                            return (
                                <ToggleButton
                                    key={column.field}
                                    className="octane-handheld-staff__chip"
                                    data-testid={`furni-sort-${column.field}`}
                                    pressed={active}
                                    onClick={() => props.onSort(column.field)}
                                >
                                    {column.label}
                                    {active && <span aria-hidden="true">{sortDir === 'asc' ? ' ▲' : ' ▼'}</span>}
                                </ToggleButton>
                            );
                        })}
                    </fieldset>
                    <div className="octane-handheld-staff-furni__count">
                        <span role="status">
                            {total > 0
                                ? localizeWithFallback(
                                      'octane.furni_editor.showing_from_to_of_total',
                                      'Showing %from%–%to% of %total%',
                                      ['from', 'to', 'total'],
                                      [String(from), String(to), total.toLocaleString()]
                                  )
                                : loading
                                  ? localizeWithFallback('octane.furni_editor.searching', 'Searching…')
                                  : localizeWithFallback('octane.furni_editor.no_results', 'No results')}
                        </span>
                        {flaggedCount > 0 && (
                            <ToggleButton
                                className="octane-handheld-staff__chip is-warn"
                                data-testid="furni-only-flagged"
                                pressed={onlyFlagged}
                                onClick={props.onToggleFlagged}
                            >
                                {furniEditorFlaggedLabel(flaggedCount)}
                            </ToggleButton>
                        )}
                        {flaggedCount > 0 && <span className="octane-handheld-staff__hint">{furniEditorFlaggedHint()}</span>}
                    </div>
                </div>
                <ul className="octane-handheld-staff__cards">
                    {rows.map(({ item, note }) => (
                        <li key={item.id}>
                            <BaseButton
                                className="octane-handheld-staff-furni__row"
                                data-testid="furni-row"
                                type="button"
                                onClick={() => props.onSelect(item.id)}
                            >
                                <span className="octane-handheld-staff-furni__icon">
                                    <LayoutFurniIconImageView productClassId={item.spriteId} productType={item.type} />
                                </span>
                                <span className="octane-handheld-staff-furni__text">
                                    <span className="octane-handheld-staff-furni__name">
                                        {note && <span aria-label={note} className="octane-handheld-staff-furni__dot" role="img" />}
                                        {item.itemName}
                                    </span>
                                    <span className="octane-handheld-staff-furni__public">{item.publicName || '—'}</span>
                                    <span className="octane-handheld-staff-furni__meta">
                                        <span>{furniEditorIdLabel(item.id)}</span>
                                        <span>{furniEditorSpriteLabel(item.spriteId)}</span>
                                        <span className="octane-handheld-staff-furni__badge" data-type={item.type}>
                                            {furniEditorTypeLabel(item.type === 's' ? 's' : 'i')}
                                        </span>
                                        {item.interactionType && <code className="octane-handheld-staff-furni__interaction">{item.interactionType}</code>}
                                    </span>
                                    {note && <span className="octane-handheld-staff-furni__note">{note}</span>}
                                </span>
                            </BaseButton>
                        </li>
                    ))}
                </ul>
                {itemCount === 0 && !loading && (
                    <div className="octane-handheld-staff__empty">
                        <strong>{localizeWithFallback('octane.furni_editor.no_furni_found', 'No furni found')}</strong>
                        <span>{localizeWithFallback('octane.furni_editor.try_a_different_search_or_filter', 'Try a different search or filter')}</span>
                    </div>
                )}
                <div className="octane-handheld-staff__pager" data-testid="furni-pager">
                    <PagerStep
                        disabled={page <= 1}
                        label={localizeWithFallback('octane.furni_editor.first', 'First')}
                        path="M8 3 L3 8 L8 13 M13 3 L8 8 L13 13"
                        testId="furni-page-first"
                        onClick={() => props.onGoTo(1)}
                    />
                    <PagerStep
                        disabled={page <= 1}
                        label={localizeWithFallback('octane.furni_editor.previous', 'Previous')}
                        path="M10 3 L5 8 L10 13"
                        testId="furni-page-previous"
                        onClick={() => props.onGoTo(page - 1)}
                    />
                    <span className="octane-handheld-staff__page-line">
                        <input
                            aria-label={localizeWithFallback('octane.furni_editor.page', 'Page')}
                            className="octane-handheld-staff__page-input"
                            inputMode="numeric"
                            type="text"
                            value={pageInput}
                            onChange={(event) => props.onPageInput(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') props.onGoTo(Number(pageInput));
                            }}
                        />
                        <span>/ {totalPages.toLocaleString()}</span>
                    </span>
                    <PagerStep
                        disabled={page >= totalPages}
                        label={localizeWithFallback('octane.furni_editor.next', 'Next')}
                        path="M6 3 L11 8 L6 13"
                        testId="furni-page-next"
                        onClick={() => props.onGoTo(page + 1)}
                    />
                    <PagerStep
                        disabled={page >= totalPages}
                        label={localizeWithFallback('octane.furni_editor.last', 'Last')}
                        path="M3 3 L8 8 L3 13 M8 3 L13 8 L8 13"
                        testId="furni-page-last"
                        onClick={() => props.onGoTo(totalPages)}
                    />
                </div>
                <div className="octane-handheld-staff-furni__total">{furniEditorTotalLabel(total)}</div>
            </div>
        </NativeTextTree>
    );
};
