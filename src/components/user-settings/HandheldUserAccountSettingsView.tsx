import type { FC, KeyboardEvent, ReactNode } from 'react';
import { FaCheckCircle, FaEnvelope, FaExclamationTriangle, FaEye, FaEyeSlash, FaIdBadge, FaInfoCircle, FaKey, FaShieldAlt } from 'react-icons/fa';
import { localizeWithFallback } from '../../api';
import { LayoutAvatarImageView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { HandheldActionBar, HandheldBackButton, HandheldChevron, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

export type HandheldAccountSection = 'password' | 'email' | 'username';

export interface HandheldAccountField {
    key: string;
    label: string;
    type: 'password' | 'email' | 'text';
    value: string;
    autoComplete: string;
    maxLength: number;
    placeholder?: string;
    inputMode?: 'email' | 'text';
    /** Shown / hidden, for a password field with an eye. */
    reveal?: { shown: boolean; onToggle: () => void };
    invalid?: boolean;
    /** The green tick at the field's end (a valid address, the same password twice). */
    ok?: boolean;
    hint?: string;
    /** The strength bar under a new password. */
    strength?: { score: number; label: string } | null;
    onChange: (value: string) => void;
}

export interface HandheldAccountForm {
    section: HandheldAccountSection;
    title: string;
    note: { tone: 'info' | 'warn'; text: string };
    fields: HandheldAccountField[];
    submitLabel: string;
    /** Renaming logs the player out, so its button is the warning one. */
    submitTone: 'primary' | 'danger';
    onSubmit: () => void;
}

export interface HandheldUserAccountSettingsViewProps {
    username: string;
    figure: string;
    /** The form open, or null for the menu. */
    form: HandheldAccountForm | null;
    feedback: { kind: 'error' | 'success'; message: string } | null;
    submitting: boolean;
    onOpen: (section: HandheldAccountSection) => void;
    /** Back from a form to the menu (clears the form, as the desktop's arrow and Cancel do). */
    onBack: () => void;
    /** Back from the menu to the phone settings this sheet is a page of. */
    onSettings: () => void;
    onClose: () => void;
}

const SECTIONS: { section: HandheldAccountSection; icon: ReactNode; tone: string; title: [string, string]; text: [string, string] }[] = [
    {
        section: 'password',
        icon: <FaKey />,
        tone: 'blue',
        title: ['usersettings.menu.password.title', 'Reset password'],
        text: ['usersettings.menu.password.desc', 'Change the password you use to log in.']
    },
    {
        section: 'email',
        icon: <FaEnvelope />,
        tone: 'deep',
        title: ['usersettings.menu.email.title', 'Change email'],
        text: ['usersettings.menu.email.desc', "Update your account's email address."]
    },
    {
        section: 'username',
        icon: <FaIdBadge />,
        tone: 'gold',
        title: ['usersettings.menu.username.title', 'Change username'],
        text: ['usersettings.menu.username.desc', "Pick a new name. You'll need to log in again."]
    }
];

const STRENGTH_TONES = ['', 'weak', 'fair', 'good', 'strong'];

const Field: FC<{ field: HandheldAccountField; disabled: boolean }> = ({ field, disabled }) => {
    const type = field.reveal ? (field.reveal.shown ? 'text' : 'password') : field.type;
    const hasEnd = !!field.reveal || field.ok;

    return (
        <label className="octane-handheld-page__field">
            <span>{field.label}</span>
            <span className="octane-handheld-page__input-wrap">
                <input
                    aria-invalid={field.invalid || undefined}
                    autoComplete={field.autoComplete}
                    className={`octane-handheld-page__input${hasEnd ? ' has-end' : ''}`}
                    data-testid={`account-field-${field.key}`}
                    disabled={disabled}
                    inputMode={field.inputMode}
                    maxLength={field.maxLength}
                    placeholder={field.placeholder}
                    spellCheck={field.type === 'text' ? false : undefined}
                    type={type}
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value)}
                />
                {field.reveal ? (
                    <BaseButton
                        aria-label={
                            field.reveal.shown
                                ? localizeWithFallback('usersettings.aria.hide_password', 'Hide password')
                                : localizeWithFallback('usersettings.aria.show_password', 'Show password')
                        }
                        className="octane-handheld-page__input-end"
                        type="button"
                        onClick={field.reveal.onToggle}
                    >
                        {field.reveal.shown ? <FaEyeSlash /> : <FaEye />}
                    </BaseButton>
                ) : (
                    field.ok && (
                        <span aria-hidden="true" className="octane-handheld-page__input-end is-ok">
                            <FaCheckCircle />
                        </span>
                    )
                )}
            </span>
            {field.strength && (
                <span className="octane-handheld-account__strength" data-score={field.strength.score} data-tone={STRENGTH_TONES[field.strength.score]}>
                    <span className="octane-handheld-account__strength-bar">
                        {[1, 2, 3, 4].map((step) => (
                            <span key={step} data-on={step <= field.strength.score} />
                        ))}
                    </span>
                    <span className="octane-handheld-page__field-hint">{field.strength.label}</span>
                </span>
            )}
            {field.hint && <span className="octane-handheld-page__field-hint">{field.hint}</span>}
        </label>
    );
};

