import { FC } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../api';
import { Button, DraggableWindow, LayoutAvatarImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { useFurnitureFriendFurniWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsBAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldFriendFurniConfirmView, HandheldFriendFurniEngravingView } from './handheld/HandheldFurniBoxViews';

const formatEngravingDate = (value: string) => {
    if (!value) return value;

    const parts = value.split(/[-/.]/).map((part) => parseInt(part, 10));

    if (parts.length !== 3 || parts.some(Number.isNaN)) return value;

    const [day, month, year] = parts;

    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
};

const getEngravingCaption = (type: number) => {
    switch (type) {
        case 3:
            return LocalizeText('wildwest.engraving.caption');
        case 4:
            return LocalizeText('habboween.engraving.caption');
        default:
            return LocalizeText('lovelock.engraving.caption');
    }
};

export const FurnitureFriendFurniView: FC<{}> = (props) => {
    const {
        objectId = -1,
        type = 0,
        stage = 0,
        partnerConfirmed = false,
        usernames = [],
        figures = [],
        date = null,
        onClose = null,
        cancelLock = null,
        respond = null
    } = useFurnitureFriendFurniWidget();
    const isHandheld = useIsHandheld();

    if (objectId === -1) return null;

    if (stage > 0) {
        const lockStage = partnerConfirmed ? 2 : stage;

        if (isHandheld) {
            return (
                <HandheldFriendFurniConfirmView
                    lockStage={lockStage}
                    otherLocked={stage === 2 || partnerConfirmed}
                    onCancel={() => (cancelLock ?? onClose)()}
                    onConfirm={() => respond(true)}
                />
            );
        }

        return (
            <NativeTextTree>
                <OctaneCardView
                    handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                    handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                    className="octane-engraving-lock octane-furni-lock-confirm"
                    theme="primary-slim"
                >
                    <OctaneCardHeaderView headerText={LocalizeText('friend.furniture.confirm.lock.caption')} onCloseClick={cancelLock ?? onClose} />
                    <OctaneCardContentView>
                        <h5 className="octane-furni-lock-confirm__subtitle text-black text-center font-bold mt-2 mb-2">
                            {LocalizeText('friend.furniture.confirm.lock.subtitle')}
                        </h5>
                        <div className="flex justify-center mb-2">
                            <div className={`engraving-lock-stage-${lockStage}`} />
                        </div>
                        {(stage === 2 || partnerConfirmed) && (
                            <div className="octane-furni-lock-confirm__message text-black text-center mb-2">
                                {LocalizeText('friend.furniture.confirm.lock.other.locked')}
                            </div>
                        )}
                        <div className="flex gap-1">
                            <Button fullWidth onClick={() => (cancelLock ?? onClose)()}>
                                {LocalizeText('friend.furniture.confirm.lock.button.cancel')}
                            </Button>
                            <Button fullWidth variant="success" onClick={() => respond(true)}>
                                {LocalizeText('friend.furniture.confirm.lock.button.confirm')}
                            </Button>
                        </div>
                    </OctaneCardContentView>
                </OctaneCardView>
            </NativeTextTree>
        );
    }

    if (usernames.length > 0) {
        const engravingTypeClass = type === 3 || type === 4 ? `engraving-lock-${type}` : '';

        if (isHandheld) {
            return (
                <HandheldFriendFurniEngravingView
                    caption={getEngravingCaption(type)}
                    date={formatEngravingDate(date)}
                    figures={figures}
                    type={type}
                    usernames={usernames}
                    onClose={onClose}
                />
            );
        }

        return (
            <NativeTextTree>
                <DraggableWindow
                    handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                    handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                    handleSelector=".octane-engraving-lock-view"
                >
                    <div className={`octane-engraving-lock-view octane-furni-lovelock ${engravingTypeClass}`.trim()}>
                        <BaseButton
                            type="button"
                            className="engraving-lock-close"
                            onClick={onClose}
                            aria-label={localizeWithFallback('octane.room.close', 'Close')}
                        />
                        <div className="engraving-lock-avatar engraving-lock-avatar--left">
                            <LayoutAvatarImageView direction={2} figure={figures[0]} />
                        </div>
                        <div className="engraving-lock-avatar engraving-lock-avatar--right">
                            <LayoutAvatarImageView direction={4} figure={figures[1]} />
                        </div>
                        <div className="engraving-lock-header">{getEngravingCaption(type)}</div>
                        <div className="engraving-lock-date">{formatEngravingDate(date)}</div>
                        <div className="engraving-lock-name engraving-lock-name--left">{usernames[0]}</div>
                        <div className="engraving-lock-name engraving-lock-name--right">{usernames[1]}</div>
                    </div>
                </DraggableWindow>
            </NativeTextTree>
        );
    }

    return null;
};
