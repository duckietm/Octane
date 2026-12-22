import { type FC, useActionState, useCallback, useId, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { TurnstileWidget } from '../TurnstileWidget';
import { t } from '../utils/i18n';
import type { DialogSharedProps } from './LoginDialogShared';
import { LoginModal } from './LoginModal';

/** Asking for a password reset e-mail. */

export interface ForgotDialogProps extends DialogSharedProps {
    onSubmit: (body: { email: string; turnstileToken: string }, onDialogReset: () => void) => Promise<void> | void;
}

export const ForgotSubmitButton: FC = () => {
    const { pending } = useFormStatus();

    return (
        <NativeTextTree>
            <BaseButton type="submit" className="ok-button" disabled={pending}>
                {t('nitro.login.forgot.send', 'Send email')}
            </BaseButton>
        </NativeTextTree>
    );
};

export const ForgotDialog: FC<ForgotDialogProps> = (props) => {
    const uid = useId();
    const { onCancel, onSubmit, error, info, turnstileEnabled, turnstileSiteKey } = props;
    const [email, setEmail] = useState('');
    const [localError, setLocalError] = useState<string | null>(null);
    const [turnstileToken, setTurnstileToken] = useState('');
    const [resetSignal, setResetSignal] = useState(0);

    const resetWidget = useCallback(() => {
        setTurnstileToken('');
        setResetSignal((prev) => prev + 1);
    }, []);

    const forgotAction = useCallback(
        async (_prev: null, formData: FormData): Promise<null> => {
            setLocalError(null);

            const emailInput = String(formData.get('email') || '').trim();

            if (!emailInput) {
                setLocalError(t('nitro.login.error.missing_email', 'Please enter your email address.'));
                return null;
            }

            await onSubmit({ email: emailInput, turnstileToken }, resetWidget);
            return null;
        },
        [onSubmit, turnstileToken, resetWidget]
    );

    const [, submitForgotAction] = useActionState<null, FormData>(forgotAction, null);

    return (
        <NativeTextTree>
            <LoginModal
                title={t('nitro.login.forgot.title', 'Reset password')}
                titleId="forgot-dialog-title"
                closeLabel={t('generic.close', 'Close')}
                onClose={onCancel}
            >
                <form className="card-body octane-card-content-shell" action={submitForgotAction} autoComplete="on">
                    <div className="field">
                        <label htmlFor={`${uid}-forgot-email`}>{t('nitro.login.forgot.email.label', 'Email address')}</label>
                        <input
                            id={`${uid}-forgot-email`}
                            name="email"
                            type="email"
                            maxLength={120}
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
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
                        <ForgotSubmitButton />
                    </div>
                </form>
            </LoginModal>
        </NativeTextTree>
    );
};
