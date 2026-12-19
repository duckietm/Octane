import type { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { HandheldBackButton, HandheldCheckRow, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';

interface Option {
    code: string;
    name: string;
}

export interface HandheldTranslationSettingsViewProps {
    enabled: boolean;
    uiTextLanguage: string;
    incomingTargetLanguage: string;
    outgoingTargetLanguage: string;
    textLocales: Option[];
    languages: Option[];
    languagesLoading: boolean;
    textsLoading: boolean;
    incomingDetected: string;
    outgoingDetected: string;
    lastError: string;
    onEnabled: (enabled: boolean) => void;
    onUiTextLanguage: (code: string) => void;
    onIncoming: (code: string) => void;
    onOutgoing: (code: string) => void;
    onRefresh: () => void;
    onSettings: () => void;
    onClose: () => void;
}

/** A labelled drop-down of the page: the shared Select at a finger's height. */
const LanguageSelect: FC<{
    label: string;
    value: string;
    disabled: boolean;
    options: Option[];
    empty?: string;
    testId: string;
    onChange: (code: string) => void;
}> = ({ label, value, disabled, options, empty, testId, onChange }) => (
    <label className="octane-handheld-page__field" data-testid={testId}>
        <span>{label}</span>
        <Select className="octane-handheld-page__select" disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)}>
            {empty !== undefined && <option value="">{empty}</option>}
            {options.map((option) => (
                <option key={option.code} value={option.code}>
                    {option.name}
                </option>
            ))}
        </Select>
    </label>
);

/**
 * Chat translation on a phone, a page of the phone settings (HandheldLeftovers.css): the switch as a 48 px row, the
 * interface texts, incoming and outgoing languages as cards with finger-sized drop-downs, and the language list's
 * refresh. TranslationSettingsView keeps the store and the requests.
 */
export const HandheldTranslationSettingsView: FC<HandheldTranslationSettingsViewProps> = (props) => (
    <NativeTextTree>
        <HandheldSheetFrame
            className="octane-handheld-page octane-handheld-translation"
            icon="icon-me-settings"
            title="Google Translate"
            onClose={props.onClose}
        >
            <div className="octane-handheld-page__layout is-single">
                <div className="octane-handheld-page__detail" data-testid="translation-page">
                    <div className="octane-handheld-page__scroll">
                        <HandheldBackButton label={localizeWithFallback('widget.memenu.settings', 'Settings')} onClick={props.onSettings} />
                        <HandheldCheckRow
                            checked={props.enabled}
                            label={localizeWithFallback('octane.translation.enable_automatic_translation', 'Enable automatic translation')}
                            testId="translation-enabled"
                            onChange={props.onEnabled}
                        />
                        <div className="octane-handheld-page__note">
                            <span>
                                {localizeWithFallback(
                                    'octane.translation.when_enabled_chat_bubbles_always_show',
                                    'When enabled, chat bubbles always show two lines:'
                                )}{' '}
                                <strong>{localizeWithFallback('octane.translation.original', 'original:')}</strong>{' '}
                                {localizeWithFallback('octane.translation.and', 'and')}{' '}
                                <strong>{localizeWithFallback('octane.translation.translate', 'translate:')}</strong>.
                            </span>
                        </div>
                        <div className="octane-handheld-page__card">
                            <span className="octane-handheld-page__heading">
                                {localizeWithFallback('octane.translation.interface_texts', 'Interface texts')}
                            </span>
                            <LanguageSelect
                                disabled={props.textsLoading}
                                empty="Default (gamedata)"
                                label={localizeWithFallback('octane.translation.localized_text_pack', 'Localized text pack')}
                                options={props.textLocales}
                                testId="translation-texts"
                                value={props.uiTextLanguage}
                                onChange={props.onUiTextLanguage}
                            />
                        </div>
                        <div className="octane-handheld-page__card">
                            <span className="octane-handheld-page__heading">
                                {localizeWithFallback('octane.translation.incoming_messages', 'Incoming messages')}
                            </span>
                            <span className="octane-handheld-page__muted">
                                {localizeWithFallback(
                                    'octane.translation.detected_language',
                                    'Detected language (auto): %language%',
                                    ['language'],
                                    [props.incomingDetected]
                                )}
                            </span>
                            <LanguageSelect
                                disabled={props.languagesLoading || !props.languages.length}
                                label={localizeWithFallback('octane.translation.translate_into', 'Translate into')}
                                options={props.languages}
                                testId="translation-incoming"
                                value={props.incomingTargetLanguage}
                                onChange={props.onIncoming}
                            />
                        </div>
                        <div className="octane-handheld-page__card">
                            <span className="octane-handheld-page__heading">
                                {localizeWithFallback('octane.translation.outgoing_messages', 'Outgoing messages')}
                            </span>
                            <span className="octane-handheld-page__muted">
                                {localizeWithFallback(
                                    'octane.translation.detected_writing_language',
                                    'Detected writing language (auto): %language%',
                                    ['language'],
                                    [props.outgoingDetected]
                                )}
                            </span>
                            <LanguageSelect
                                disabled={props.languagesLoading || !props.languages.length}
                                label={localizeWithFallback('octane.translation.send_text_as', 'Send text as')}
                                options={props.languages}
                                testId="translation-outgoing"
                                value={props.outgoingTargetLanguage}
                                onChange={props.onOutgoing}
                            />
                        </div>
                        <div className="octane-handheld-translation__languages">
                            <span className="octane-handheld-page__muted">
                                {props.languagesLoading
                                    ? localizeWithFallback('octane.translation.loading_languages', 'Loading languages...')
                                    : `${props.languages.length} languages available`}
                            </span>
                            <HandheldPageButton testId="translation-refresh" onClick={props.onRefresh}>
                                Refresh
                            </HandheldPageButton>
                        </div>
                        {props.textsLoading && (
                            <div className="octane-handheld-page__note">
                                {localizeWithFallback('octane.translation.loading_localized_interface_texts', 'Loading localized interface texts...')}
                            </div>
                        )}
                        {props.lastError.length > 0 && (
                            <div className="octane-handheld-page__note is-error" role="alert">
                                {props.lastError}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </HandheldSheetFrame>
    </NativeTextTree>
);
