import { type CSSProperties, type FC, useState } from 'react';
import { getStickieMaxLength } from '../../../../../api/room/stickieText';
import { localizeWithFallback } from '../../../../../api/utils/localizeWithFallback';
import { BaseButton } from '../../../../../common/BaseButton';
import { HandheldFurniButton, HandheldFurniCard } from './HandheldFurniDialogParts';

export interface HandheldStickieViewProps {
    /** The note's colour as CSS (#rrggbb); ignored for a themed note. */
    color: string;
    /** The theme of a themed note (shakesp, dreams, ...): its picture is the paper and it has no colours. */
    themeName?: string | null;
    text: string;
    canModify: boolean;
    /** Whether the text may be changed, which rights in the room are enough for. */
    canWrite?: boolean;
    /** The colours the server knows (hex without #); none for a themed note. */
    colors: string[];
    onColor: (color: string) => void;
    onClose: () => void;
    /** Removes the note from the wall (red); none on a note that is still being written. */
    onTrash?: () => void;
    /**
     * `commit`: the text is saved when the field is left (a note on the wall, tapped to write); `live`: every key goes
     * to `onText` and closing posts the note (a new note from the spam wall).
     */
    mode: 'commit' | 'live';
    onText: (text: string) => void;
    /** The main button of a new note (posts it); none for a note on the wall. */
    doneLabel?: string;
}

/**
 * A post-it on a phone: the note itself as the card's paper, its text in a 16 px field, the colours as 44 px swatches
 * and a red delete. The stickie and spam-wall views keep their hook and hand the same handlers here.
 */
export const HandheldStickieView: FC<HandheldStickieViewProps> = (props) => {
    const { color, themeName = null, text, canModify, canWrite = canModify, colors, onColor, onClose, onTrash, mode, onText, doneLabel } = props;
    const [isEditing, setIsEditing] = useState(false);
    const editable = mode === 'live' || (canWrite && isEditing);
    const paperStyle = { '--octane-fd-stickie-color': color } as CSSProperties;

    return (
        <HandheldFurniCard
            actions={
                (onTrash && canModify) || doneLabel ? (
                    <>
                        {onTrash && canModify && (
                            <HandheldFurniButton tone="danger" onClick={onTrash}>
                                {localizeWithFallback('octane.handheld.furni_dialogs.stickie.delete', 'Delete')}
                            </HandheldFurniButton>
                        )}
                        {doneLabel && (
                            <HandheldFurniButton tone="primary" onClick={onClose}>
                                {doneLabel}
                            </HandheldFurniButton>
                        )}
                    </>
                ) : null
            }
            className="octane-handheld-fd-stickie"
            testId="handheld-stickie"
            title={localizeWithFallback('octane.handheld.furni_dialogs.stickie.title', 'Note')}
            onClose={onClose}
        >
            <div className={`octane-handheld-fd-stickie__paper${themeName ? ` is-themed stickie-${themeName}` : ''}`} style={paperStyle}>
                {editable ? (
                    <textarea
                        aria-label={localizeWithFallback('octane.handheld.furni_dialogs.stickie.title', 'Note')}
                        autoFocus={mode === 'commit'}
                        className="octane-handheld-fd-stickie__field"
                        maxLength={getStickieMaxLength()}
                        {...(mode === 'live'
                            ? { value: text, onChange: (event) => onText(event.target.value) }
                            : { defaultValue: text, onBlur: (event) => onText(event.target.value) })}
                    />
                ) : canWrite ? (
                    <BaseButton className="octane-handheld-fd-stickie__text is-editable" onClick={() => setIsEditing(true)}>
                        {text || localizeWithFallback('octane.handheld.furni_dialogs.stickie.write', 'Tap to write')}
                    </BaseButton>
                ) : (
                    <div className="octane-handheld-fd-stickie__text">{text}</div>
                )}
            </div>
            {canModify && !themeName && colors.length > 0 && (
                <div
                    className="octane-handheld-fd-stickie__colors"
                    role="group"
                    aria-label={localizeWithFallback('octane.handheld.furni_dialogs.stickie.colour', 'Colour')}
                >
                    {colors.map((swatch) => (
                        <BaseButton
                            key={swatch}
                            aria-label={`#${swatch}`}
                            className={`octane-handheld-fd-stickie__swatch${color.toLowerCase() === `#${swatch.toLowerCase()}` ? ' is-current' : ''}`}
                            style={{ backgroundColor: `#${swatch}` }}
                            onClick={() => onColor(swatch)}
                        />
                    ))}
                </div>
            )}
        </HandheldFurniCard>
    );
};