/**
 * The account settings on a phone, a sheet in the look of the phone settings (HandheldLeftovers.css): the player at the
 * top, the three account actions as rows, and each form as a page with Back, 16 px fields with the eye at their end and
 * Save in the bottom bar. UserAccountSettingsView keeps the forms' state, the checks and the requests.
 */
export const HandheldUserAccountSettingsView: FC<HandheldUserAccountSettingsViewProps> = (props) => {
    const { username, figure, form, feedback, submitting, onOpen, onBack, onSettings, onClose } = props;

    return (
        <NativeTextTree>
            <HandheldSheetFrame
                className="octane-handheld-page octane-handheld-account"
                icon="icon-me-settings"
                title={localizeWithFallback('usersettings.title', 'User Settings')}
                onClose={onClose}
            >
                <div className="octane-handheld-page__layout is-single">
                    <div className="octane-handheld-page__detail" data-testid={form ? `account-page-${form.section}` : 'account-page-menu'}>
                        {/* biome-ignore lint/a11y/noStaticElementInteractions: the fields inside take the keys; the frame only hears their enter key, to send the form */}
                        <div
                            className="octane-handheld-page__scroll"
                            onKeyDown={
                                form
                                    ? (event: KeyboardEvent<HTMLDivElement>) => {
                                          if (event.key !== 'Enter') return;

                                          event.preventDefault();
                                          form.onSubmit();
                                      }
                                    : undefined
                            }
                        >
                            {form ? (
                                <HandheldBackButton disabled={submitting} onClick={onBack} />
                            ) : (
                                <HandheldBackButton label={localizeWithFallback('widget.memenu.settings', 'Settings')} onClick={onSettings} />
                            )}
                            <div className="octane-handheld-account__hero">
                                {figure && (
                                    <span className="octane-handheld-account__avatar">
                                        <LayoutAvatarImageView headOnly direction={2} figure={figure} />
                                    </span>
                                )}
                                <span className="octane-handheld-page__row-text">
                                    <span className="octane-handheld-account__label">{localizeWithFallback('usersettings.account.label', 'My account')}</span>
                                    <span className="octane-handheld-account__name">{username || localizeWithFallback('usersettings.guest', 'Guest')}</span>
                                    <span className="octane-handheld-account__label">
                                        {form ? form.title : localizeWithFallback('usersettings.subtitle', 'Manage your account and security')}
                                    </span>
                                </span>
                            </div>
                            {!form && (
                                <>
                                    <div className="octane-handheld-page__heading">{localizeWithFallback('usersettings.menu.section', 'Account')}</div>
                                    {SECTIONS.map((entry) => (
                                        <BaseButton
                                            key={entry.section}
                                            className="octane-handheld-page__row"
                                            data-testid={`account-open-${entry.section}`}
                                            type="button"
                                            onClick={() => onOpen(entry.section)}
                                        >
                                            <span className="octane-handheld-page__row-icon" data-tone={entry.tone}>
                                                {entry.icon}
                                            </span>
                                            <span className="octane-handheld-page__row-text">
                                                <span className="octane-handheld-page__row-title">{localizeWithFallback(entry.title[0], entry.title[1])}</span>
                                                <span className="octane-handheld-page__row-hint">{localizeWithFallback(entry.text[0], entry.text[1])}</span>
                                            </span>
                                            <HandheldChevron />
                                        </BaseButton>
                                    ))}
                                    <div className="octane-handheld-page__row" data-disabled="">
                                        <span className="octane-handheld-page__row-icon" data-tone="off">
                                            <FaShieldAlt />
                                        </span>
                                        <span className="octane-handheld-page__row-text">
                                            <span className="octane-handheld-page__row-title">
                                                {localizeWithFallback('usersettings.menu.soon.title', 'More coming soon')}
                                            </span>
                                            <span className="octane-handheld-page__row-hint">
                                                {localizeWithFallback('usersettings.menu.soon.desc', 'Two-factor authentication and more.')}
                                            </span>
                                        </span>
                                    </div>
                                </>
                            )}
                            {form && (
                                <>
                                    <div className={`octane-handheld-page__note${form.note.tone === 'warn' ? ' is-tip' : ''}`}>
                                        {form.note.tone === 'warn' ? <FaExclamationTriangle /> : <FaInfoCircle />}
                                        <span>{form.note.text}</span>
                                    </div>
                                    {form.fields.map((field) => (
                                        <Field key={field.key} disabled={submitting} field={field} />
                                    ))}
                                    {feedback && (
                                        <div
                                            className={`octane-handheld-page__note is-${feedback.kind}`}
                                            data-testid="account-feedback"
                                            role={feedback.kind === 'error' ? 'alert' : 'status'}
                                        >
                                            {feedback.kind === 'error' ? <FaExclamationTriangle /> : <FaCheckCircle />}
                                            <span>{feedback.message}</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                        {form && (
                            <HandheldActionBar>
                                <HandheldPageButton disabled={submitting} testId="account-cancel" onClick={onBack}>
                                    {localizeWithFallback('usersettings.btn.cancel', 'Cancel')}
                                </HandheldPageButton>
                                <HandheldPageButton disabled={submitting} testId="account-submit" tone={form.submitTone} onClick={form.onSubmit}>
                                    {form.submitLabel}
                                </HandheldPageButton>
                            </HandheldActionBar>
                        )}
                    </div>
                </div>
            </HandheldSheetFrame>
        </NativeTextTree>
    );
};
