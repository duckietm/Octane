import type { Triggerable } from '@octane/renderer';
import { type CSSProperties, type FC, type MouseEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { localizeWithFallback, RoomChatFormatter } from '../../../../api';
import {
    insertWiredText,
    WIRED_EDITOR_ALIGN_MARKER,
    WIRED_EDITOR_COLORS,
    type WiredEditorEdit,
    wrapWiredSelection
} from '../../../../api/wired/WiredMessageEditor';
import { DraggableWindowPosition, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Popover, PopoverContent, PopoverTrigger } from '../../../../common/FloatingPopover';
import { HtmlContent } from '../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { WiredPlaceholderInsert } from '../WiredPlaceholderInsert';

/** How the room would show the message: read when the pop-out draws its preview. */
export interface WiredMessagePreview {
    /** The chat bubble style. */
    styleId: number;
    /** -1 room setting, 0 wide, 1 normal, 2 thin. */
    bubbleWidth?: number;
    /** The name the bubble starts with; none for a message without a speaker. */
    username?: string;
}

export interface WiredMessageEditorProps {
    value: string;
    onChange: (value: string) => void;
    /** Brings a typed or pasted text within the field's limits (length, lines). */
    normalize?: (value: string) => string;
    /** What the counter of the pop-out shows: the characters (or bytes) used and allowed. */
    count: number;
    limit: number;
    trigger: Triggerable;
    preview?: WiredMessagePreview;
    disabled?: boolean;
    maxLength?: number;
    rows?: number;
    title?: string;
}

const PREVIEW_WIDTH_CLASS: Record<number, string> = {
    0: 'max-w-500',
    1: 'max-w-87.5',
    2: 'max-w-60'
};

const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * The message field of a wired box that talks, with the official message editor behind its pop-out button: a wide
 * window with bold, italic, underline, a colour palette, the align marker, the stack's placeholders, a counter and a
 * preview of the bubble. The field and the pop-out edit the same text.
 */
export const WiredMessageEditor: FC<WiredMessageEditorProps> = (props) => {
    const { value = '', onChange, normalize = null, count, limit, trigger, preview = null, disabled = false, maxLength, rows = 4, title } = props;
    const [isOpen, setIsOpen] = useState(false);
    const [isPaletteOpen, setIsPaletteOpen] = useState(false);
    const [colorIndicator, setColorIndicator] = useState(WIRED_EDITOR_COLORS[0].color);
    const editorRef = useRef<HTMLTextAreaElement>(null);
    const pendingSelection = useRef<[number, number] | null>(null);

    // The selection an action leaves behind is set once React has put the new text in the field.
    useLayoutEffect(() => {
        const editor = editorRef.current;
        const selection = pendingSelection.current;

        if (!editor || !selection) return;

        pendingSelection.current = null;
        editor.focus();
        editor.setSelectionRange(selection[0], selection[1]);
    }, [value]);

    const fits = (text: string) => (normalize ? normalize(text) === text : true) && (maxLength === undefined || text.length <= maxLength);

    const apply = (action: (text: string, start: number, end: number) => WiredEditorEdit | null) => {
        const editor = editorRef.current;

        if (!editor) return false;

        const edit = action(value, editor.selectionStart ?? value.length, editor.selectionEnd ?? value.length);

        if (!edit) {
            editor.focus();

            return false;
        }

        pendingSelection.current = [edit.selectionStart, edit.selectionEnd];
        onChange(edit.text);

        return true;
    };

    const applyTag = (tag: string) => apply((text, start, end) => wrapWiredSelection(text, start, end, tag, fits));
    const insert = (token: string) => apply((text, start, end) => insertWiredText(text, start, end, token, fits));
    const change = (text: string) => onChange(normalize ? normalize(text) : text);

    const previewHtml = useMemo(() => (isOpen && preview ? RoomChatFormatter(value, true) : ''), [isOpen, preview, value]);

    const formatButtons = [
        { tag: 'b', label: 'B', className: 'font-bold', key: 'wiredfurni.params.message_editor.bold.tooltip', fallback: 'Bold' },
        { tag: 'i', label: 'I', className: 'italic', key: 'wiredfurni.params.message_editor.italic.tooltip', fallback: 'Italic' },
        { tag: 'u', label: 'U', className: 'underline', key: 'wiredfurni.params.message_editor.underline.tooltip', fallback: 'Underline' }
    ];

    return (
        <>
            <div className="octane-wired-message-field">
                <textarea
                    className="form-control form-control-sm octane-wired__resizable-textarea"
                    disabled={disabled}
                    maxLength={maxLength}
                    rows={rows}
                    title={title}
                    value={value}
                    onChange={(event) => change(event.target.value)}
                />
                <Hint content={localizeWithFallback('wiredfurni.params.message_editor.open.tooltip', 'Open the message editor')}>
                    <BaseButton
                        aria-label={localizeWithFallback('wiredfurni.params.message_editor.open.tooltip', 'Open the message editor')}
                        className="octane-wired-message-field__popout"
                        disabled={disabled}
                        onClick={() => setIsOpen((open) => !open)}
                    >
                        <svg aria-hidden="true" height="11" viewBox="0 0 11 11" width="11">
                            <path d="M1 1h4v1H2v7h7V6h1v4H1zM6 1h4v4H9V2.7L5.6 6.1l-.7-.7L8.3 2H6z" fill="currentColor" />
                        </svg>
                    </BaseButton>
                </Hint>
            </div>
            {isOpen && !disabled && (
                <NativeTextTree>
                    <OctaneCardView
                        className="octane-wired-message-editor"
                        isResizable={false}
                        theme="primary-slim"
                        uniqueKey="wired-message-editor"
                        windowPosition={DraggableWindowPosition.CENTER}
                    >
                        <OctaneCardHeaderView
                            headerText={localizeWithFallback('wiredfurni.params.message_editor.title', 'Message editor')}
                            onCloseClick={() => setIsOpen(false)}
                        />
                        <OctaneCardContentView className="octane-wired-message-editor__content text-black" overflow="hidden">
                            <div className="octane-wired-message-editor__toolbar">
                                <div className="octane-wired-message-editor__group">
                                    {formatButtons.map((button) => (
                                        <Hint key={button.tag} content={localizeWithFallback(button.key, button.fallback)}>
                                            <BaseButton
                                                aria-label={localizeWithFallback(button.key, button.fallback)}
                                                className={`octane-wired-message-editor__button ${button.className}`}
                                                onClick={() => applyTag(button.tag)}
                                                onMouseDown={keepFocus}
                                            >
                                                {button.label}
                                            </BaseButton>
                                        </Hint>
                                    ))}
                                    <Popover open={isPaletteOpen} onOpenChange={setIsPaletteOpen}>
                                        <Hint content={localizeWithFallback('wiredfurni.params.message_editor.color.tooltip', 'Text colour')}>
                                            <PopoverTrigger
                                                aria-label={localizeWithFallback('wiredfurni.params.message_editor.color.tooltip', 'Text colour')}
                                                className="octane-wired-message-editor__button font-bold"
                                                style={{ color: colorIndicator }}
                                                onMouseDown={keepFocus}
                                            >
                                                A
                                            </PopoverTrigger>
                                        </Hint>
                                        <PopoverContent
                                            align="start"
                                            className="octane-wired-message-editor__palette"
                                            initialFocus={false}
                                            positionerClassName="z-1100"
                                            sideOffset={2}
                                        >
                                            {WIRED_EDITOR_COLORS.map((entry) => {
                                                const name = localizeWithFallback(
                                                    `wiredfurni.params.message_editor.color.${entry.tag}.tooltip`,
                                                    entry.fallback
                                                );

                                                return (
                                                    <Hint key={entry.tag} content={name}>
                                                        <BaseButton
                                                            aria-label={name}
                                                            className="octane-wired-message-editor__swatch"
                                                            style={{ backgroundColor: entry.color }}
                                                            onClick={() => {
                                                                setIsPaletteOpen(false);

                                                                if (applyTag(entry.tag)) setColorIndicator(entry.color);
                                                            }}
                                                            onMouseDown={keepFocus}
                                                        />
                                                    </Hint>
                                                );
                                            })}
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <div className="octane-wired-message-editor__group">
                                    <Hint
                                        className="max-w-60"
                                        content={localizeWithFallback(
                                            'wiredfurni.params.message_editor.align.tooltip',
                                            'Adds [a] as an align point. Text after matching points is lined up in columns.'
                                        )}
                                    >
                                        <BaseButton
                                            className="octane-wired-message-editor__button octane-wired-message-editor__button--text"
                                            onClick={() => insert(WIRED_EDITOR_ALIGN_MARKER)}
                                            onMouseDown={keepFocus}
                                        >
                                            {localizeWithFallback('wiredfurni.params.message_editor.align', 'Align')}
                                        </BaseButton>
                                    </Hint>
                                    <div className="octane-wired-message-editor__placeholders">
                                        <WiredPlaceholderInsert trigger={trigger} onInsert={insert} />
                                    </div>
                                </div>
                                <Text small className="octane-wired-message-editor__counter">{`${count}/${limit}`}</Text>
                            </div>
                            <textarea
                                ref={editorRef}
                                aria-label={localizeWithFallback('wiredfurni.params.message_editor.title', 'Message editor')}
                                className="form-control form-control-sm octane-wired-message-editor__text"
                                maxLength={maxLength}
                                value={value}
                                onChange={(event) => change(event.target.value)}
                            />
                            {preview && (
                                <div className="octane-wired-message-editor__preview">
                                    <Text small className="octane-wired-message-editor__preview-title">
                                        {localizeWithFallback('wiredfurni.params.message_editor.preview.title', 'Preview:')}
                                    </Text>
                                    <div className="octane-wired-message-editor__preview-area">
                                        <div
                                            className="bubble-container chat-text-size relative w-max select-none"
                                            style={{ '--chat-text-size': '12px' } as CSSProperties}
                                        >
                                            <div
                                                className={`chat-bubble bubble-${preview.styleId} type-0 ${PREVIEW_WIDTH_CLASS[preview.bubbleWidth ?? 1] ?? PREVIEW_WIDTH_CLASS[1]} relative z-1 wrap-break-word min-h-6.5`}
                                            >
                                                <div className="user-container flex items-center justify-center h-full max-h-6 overflow-hidden" />
                                                <div className="chat-content py-1.25 px-1.5 ml-6.75 leading-none min-h-6.25">
                                                    {!!preview.username && (
                                                        <span className="username font-bold mr-1 align-middle">{`${preview.username}:`}</span>
                                                    )}
                                                    <HtmlContent
                                                        html={previewHtml}
                                                        policy="formatted"
                                                        render={<span className="message [overflow-wrap:anywhere] break-words align-middle" />}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </OctaneCardContentView>
                    </OctaneCardView>
                </NativeTextTree>
            )}
        </>
    );
};
