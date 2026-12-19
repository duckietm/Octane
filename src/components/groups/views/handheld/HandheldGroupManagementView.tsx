import { type FC, type ReactNode, useState } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../api';
import creditIcon from '../../../../assets/images/groups/native/gcreate_icon_credit.png';
import headerBadge from '../../../../assets/images/groups/native/group_UI_badge.png';
import headerColors from '../../../../assets/images/groups/native/group_UI_colors.png';
import headerIdentity from '../../../../assets/images/groups/native/group_UI_identity.png';
import headerReady from '../../../../assets/images/groups/native/group_UI_ready.png';
import vipIcon from '../../../../assets/images/groups/native/icon-vip-square.png';
import { BaseButton } from '../../../../common/BaseButton';
import { type GroupAlert, GroupAlertContext, GroupNativeAlertView } from '../GroupNativeAlertView';
import { GroupIcon, HandheldGroupSheet } from './HandheldGroupParts';

const HEADER_IMAGES: Record<number, string> = { 1: headerIdentity, 2: headerBadge, 3: headerColors, 4: headerReady, 5: headerReady };

/** The four steps of a new group, in the creator's order. */
export const HANDHELD_GROUP_CREATE_STEPS = [1, 2, 3, 4];

interface HandheldGroupManagementViewProps {
    /** "create": the steps as a bar and Back / Next / Buy; "manage": the tabs as pills and Save. */
    mode: 'create' | 'manage';
    /** The step (create) or tab (manage) on screen. */
    current: number;
    caption: string;
    description: string;
    onClose: () => void;
    /** Manage: the tabs, in the desktop's order, and the change of tab (which saves the tab that is left). */
    tabs?: number[];
    onTab?: (tab: number) => void;
    /** Manage: saves the tab on screen, as leaving it would. */
    onSave?: () => void;
    /** Create: back a step (or cancel on the first), the next step, the purchase on the last. */
    onBack?: () => void;
    onNext?: () => void;
    onBuy?: () => void;
    purchaseCost?: number;
    /** Create, last step: shown when the user has no Habbo Club; opens the Club centre. */
    onGetVip?: () => void;
    children?: ReactNode;
}

/**
 * Creating or managing a group on a phone: one sheet in the Octane handheld look. The step or tab says what it is
 * about under the header (its picture, caption and description), its page scrolls, and the bar at the bottom holds
 * what the desktop's footer holds. GroupCreatorView / GroupManagerView keep the data and the packets; each tab view
 * hands its fields in through its own phone branch. The step views' plain alerts open as centred cards over it.
 */
export const HandheldGroupManagementView: FC<HandheldGroupManagementViewProps> = (props) => {
    const {
        mode,
        current,
        caption,
        description,
        onClose,
        tabs = [],
        onTab,
        onSave,
        onBack,
        onNext,
        onBuy,
        purchaseCost = 0,
        onGetVip,
        children = null
    } = props;
    const [alert, setAlert] = useState<GroupAlert>(null);
    const isCreate = mode === 'create';
    const isLastStep = isCreate && current === HANDHELD_GROUP_CREATE_STEPS.length;

    return (
        <GroupAlertContext.Provider value={setAlert}>
            <HandheldGroupSheet
                activeTab={isCreate ? null : String(current)}
                className={`octane-handheld-groups-manage is-${mode}`}
                tabs={isCreate ? undefined : tabs.map((tab) => ({ id: String(tab), label: LocalizeText(`group.edit.tab.${tab}`) }))}
                tabsLabel={localizeWithFallback('octane.handheld.groups.tabs', 'Group settings sections')}
                title={LocalizeText('group.window.title')}
                uniqueKey={isCreate ? 'group-creator' : 'group-manager'}
                onClose={onClose}
                onTab={(id) => onTab?.(Number(id))}
            >
                {isCreate && (
                    <ol aria-label={localizeWithFallback('octane.handheld.groups.steps', 'Steps')} className="octane-handheld-groups__steps">
                        {HANDHELD_GROUP_CREATE_STEPS.map((step) => (
                            <li
                                key={step}
                                aria-current={step === current ? 'step' : undefined}
                                className="octane-handheld-groups__step"
                                data-state={step < current ? 'done' : step === current ? 'current' : 'next'}
                            >
                                <span className="octane-handheld-groups__step-mark">{step < current ? <GroupIcon name="check" /> : step}</span>
                                <span className="octane-handheld-groups__step-label">{LocalizeText(`group.create.steplabel.${step}`)}</span>
                            </li>
                        ))}
                    </ol>
                )}
                <div className="octane-handheld-groups__page" data-step={current}>
                    <header className="octane-handheld-groups__intro">
                        <img alt="" className="octane-handheld-groups__intro-image" draggable={false} src={HEADER_IMAGES[current]} />
                        <div className="octane-handheld-groups__intro-text">
                            <h2 className="octane-handheld-groups__intro-title">{caption}</h2>
                            <p className="octane-handheld-groups__intro-description">{description}</p>
                        </div>
                    </header>
                    {children}
                </div>
                {isLastStep && onGetVip && (
                    <BaseButton className="octane-handheld-groups__vip" data-testid="group-vip" onClick={onGetVip}>
                        <img alt="" draggable={false} src={vipIcon} />
                        <span className="octane-handheld-groups__vip-text">
                            <strong>{LocalizeText('group.create.confirm.viprequired')}</strong>
                            <span>{LocalizeText('group.create.confirm.getvip')}</span>
                        </span>
                        <GroupIcon name="forward" />
                    </BaseButton>
                )}
                <footer className="octane-handheld-groups__bar">
                    {isCreate ? (
                        <>
                            <BaseButton className="octane-handheld-groups__button is-secondary" onClick={onBack}>
                                {LocalizeText(current === 1 ? 'generic.cancel' : 'group.create.previousstep')}
                            </BaseButton>
                            {isLastStep ? (
                                <BaseButton
                                    aria-label={`${LocalizeText('group.create.confirm.buy')}: ${purchaseCost}`}
                                    className="octane-handheld-groups__button is-primary is-buy"
                                    onClick={onBuy}
                                >
                                    <span>{LocalizeText('group.create.confirm.buy')}</span>
                                    <span className="octane-handheld-groups__price">
                                        <img alt="" draggable={false} src={creditIcon} />
                                        {purchaseCost}
                                    </span>
                                </BaseButton>
                            ) : (
                                <BaseButton className="octane-handheld-groups__button is-primary" onClick={onNext}>
                                    {LocalizeText('group.create.nextstep')}
                                </BaseButton>
                            )}
                        </>
                    ) : (
                        <>
                            <p className="octane-handheld-groups__bar-hint">
                                {localizeWithFallback('octane.handheld.groups.save_hint', 'Also saved when you switch tabs or close.')}
                            </p>
                            <BaseButton className="octane-handheld-groups__button is-primary" onClick={onSave}>
                                {localizeWithFallback('octane.handheld.groups.save', 'Save')}
                            </BaseButton>
                        </>
                    )}
                </footer>
            </HandheldGroupSheet>
            {alert && <GroupNativeAlertView alert={alert} onClose={() => setAlert(null)} />}
        </GroupAlertContext.Provider>
    );
};
