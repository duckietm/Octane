import { type FC, Fragment, type ReactNode } from 'react';
import { localizeWithFallback } from '../../../../api';
import { LayoutBadgeImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { DraggableWindow } from '../../../../common/draggable-window';
import { HandheldSheetFrame, type HandheldSheetTab } from '../../../../common/handheld/HandheldSheetFrame';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { parseHtml } from '../GroupRichText';

/*
 * The building blocks of the phone group windows, in the Octane handheld look (HandheldGroups.css). They only draw:
 * every value and handler comes from the desktop view that owns the state and the packets.
 */

const ICON_PATHS: Record<string, string> = {
    back: 'M10 3 L5 8 L10 13',
    forward: 'M6 3 L11 8 L6 13',
    first: 'M12 3 L7 8 L12 13 M4 3 L4 13',
    last: 'M4 3 L9 8 L4 13 M12 3 L12 13',
    more: 'M3.5 8 L3.6 8 M8 8 L8.1 8 M12.5 8 L12.6 8',
    check: 'M3 8.5 L6.5 12 L13 4.5',
    home: 'M2.5 8 L8 3 L13.5 8 M4.5 6.5 V13 H11.5 V6.5',
    shop: 'M2.5 3 H4.5 L6 10.5 H12.5 L13.5 5.5 H5 M6.5 13 L6.6 13 M11.5 13 L11.6 13',
    groups: 'M5.5 7 A2 2 0 1 0 5.5 3 A2 2 0 1 0 5.5 7 M1.5 13 C1.5 10 3.5 8.5 5.5 8.5 C7.5 8.5 9.5 10 9.5 13 M11 7 A1.7 1.7 0 1 0 11 3.6 M11.5 8.6 C13.2 8.9 14.5 10.4 14.5 13',
    forum: 'M2.5 3.5 H13.5 V10.5 H8 L5 13 V10.5 H2.5 Z',
    settings:
        'M8 5.5 A2.5 2.5 0 1 0 8 10.5 A2.5 2.5 0 1 0 8 5.5 M8 1.5 V3 M8 13 V14.5 M1.5 8 H3 M13 8 H14.5 M3.4 3.4 L4.5 4.5 M11.5 11.5 L12.6 12.6 M3.4 12.6 L4.5 11.5 M11.5 4.5 L12.6 3.4',
    trash: 'M3 4.5 H13 M6.5 4.5 V3 H9.5 V4.5 M4.5 4.5 L5.2 13.5 H10.8 L11.5 4.5 M7 7 V11 M9 7 V11',
    profile: 'M8 8 A2.8 2.8 0 1 0 8 2.4 A2.8 2.8 0 1 0 8 8 M2.5 14 C2.5 10.8 5 9.3 8 9.3 C11 9.3 13.5 10.8 13.5 14',
    star: 'M8 2 L9.8 6 L14 6.3 L10.8 9.1 L11.8 13.5 L8 11.2 L4.2 13.5 L5.2 9.1 L2 6.3 L6.2 6 Z',
    unstar: 'M8 2 L9.8 6 L14 6.3 L10.8 9.1 L11.8 13.5 L8 11.2 L4.2 13.5 L5.2 9.1 L2 6.3 L6.2 6 Z M2.5 13.5 L13.5 2.5',
    block: 'M8 2.5 A5.5 5.5 0 1 0 8 13.5 A5.5 5.5 0 1 0 8 2.5 M4.1 4.1 L11.9 11.9',
    undo: 'M4 6 H10 A3.5 3.5 0 0 1 10 13 H6 M6.5 3.5 L4 6 L6.5 8.5',
    cross: 'M4 4 L12 12 M12 4 L4 12',
    plus: 'M8 3 V13 M3 8 H13',
    link: 'M6.5 9.5 L9.5 6.5 M7 4.5 L8.5 3 A2.5 2.5 0 0 1 13 7.5 L11.5 9 M9 11.5 L7.5 13 A2.5 2.5 0 0 1 3 8.5 L4.5 7'
};

export type GroupIconName = keyof typeof ICON_PATHS;

/** A small drawn picture: one stroke weight, the colour of the text around it. */
export const GroupIcon: FC<{ name: GroupIconName }> = ({ name }) => (
    <svg aria-hidden="true" className={`octane-handheld-groups__icon is-${name}`} viewBox="0 0 16 16">
        <path d={ICON_PATHS[name]} />
    </svg>
);

/** A text of the external texts with simple markup (<b>, <br>) as running text: bold where it says so, a line break where it breaks. */
export const HandheldGroupHtml: FC<{ html: string; className?: string }> = ({ html, className = '' }) => (
    <p className={`octane-handheld-groups__html ${className}`.trim()}>
        {parseHtml(html ?? '').map((run, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the runs are consecutive pieces of one text, and the same piece can repeat.
            <Fragment key={index}>{run.text === '\n' ? <br /> : run.bold ? <strong>{run.text}</strong> : run.text}</Fragment>
        ))}
    </p>
);

/** A group badge on a framed tile; `size` picks how big (the editor's preview is the big one). */
export const HandheldGroupBadge: FC<{ badgeCode: string; size?: 'm' | 'l' | 'xl'; isPreview?: boolean }> = ({ badgeCode, size = 'm', isPreview = false }) => (
    <span className="octane-handheld-groups__badge" data-size={size}>
        <LayoutBadgeImageView badgeCode={badgeCode} isGroup={true} isPreview={isPreview} scale={size === 'm' ? 1 : 2} />
    </span>
);

interface HandheldGroupSheetProps {
    uniqueKey: string;
    className?: string;
    title: string;
    icon?: string;
    tabs?: HandheldSheetTab[];
    activeTab?: string | null;
    tabsLabel?: string;
    onTab?: (id: string) => void;
    onClose: () => void;
    children?: ReactNode;
}

/** A group window on a phone: a full-screen sheet in the shared frame. */
export const HandheldGroupSheet: FC<HandheldGroupSheetProps> = (props) => {
    const { uniqueKey, className = '', title, icon = 'icon-group-member', tabs, activeTab = null, tabsLabel, onTab, onClose, children = null } = props;

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey={uniqueKey}>
                <HandheldSheetFrame
                    activeTab={activeTab}
                    className={`octane-handheld-groups ${className}`.trim()}
                    icon={icon}
                    tabs={tabs}
                    tabsLabel={tabsLabel}
                    title={title}
                    onClose={onClose}
                    onTab={onTab}
                >
                    {children}
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};

interface HandheldGroupPagerProps {
    pageIndex: number;
    pageCount: number;
    /** The page typed in the field, or null while nothing is typed. */
    pageDraft: string | null;
    onDraft: (value: string) => void;
    onSubmitDraft: () => void;
    onPage: (pageIndex: number) => void;
}

/**
 * The pages of the members list: first / previous, the page as a field one can type in, next / last, each a finger
 * wide. Back from the second page on, forward up to the one before the last, as the desktop's arrows.
 */
export const HandheldGroupPager: FC<HandheldGroupPagerProps> = ({ pageIndex, pageCount, pageDraft, onDraft, onSubmitDraft, onPage }) => {
    const total = Math.max(1, pageCount);
    const canGoBack = pageIndex > 0;
    const canGoForward = pageCount > 0 && pageIndex < pageCount - 1;

    return (
        <nav aria-label={localizeWithFallback('octane.handheld.groups.pages', 'Pages')} className="octane-handheld-groups__pager">
            <BaseButton
                aria-label={localizeWithFallback('octane.handheld.forum.page.first', 'First page')}
                className="octane-handheld-groups__pager-button"
                disabled={!canGoBack}
                onClick={() => onPage(0)}
            >
                <GroupIcon name="first" />
            </BaseButton>
            <BaseButton
                aria-label={localizeWithFallback('octane.handheld.forum.page.previous', 'Previous page')}
                className="octane-handheld-groups__pager-button"
                disabled={!canGoBack}
                onClick={() => onPage(pageIndex - 1)}
            >
                <GroupIcon name="back" />
            </BaseButton>
            <span className="octane-handheld-groups__pager-page">
                <NumberInput
                    aria-label={localizeWithFallback('octane.handheld.groups.page', 'Page')}
                    className="octane-handheld-groups__pager-input"
                    max={total}
                    min={1}
                    steppers={false}
                    value={pageDraft ?? pageIndex + 1}
                    onBlur={onSubmitDraft}
                    onChange={(event) => onDraft(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') onSubmitDraft();
                    }}
                />
                <span className="octane-handheld-groups__pager-total">{`/ ${total}`}</span>
            </span>
            <BaseButton
                aria-label={localizeWithFallback('octane.handheld.forum.page.next', 'Next page')}
                className="octane-handheld-groups__pager-button"
                disabled={!canGoForward}
                onClick={() => onPage(pageIndex + 1)}
            >
                <GroupIcon name="forward" />
            </BaseButton>
            <BaseButton
                aria-label={localizeWithFallback('octane.handheld.forum.page.last', 'Last page')}
                className="octane-handheld-groups__pager-button"
                disabled={!canGoForward}
                onClick={() => onPage(pageCount - 1)}
            >
                <GroupIcon name="last" />
            </BaseButton>
        </nav>
    );
};

/** A row of a list that leads somewhere or does something: an icon, its text, a chevron. */
export const HandheldGroupRow: FC<{ icon: GroupIconName; label: string; tone?: 'danger'; testId?: string; onClick: () => void }> = ({
    icon,
    label,
    tone,
    testId,
    onClick
}) => (
    <BaseButton className="octane-handheld-groups__row" data-testid={testId} data-tone={tone} onClick={onClick}>
        <span className="octane-handheld-groups__row-icon">
            <GroupIcon name={icon} />
        </span>
        <span className="octane-handheld-groups__row-label">{label}</span>
        <GroupIcon name="forward" />
    </BaseButton>
);
