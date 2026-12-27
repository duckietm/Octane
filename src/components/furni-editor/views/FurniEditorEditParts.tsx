import { Autocomplete } from '@base-ui/react/autocomplete';
import { Dialog } from '@base-ui/react/dialog';
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CopyToClipboard, localizeWithFallback } from '../../../api';
import { Button, Flex, LayoutFurniIconImageView, LayoutFurniImageView, Text } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Hint } from '../../../common/Tooltip';
import type { FurniDetail } from '../../../hooks/furni-editor';
import { FIELD_LABELS, FIELD_TIPS } from './FurniEditorEditForm';

/** The furni editor's small parts: the interaction type picker, the furni preview, the confirm window, sections, tips and copyable values. */

export interface InteractionTypePickerProps {
    id: string;
    value: string;
    options: string[];
    className: string;
    onChange: (value: string) => void;
}

// A text field with a filtered list underneath: typing narrows the registered
// types, Enter takes the first match, Escape closes. The stored value is kept
// as typed even when nothing matches, so an unregistered type stays visible.
export const InteractionTypePicker: FC<InteractionTypePickerProps> = ({ id, value, options, className, onChange }) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState<string | null>(null);
    // The row the arrow keys / pointer put the highlight on; Enter takes it, else the first match.
    const highlighted = useRef<string | undefined>(undefined);
    const shown = query ?? value;
    const needle = shown.trim().toLowerCase();
    const matches = useMemo(() => {
        const list = needle ? options.filter((type) => type.toLowerCase().includes(needle)) : options;
        return list.slice(0, 12);
    }, [options, needle]);
    // '' is the "none" row: only offered while nothing is typed.
    const items = useMemo(() => (needle ? matches : ['', ...matches]), [matches, needle]);

    const pick = (type: string) => {
        onChange(type);
        setQuery(null);
        setOpen(false);
    };

    return (
        <NativeTextTree>
            <div className="relative">
                <Autocomplete.Root
                    filter={null}
                    items={items}
                    mode="list"
                    open={open}
                    value={shown}
                    onItemHighlighted={(item) => {
                        highlighted.current = item;
                    }}
                    onOpenChange={setOpen}
                    onValueChange={(next, details) => {
                        if (details.reason === 'item-press') {
                            pick(next);
                            return;
                        }

                        setQuery(next);
                        setOpen(true);
                    }}
                >
                    <Autocomplete.Input
                        id={id}
                        aria-label={FIELD_LABELS.interactionType}
                        className={`${className} font-mono pr-7`}
                        placeholder="none"
                        spellCheck={false}
                        onFocus={() => setOpen(true)}
                        onBlur={() => {
                            if (query !== null) onChange(query.trim());
                            setQuery(null);
                            setOpen(false);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && open && matches.length && highlighted.current === undefined) {
                                e.preventDefault();
                                pick(matches[0]);
                            } else if (e.key === 'Escape' && open) {
                                e.stopPropagation();
                                setQuery(null);
                                setOpen(false);
                            }
                        }}
                    />
                    <span aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none">
                        ▾
                    </span>
                    <Autocomplete.Portal>
                        <Autocomplete.Positioner align="start" className="octane-select-positioner" sideOffset={2}>
                            <Autocomplete.Popup className="w-(--anchor-width) max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-[#ffffff] shadow-lg text-[11px] font-mono py-0.5">
                                <Autocomplete.List>
                                    {(type: string) => (
                                        <Autocomplete.Item
                                            key={type || 'none'}
                                            className={`px-2 py-1 cursor-pointer data-highlighted:bg-slate-100 ${type === '' ? 'text-slate-400' : type === value ? 'text-primary font-semibold' : 'text-slate-700'}`}
                                            value={type}
                                        >
                                            {type === '' ? 'none (default behaviour)' : type}
                                        </Autocomplete.Item>
                                    )}
                                </Autocomplete.List>
                                <Autocomplete.Empty>
                                    <div className="px-2 py-1 text-amber-700">
                                        {localizeWithFallback('octane.furni_editor.no_registered_type_matches', 'No registered type matches')}
                                    </div>
                                </Autocomplete.Empty>
                            </Autocomplete.Popup>
                        </Autocomplete.Positioner>
                    </Autocomplete.Portal>
                </Autocomplete.Root>
            </div>
        </NativeTextTree>
    );
};

export interface FurniPreviewProps {
    item: FurniDetail;
    width: number;
    length: number;
    modes: number;
}

