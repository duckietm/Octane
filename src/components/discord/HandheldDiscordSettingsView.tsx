import type { FC, ReactNode } from 'react';
import { FaDiscord } from 'react-icons/fa';
import { HandheldCheckRow, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

export interface HandheldDiscordOption {
    key: string;
    label: string;
    hint: string;
    checked: boolean;
    disabled: boolean;
    onChange: (checked: boolean) => void;
}

export interface HandheldDiscordSettingsViewProps {
    title: string;
    header: string;
    subtitle: string;
    /** The presence as Discord would show it (the desktop's own preview). */
    preview: ReactNode;
    options: HandheldDiscordOption[];
    serversTitle: string;
    servers: { key: string; label: string; onOpen: () => void }[];
    onClose: () => void;
}

/**
 * The Discord settings on a phone (HandheldLeftovers.css): the presence preview, the four switches as 48 px rows that
 * grey out as the desktop's do, and the hotel's servers as 44 px links. DiscordSettingsView keeps the preferences.
 */
export const HandheldDiscordSettingsView: FC<HandheldDiscordSettingsViewProps> = ({
    title,
    header,
    subtitle,
    preview,
    options,
    serversTitle,
    servers,
    onClose
}) => (
    <NativeTextTree>
        <HandheldSheetFrame className="octane-handheld-page octane-handheld-discord" icon="icon-me-settings" title={title} onClose={onClose}>
            <div className="octane-handheld-page__layout is-single">
                <div className="octane-handheld-page__detail" data-testid="discord-page">
                    <div className="octane-handheld-page__scroll">
                        <div className="octane-handheld-discord__hero">
                            <span aria-hidden="true" className="octane-handheld-discord__mark">
                                <FaDiscord />
                            </span>
                            <span className="octane-handheld-page__row-text">
                                <span className="octane-handheld-page__row-title">{header}</span>
                                <span className="octane-handheld-discord__subtitle">{subtitle}</span>
                            </span>
                        </div>
                        {preview}
                        {options.map((option) => (
                            <HandheldCheckRow
                                key={option.key}
                                checked={option.checked}
                                disabled={option.disabled}
                                hint={option.hint}
                                label={option.label}
                                testId={`discord-option-${option.key}`}
                                onChange={option.onChange}
                            />
                        ))}
                        {servers.length > 0 && (
                            <>
                                <div className="octane-handheld-page__heading">{serversTitle}</div>
                                {servers.map((server) => (
                                    <HandheldPageButton
                                        key={server.key}
                                        className="octane-handheld-discord__server"
                                        testId={`discord-server-${server.key}`}
                                        onClick={server.onOpen}
                                    >
                                        <FaDiscord />
                                        <span>{server.label}</span>
                                    </HandheldPageButton>
                                ))}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </HandheldSheetFrame>
    </NativeTextTree>
);
