import { GetRoomEngine, RoomControllerLevel, RoomObjectCategory, RoomObjectVariable } from '@octane/renderer';
import { FC, useState } from 'react';
import { formatCameraPhotoDate, GetAllowedCameraPhotoUrl, GetUserProfile, LocalizeText, ReportType } from '../../../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { DraggableWindow } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { getPhotoCreator, useFurnitureExternalImageWidget, useHelp, useNotificationActions, useRoom } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldExternalImageView } from './handheld/HandheldExternalImageView';

// Official stories_image_widget: the photo in a 1px black outline on a translucent panel, browse arrows
// either side, date and creator under it, and report / remove / close at the top right.
export const FurnitureExternalImageView: FC<{}> = (props) => {
    const {
        objectId = -1,
        currentPhotoIndex = -1,
        setCurrentPhotoIndex = null,
        currentPhotos = null,
        currentObjectIds = [],
        onClose = null
    } = useFurnitureExternalImageWidget();
    const { report = null } = useHelp('report');
    const { roomSession = null } = useRoom('roomSession');
    const { showConfirm = null } = useNotificationActions();
    const [failedUrl, setFailedUrl] = useState('');
    const isHandheld = useIsHandheld();

    if (objectId === -1 || currentPhotoIndex === -1) return null;

    const photo = currentPhotos?.[currentPhotoIndex] ?? null;

    if (!photo) return null;

    const photoObjectId = currentObjectIds[currentPhotoIndex] ?? objectId;
    const photoObject = roomSession ? GetRoomEngine().getRoomObject(roomSession.roomId, photoObjectId, RoomObjectCategory.WALL) : null;
    const creator = getPhotoCreator(
        photo,
        Number(photoObject?.model.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID) ?? 0),
        photoObject?.model.getValue<string>(RoomObjectVariable.FURNITURE_OWNER_NAME) ?? ''
    );
    const photoUrl = GetAllowedCameraPhotoUrl((photo.w ?? '').replace('_small.png', '.png'));
    const creationDate = formatCameraPhotoDate(photo.t);
    const caption = typeof photo.m === 'string' ? photo.m.trim() : '';
    const canBrowse = currentPhotos.length > 1;
    // Official: the remove button needs room owner rights (controller level 4) or more.
    const canRemove = !!roomSession && (roomSession.isRoomOwner || roomSession.controllerLevel >= RoomControllerLevel.ROOM_OWNER);

    const browse = (step: number) => setCurrentPhotoIndex((currentPhotoIndex + step + currentPhotos.length) % currentPhotos.length);

    // Official openReportImage: the photographer, the photo id and the wall item, not the reporter.
    const onReport = () =>
        report(ReportType.PHOTO, {
            extraData: photo.u !== undefined && photo.u !== null ? String(photo.u) : (photo.w ?? ''),
            roomId: roomSession?.roomId ?? 0,
            reportedUserId: creator.id,
            roomObjectId: photoObjectId
        });

    const onRemove = () => {
        if (!roomSession || !showConfirm) return;

        showConfirm(
            LocalizeText('inventory.remove.external_image_wallitem_body'),
            () => {
                GetRoomEngine().deleteRoomObject(photoObjectId, RoomObjectCategory.WALL);
                onClose();
            },
            null,
            LocalizeText('inventory.remove.external_image_wallitem_delete'),
            null,
            LocalizeText('inventory.remove.external_image_wallitem_header')
        );
    };

    if (isHandheld)
        return (
            <HandheldExternalImageView
                canBrowse={canBrowse}
                canRemove={canRemove}
                caption={caption}
                creatorName={creator.name}
                date={creationDate}
                photoUrl={photoUrl && photoUrl !== failedUrl ? photoUrl : ''}
                position={`${currentPhotoIndex + 1} / ${currentPhotos.length}`}
                onClose={onClose}
                onCreator={() => creator.id > 0 && GetUserProfile(creator.id)}
                onNext={() => browse(1)}
                onPhotoError={() => setFailedUrl(photoUrl)}
                onPrevious={() => browse(-1)}
                onRemove={onRemove}
                onReport={onReport}
            />
        );

    return (
        <NativeTextTree>
            <DraggableWindow
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                uniqueKey="photo-viewer"
                handleSelector=".octane-photo-viewer__panel"
            >
                <div className="octane-photo-viewer">
                    <div className="octane-photo-viewer__panel" />
                    <div className="octane-photo-viewer__photo">
                        {photoUrl && photoUrl !== failedUrl && (
                            <img key={photoUrl} alt="" src={photoUrl} draggable={false} onError={() => setFailedUrl(photoUrl)} />
                        )}
                    </div>
                    {canBrowse && (
                        <>
                            <BaseButton
                                type="button"
                                className="octane-photo-viewer__browse octane-photo-viewer__browse--previous"
                                onClick={() => browse(-1)}
                            />
                            <BaseButton type="button" className="octane-photo-viewer__browse octane-photo-viewer__browse--next" onClick={() => browse(1)} />
                        </>
                    )}
                    {creationDate && <span className="octane-photo-viewer__date">{creationDate}</span>}
                    {creator.name && (
                        <BaseButton type="button" className="octane-photo-viewer__creator" onClick={() => creator.id > 0 && GetUserProfile(creator.id)}>
                            {creator.name}
                        </BaseButton>
                    )}
                    {caption && (
                        <div className="octane-photo-viewer__caption" title={caption}>
                            {caption}
                        </div>
                    )}
                    <div className="octane-photo-viewer__buttons">
                        <Hint content={LocalizeText('help.report.photo.button')}>
                            <BaseButton
                                aria-label={LocalizeText('help.report.photo.button')}
                                type="button"
                                className="octane-photo-viewer__button octane-photo-viewer__button--report"
                                onClick={onReport}
                            />
                        </Hint>
                        {canRemove && (
                            <Hint content={LocalizeText('inventory.remove.external_image_wallitem_delete')}>
                                <BaseButton
                                    aria-label={LocalizeText('inventory.remove.external_image_wallitem_delete')}
                                    type="button"
                                    className="octane-photo-viewer__button octane-photo-viewer__button--remove"
                                    onClick={onRemove}
                                />
                            </Hint>
                        )}
                        <Hint content={LocalizeText('generic.close')}>
                            <BaseButton aria-label={LocalizeText('generic.close')} type="button" className="octane-photo-viewer__close" onClick={onClose} />
                        </Hint>
                    </div>
                </div>
            </DraggableWindow>
        </NativeTextTree>
    );
};