// Rendered through the room engine, so what shows here is what a room shows:
// rotation walks the four floor directions (two for wall items), the state
// stepper drives the visualization state the way a click in the room would,
// and the footprint grid draws width × length as stored in items_base.
export const FurniPreview: FC<FurniPreviewProps> = ({ item, width, length, modes }) => {
    const directions = item.type === 'i' ? [2, 4] : [0, 2, 4, 6];
    const [directionIndex, setDirectionIndex] = useState(1);
    const [state, setState] = useState(-1);
    const direction = directions[directionIndex % directions.length];
    const stateCount = Math.max(0, modes);
    const cols = Math.min(Math.max(width, 1), 8);
    const rows = Math.min(Math.max(length, 1), 8);
    const clipped = width > 8 || length > 8;

    useEffect(() => {
        setDirectionIndex(1);
        setState(-1);
    }, [item.id]);

    const nextState = () => setState((prev) => (stateCount === 0 ? -1 : prev + 1 >= stateCount ? -1 : prev + 1));

    return (
        <NativeTextTree>
            <div
                className="relative h-28 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center"
                data-testid="furni-editor-preview"
            >
                <LayoutFurniIconImageView productType={item.type} productClassId={item.spriteId} className="absolute opacity-20" />
                <LayoutFurniImageView productType={item.type} productClassId={item.spriteId} direction={direction} state={state} className="relative" />
                <div
                    className="absolute top-1 right-1 grid gap-px"
                    role="img"
                    style={{ gridTemplateColumns: `repeat(${cols}, 6px)` }}
                    aria-label={localizeWithFallback(
                        'octane.furni_editor.footprint_width_by_length',
                        'Footprint %width% by %length%',
                        ['width', 'length'],
                        [String(width), String(length)]
                    )}
                    title={`Footprint ${width}×${length}${clipped ? ' (clipped)' : ''}`}
                >
                    {Array.from({ length: cols * rows }, (_, i) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: the cells are positions of the footprint grid and carry nothing else.
                        <span key={i} className="h-1.5 w-1.5 bg-[#418db0] opacity-60" />
                    ))}
                </div>
                <span className="absolute bottom-1 right-1 text-[9px] font-mono text-slate-500">
                    {width}×{length}
                </span>
                <div className="absolute bottom-1 left-1 flex gap-1">
                    <Hint content={localizeWithFallback('octane.furni_editor.rotate', 'Rotate')}>
                        <BaseButton
                            type="button"
                            onClick={() => setDirectionIndex((prev) => prev + 1)}
                            aria-label={localizeWithFallback(
                                'octane.furni_editor.rotate_facing_direction',
                                'Rotate, facing %direction%',
                                ['direction'],
                                [String(direction)]
                            )}
                            className="inline-flex items-center gap-0.5 text-[9px] rounded-full border border-slate-200 bg-[#ffffff] px-1.5 py-px text-slate-600 hover:border-slate-300"
                        >
                            <span aria-hidden="true">⟳</span> {direction}
                        </BaseButton>
                    </Hint>
                    {stateCount > 1 && (
                        <Hint content={localizeWithFallback('octane.furni_editor.next_state', 'Next state')}>
                            <BaseButton
                                type="button"
                                onClick={nextState}
                                aria-label={`Next state, showing ${state < 0 ? 'base' : state + 1} of ${stateCount}`}
                                className="inline-flex items-center gap-0.5 text-[9px] rounded-full border border-slate-200 bg-[#ffffff] px-1.5 py-px text-slate-600 hover:border-slate-300"
                            >
                                <span aria-hidden="true">▸</span> {state < 0 ? 'base' : `${state + 1}/${stateCount}`}
                            </BaseButton>
                        </Hint>
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};

export interface ConfirmModalProps {
    title: string;
    confirmLabel: string;
    confirmVariant: 'success' | 'danger';
    onConfirm: () => void;
    onCancel: () => void;
    children: React.ReactNode;
}

export const ConfirmModal: FC<ConfirmModalProps> = ({ title, confirmLabel, confirmVariant, onConfirm, onCancel, children }) => {
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onCancel();
            }
        };

        window.addEventListener('keydown', handler, true);

        return () => window.removeEventListener('keydown', handler, true);
    }, [onCancel]);

    return (
        <NativeTextTree>
            <Dialog.Root
                open
                onOpenChange={(open) => {
                    if (!open) onCancel();
                }}
            >
                <Dialog.Portal>
                    <Dialog.Backdrop className="fixed inset-0 bg-[#00000080] z-60" />
                    <Dialog.Popup
                        aria-label={title}
                        className="fixed left-1/2 top-1/2 z-61 -translate-x-1/2 -translate-y-1/2 bg-[#ffffff] rounded-lg shadow-xl p-4 w-85"
                    >
                        <Text bold className="text-[14px] mb-2 block">
                            {title}
                        </Text>
                        <div className="mb-3">{children}</div>
                        <Flex gap={1} justifyContent="end">
                            <Button variant="secondary" onClick={onCancel}>
                                {localizeWithFallback('octane.furni_editor.cancel', 'Cancel')}
                            </Button>
                            <Button variant={confirmVariant} onClick={onConfirm}>
                                {confirmLabel}
                            </Button>
                        </Flex>
                    </Dialog.Popup>
                </Dialog.Portal>
            </Dialog.Root>
        </NativeTextTree>
    );
};

