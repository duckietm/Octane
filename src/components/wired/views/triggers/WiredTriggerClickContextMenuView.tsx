import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    type IWiredContextMenuOptionLike,
    readWiredContextMenuTriggerType,
    WIRED_CONTEXT_MENU_TYPE_FURNI,
    WIRED_CONTEXT_MENU_TYPE_USER,
    wiredContextMenuTriggerOptions
} from '../../../../api/wired/WiredContextMenu';
import furniSourceIcon from '../../../../assets/images/wired/var/icon_source_furni.png';
import userSourceIcon from '../../../../assets/images/wired/var/icon_source_user.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useWired } from '../../../../hooks';
import { WiredIcon } from '../WiredIcon';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

const UNCONFIGURED = -1;

const MENU_TYPES = [
    { value: WIRED_CONTEXT_MENU_TYPE_FURNI, icon: furniSourceIcon, key: 'wiredfurni.params.sourcetype.furni', fallback: 'Furni' },
    { value: WIRED_CONTEXT_MENU_TYPE_USER, icon: userSourceIcon, key: 'wiredfurni.params.sourcetype.users', fallback: 'User' }
];

/** The buttons the server offers (wired context 11), as a renderer that predates the getter would not have them. */
const offeredButtons = (trigger: unknown): IWiredContextMenuOptionLike[] =>
    (trigger as { contextMenuOptions?: IWiredContextMenuOptionLike[] | null } | null)?.contextMenuOptions ?? [];

/** The option of a button id in a menu type's list, or "not set". */
const optionOf = (options: IWiredContextMenuOptionLike[], buttonId: string) =>
    buttonId ? (options.find((option) => option.buttonId === buttonId)?.id ?? UNCONFIGURED) : UNCONFIGURED;

/**
 * Official wf_trg_click_context_menu (trigger 35, AIR USER_CLICKS_CONTEXT_MENU): fires when a user clicks the WIRED menu
 * button with the chosen id, in a user (unit) or furni menu. The dropdown lists the room's context menu items of that
 * menu type; switching the type keeps the button when the other list has it. Saves `[menuType]` and the button id.
 */
export const WiredTriggerClickContextMenuView: FC = () => {
    const { trigger = null, setIntParams = null, setStringParam = null } = useWired('trigger', 'setIntParams', 'setStringParam');
    const [menuType, setMenuType] = useState(WIRED_CONTEXT_MENU_TYPE_USER);
    const [selected, setSelected] = useState(UNCONFIGURED);

    const offered = offeredButtons(trigger);
    const options = wiredContextMenuTriggerOptions(offered, menuType);

    useEffect(() => {
        const nextType = readWiredContextMenuTriggerType(trigger?.intData);

        setMenuType(nextType);
        setSelected(optionOf(wiredContextMenuTriggerOptions(offeredButtons(trigger), nextType), trigger?.stringData ?? ''));
    }, [trigger]);

    const changeMenuType = (nextType: number) => {
        if (nextType === menuType) return;

        const buttonId = options.find((option) => option.id === selected)?.buttonId ?? '';

        setMenuType(nextType);
        setSelected(optionOf(wiredContextMenuTriggerOptions(offered, nextType), buttonId));
    };

    const save = () => {
        setIntParams([menuType]);
        setStringParam(options.find((option) => option.id === selected)?.buttonId ?? '');
    };

    return (
        <NativeTextTree>
            <WiredTriggerBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={save}>
                <div className="flex flex-col gap-2" data-testid="wired-click-context-menu">
                    <div className="octane-wired__give-var-heading">
                        <Text>{localizeWithFallback('wiredfurni.context_menu.item', 'Context menu item')}</Text>
                        <fieldset className="octane-wired__give-var-targets min-w-auto">
                            {MENU_TYPES.map((type) => (
                                <BaseButton
                                    key={type.value}
                                    aria-label={localizeWithFallback(type.key, type.fallback)}
                                    aria-pressed={menuType === type.value}
                                    className={`octane-wired__give-var-target ${menuType === type.value ? 'is-active' : ''}`}
                                    data-testid={`wired-click-context-menu-type-${type.value}`}
                                    onClick={() => changeMenuType(type.value)}
                                >
                                    <WiredIcon alt="" src={type.icon} />
                                </BaseButton>
                            ))}
                        </fieldset>
                    </div>
                    <div className="flex flex-col gap-1">
                        <Text bold>{localizeWithFallback('wiredfurni.context_menu.id', 'Button ID')}</Text>
                        <Select
                            aria-label={localizeWithFallback('wiredfurni.context_menu.choose', 'Choose a button ID')}
                            data-testid="wired-click-context-menu-button"
                            value={selected}
                            onChange={(event) => setSelected(parseInt(event.target.value, 10))}
                        >
                            <option value={UNCONFIGURED}>{localizeWithFallback('wiredfurni.context_menu.unconfigured', 'Not set')}</option>
                            {options.map((option) => (
                                <option key={option.id} value={option.id}>
                                    {option.buttonId}
                                </option>
                            ))}
                        </Select>
                    </div>
                </div>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
