import type { FC } from 'react';
import { FaChevronLeft, FaChevronRight, FaFlag, FaTrashAlt } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { HandheldFurniButton, HandheldFurniSheet } from './HandheldFurniWidgetParts';

export interface HandheldExternalImageViewProps {
    /** The photo to draw, or '' while it cannot be shown (no URL, or it failed to load). */
    photoUrl: string;
    onPhotoError: () => void;
    date: string;
    creatorName: string;
    caption: string;
    /** "2 / 5" when there is more than one photo to browse. */
    position: string;
    canBrowse: boolean;
    canRemove: boolean;
    onPrevious: () => void;
    onNext: () => void;
    onCreator: () => void;
    onReport: () => void;
    onRemove: () => void;
    onClose: () => void;
}

/**
 * A camera photo on the wall, on a phone: a sheet with the photo as large as the screen allows in its white mount, the
 * caption, the date, the photographer (to their profile) and browsing (when the wall has more photos) under it, beside
 * it on its side; report and remove (room owners) in the bar at the bottom, with the desktop's own handlers.
 */
export const HandheldExternalImageView: FC<HandheldExternalImageViewProps> = ({
    photoUrl,
    onPhotoError,
    date,
    creatorName,
    caption,
    position,
    canBrowse,
    canRemove,
    onPrevious,
    onNext,
    onCreator,
    onReport,
    onRemove,
    onClose
}) => {
    const previous = localizeWithFallback('octane.handheld.furni_widgets.previous', 'Previous');
    const next = localizeWithFallback('octane.handheld.furni_widgets.next', 'Next');
    const report = LocalizeText('help.report.photo.button');
    const remove = LocalizeText('inventory.remove.external_image_wallitem_delete');

    return (
        <NativeTextTree>
            <HandheldFurniSheet
                bar={
                    <>
                        <HandheldFurniButton onClick={onReport}>
                            <FaFlag aria-hidden="true" />
                            <span>{report}</span>
                        </HandheldFurniButton>
                        {canRemove && (
                            <HandheldFurniButton tone="danger" onClick={onRemove}>
                                <FaTrashAlt aria-hidden="true" />
                                <span>{remove}</span>
                            </HandheldFurniButton>
                        )}
                    </>
                }
                icon="icon-camera-small"
                sheet="photo"
                title={localizeWithFallback('octane.handheld.furni_widgets.photo', 'Photo')}
                uniqueKey="photo-viewer"
                onClose={onClose}
            >
                <div className="octane-handheld-fw-photo">
                    <figure className="octane-handheld-fw-photo__mount">
                        {photoUrl ? (
                            <img
                                key={photoUrl}
                                alt={caption}
                                className="octane-handheld-fw-photo__image"
                                draggable={false}
                                src={photoUrl}
                                onError={onPhotoError}
                            />
                        ) : (
                            <span aria-hidden="true" className="octane-handheld-fw-photo__missing" />
                        )}
                    </figure>
                    <div className="octane-handheld-fw-photo__info">
                        {caption && <p className="octane-handheld-fw-photo__caption">{caption}</p>}
                        <div className="octane-handheld-fw-photo__meta">
                            {date && <span className="octane-handheld-fw-sheet__hint">{date}</span>}
                            {creatorName && (
                                <BaseButton className="octane-handheld-fw-photo__creator" onClick={onCreator}>
                                    {creatorName}
                                </BaseButton>
                            )}
                        </div>
                        {canBrowse && (
                            <div className="octane-handheld-fw-photo__browse">
                                <HandheldFurniButton aria-label={previous} className="is-icon" onClick={onPrevious}>
                                    <FaChevronLeft aria-hidden="true" />
                                </HandheldFurniButton>
                                <span className="octane-handheld-fw-photo__position">{position}</span>
                                <HandheldFurniButton aria-label={next} className="is-icon" onClick={onNext}>
                                    <FaChevronRight aria-hidden="true" />
                                </HandheldFurniButton>
                            </div>
                        )}
                    </div>
                </div>
            </HandheldFurniSheet>
        </NativeTextTree>
    );
};