export interface SectionProps {
    title: string;
    children: React.ReactNode;
    defaultOpen?: boolean;
}

export const Section: FC<SectionProps> = ({ title, children, defaultOpen = true }) => {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <NativeTextTree>
            <div className="bg-[#ffffff] rounded-xl border border-slate-200 shadow-sm">
                <BaseButton
                    type="button"
                    className={`w-full flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-50 transition-colors rounded-t-xl ${open ? '' : 'rounded-b-xl'}`}
                    onClick={() => setOpen((p) => !p)}
                >
                    <Text className="octane-furni-editor__section-title text-[14px] font-bold text-black">{title}</Text>
                    <span
                        className="text-[11px] text-slate-400 transition-transform duration-200"
                        style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}
                    >
                        ▾
                    </span>
                </BaseButton>
                {open && <div className="px-3 pb-2.5 pt-0.5">{children}</div>}
            </div>
        </NativeTextTree>
    );
};

export const Tip: FC<{ field: string }> = ({ field }) => {
    const tip = FIELD_TIPS[field];
    const ref = useRef<HTMLSpanElement>(null);
    const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

    const show = useCallback(() => {
        const r = ref.current?.getBoundingClientRect();
        if (r) setPos({ left: r.left + r.width / 2, top: r.top - 6 });
    }, []);
    const hide = useCallback(() => setPos(null), []);

    if (!tip) return null;

    return (
        <NativeTextTree>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: a help mark beside a field's label: its bubble shows while the pointer is over it */}
            <span
                ref={ref}
                onMouseEnter={show}
                onMouseLeave={hide}
                className="ml-0.5 inline-flex w-3 h-3 rounded-full bg-[#418db0] text-white text-[8px] items-center justify-center cursor-help font-bold align-middle"
            >
                ?
                {pos &&
                    createPortal(
                        <span
                            style={{ position: 'fixed', left: pos.left, top: pos.top, transform: 'translate(-50%, -100%)', zIndex: 9999 }}
                            className="px-2 py-1 bg-[#333] text-white text-[10px] rounded w-44 whitespace-normal text-center leading-snug shadow-lg pointer-events-none"
                        >
                            {tip}
                        </span>,
                        document.body
                    )}
            </span>
        </NativeTextTree>
    );
};

export const CopyValue: FC<{ value: string | number; compact?: boolean }> = ({ value, compact = false }) => {
    const [copied, setCopied] = useState(false);

    const copy = useCallback(() => {
        void CopyToClipboard(String(value)).then((ok) => setCopied(ok));
    }, [value]);

    useEffect(() => {
        if (!copied) return;

        const handle = window.setTimeout(() => setCopied(false), 1000);

        return () => window.clearTimeout(handle);
    }, [copied]);

    return (
        <NativeTextTree>
            <Hint content={localizeWithFallback('octane.furni_editor.click_to_copy', 'Click to copy')}>
                <BaseButton
                    type="button"
                    onClick={copy}
                    className={`group relative cursor-pointer w-full text-left font-mono rounded-lg border transition ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-3 py-1.5 text-sm'} ${copied ? 'border-primary/50 bg-primary/5 text-primary' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100'}`}
                >
                    <span className={`block truncate ${compact ? 'pr-8' : 'pr-12'}`}>{String(value)}</span>
                    <span
                        className={`absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-semibold uppercase tracking-wide pointer-events-none ${copied ? 'text-primary' : 'text-slate-300 group-hover:text-slate-400'}`}
                    >
                        {copied ? 'copied!' : 'copy'}
                    </span>
                </BaseButton>
            </Hint>
        </NativeTextTree>
    );
};
