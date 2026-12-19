import type { FC } from 'react';
import { LocalizeText } from '../../../../api';
import welcomeImage from '../../../../assets/images/groups/native/group_welcome_info.png';
import vipIcon from '../../../../assets/images/groups/native/icon-vip-square.png';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { GroupIcon, HandheldGroupHtml } from './HandheldGroupParts';

/* The small group windows on a phone as centred cards: the same texts, the same buttons, the same links. */

export const HandheldGroupAlertCard: FC<{ title: string; message: string; onClose: () => void }> = ({ title, message, onClose }) => (
    <HandheldCenterCard
        actions={
            <BaseButton autoFocus className="octane-handheld-groups__button is-primary" onClick={onClose}>
                Ok
            </BaseButton>
        }
        className="octane-handheld-groups-card"
        testId="group-alert"
        title={title}
        onClose={onClose}
    >
        <p className="octane-handheld-groups__card-text">{message}</p>
    </HandheldCenterCard>
);

export const HandheldGroupCreatedCard: FC<{ onClose: () => void }> = ({ onClose }) => (
    <HandheldCenterCard
        actions={
            <BaseButton className="octane-handheld-groups__button is-primary" onClick={onClose}>
                {LocalizeText('group.created.ok')}
            </BaseButton>
        }
        className="octane-handheld-groups-card is-created"
        testId="group-created"
        title={LocalizeText('group.created.title')}
        onClose={onClose}
    >
        <img alt="" className="octane-handheld-groups__card-art" draggable={false} src={welcomeImage} />
        <HandheldGroupHtml html={LocalizeText('group.created.info')} />
    </HandheldCenterCard>
);

export const HandheldGroupHcRequiredCard: FC<{ onMoreInfo: () => void; onJoin: () => void; onClose: () => void }> = ({ onMoreInfo, onJoin, onClose }) => (
    <HandheldCenterCard
        actions={
            <BaseButton className="octane-handheld-groups__button is-primary" onClick={onJoin}>
                {LocalizeText('group.hcrequired.join')}
            </BaseButton>
        }
        className="octane-handheld-groups-card is-hc"
        icon={<img alt="" className="octane-handheld-groups__card-icon" draggable={false} src={vipIcon} />}
        testId="group-hc-required"
        title={LocalizeText('group.hcrequired.title')}
        onClose={onClose}
    >
        <HandheldGroupHtml html={LocalizeText('group.hcrequired.info.join')} />
        <BaseButton className="octane-handheld-groups__row-button" onClick={onMoreInfo}>
            <span>{LocalizeText('group.hcrequired.moreinfo')}</span>
            <GroupIcon name="forward" />
        </BaseButton>
    </HandheldCenterCard>
);
