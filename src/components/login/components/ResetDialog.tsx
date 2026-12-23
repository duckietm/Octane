import { type FC, useActionState, useCallback, useId, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { TurnstileWidget } from '../TurnstileWidget';
import { t } from '../utils/i18n';
import type { DialogSharedProps } from './LoginDialogShared';
import { LoginModal } from './LoginModal';

/** Choosing a new password from a reset link. */

export interface ResetDialogProps extends DialogSharedProps {
    onSubmit: (body: { newPassword: string; confirmPassword: string; turnstileToken: string }, onDialogReset: () => void) => Promise<void> | void;
}

export const ResetSubmitButton: FC = () => {
    const { pending } = useFormStatus();

    return (
        <NativeTextTree>
            <BaseButton type="submit" className="ok-button" disabled={pending}>
                {t('nitro.login.reset.save', 'Change password')}
            </BaseButton>
        </NativeTextTree>
    );
};

/** Opened from the link of a reset mail: the new password, twice. */
export const ResetDialog: FC<ResetDialogProps> = (props) => {
    const uid = useId();
    const { onCancel, onSubmit, error, info, turnstileEnabled, turnstileSiteKey } = props;
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [localError, setLocalError] = useState<string | null>(null);
    const [turnstileToken, setTurnstileToken] = useState('');
    const [resetSignal, setResetSignal] = useState(0);

    const resetWidget = useCallback(() => {
        setTurnstileToken('');
        setResetSignal((prev) => prev + 1);
    }, []);

    const resetAction = useCallback(
        async (_prev: null, formData: FormData): Promise<null> => {
            setLocalError(null);

            const password = String(formData.get('newPassword') || '');
            const confirmation = String(formData.get('confirmPassword') || '');

            if (password.length < 8) {
                setLocalError(t('nitro.login.error.password_short', 'Password must be at least 8 characters.'));
                return null;
            }

            if (password !== confirmation) {
                setLocalError(t('nitro.login.error.password_mismatch', 'The two passwords do not match.'));
                return null;
            }

            await onSubmit({ newPassword: password, confirmPassword: confirmation, turnstileToken }, resetWidget);
            return null;
        },
        [onSubmit, turnstileToken, resetWidget]
    );

    const [, submitResetAction] = useActionState<null, FormData>(resetAction, null);

    return (
        <NativeTextTree>
            <LoginModal
                title={t('nitro.login.reset.title', 'Choose a new password')}
                titleId="reset-dialog-title"
                closeLabel={t('generic.close', 'Close')}
                onClose={onCancel}
            >
                <form className="card-body octane-card-content-shell" action={submitResetAction} autoComplete="on">
                    <div className="field">
                        <label htmlFor={`${uid}-reset-new-password`}>{t('nitro.login.reset.new_password.label', 'New password')}</label>
                        <input
                            id={`${uid}-reset-new-password`}
                            name="newPassword"
                            type="password"
                            maxLength={256}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor={`${uid}-reset-confirm-password`}>{t('nitro.login.reset.confirm_password.label', 'Repeat new password')}</label>
                        <input
                            id={`${uid}-reset-confirm-password`}
                            name="confirmPassword"
                            type="password"
                            maxLength={256}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                    </div>
                    {turnstileEnabled && (
                        <TurnstileWidget
                            siteKey={turnstileSiteKey}
                            size="compact"
                            onToken={setTurnstileToken}
                            onExpire={() => setTurnstileToken('')}
                            onError={() => setTurnstileToken('')}
                            resetSignal={resetSignal}
                        />
                    )}
                    {(localError || error) && <div className="error-line">{localError || error}</div>}
                    {info && <div className="info-line">{info}</div>}
                    <div className="submit-row">
                        <ResetSubmitButton />
                    </div>
                </form>
            </LoginModal>
        </NativeTextTree>
    );
};
