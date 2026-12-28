import type { FC } from 'react';
import { type IReporterContact, LocalizeText, localizeWithFallback, REPORTER_CONTACT_MAX_LENGTH } from '../../../api';
import { Checkbox } from '../../../common/Checkbox';

interface ReporterContactFieldsProps {
    contact: IReporterContact;
    onChange: (contact: IReporterContact) => void;
    className: string;
    fieldClassName: string;
    checkClassName: string;
}

/** AIR's unlawful_message_content: the name and e-mail of who reports, and the tick that the report is honest. */
export const ReporterContactFields: FC<ReporterContactFieldsProps> = ({ contact, onChange, className, fieldClassName, checkClassName }) => {
    const nameLabel = localizeWithFallback('connection.login.name', 'Name');
    const emailLabel = localizeWithFallback('connection.login.email', 'Email');

    return (
        <>
            <div className={className}>
                <input
                    aria-label={nameLabel}
                    autoComplete="name"
                    className={fieldClassName}
                    maxLength={REPORTER_CONTACT_MAX_LENGTH}
                    placeholder={nameLabel}
                    type="text"
                    value={contact.name}
                    onChange={(event) => onChange({ ...contact, name: event.target.value })}
                />
                <input
                    aria-label={emailLabel}
                    autoComplete="email"
                    className={fieldClassName}
                    maxLength={REPORTER_CONTACT_MAX_LENGTH}
                    placeholder={emailLabel}
                    type="email"
                    value={contact.email}
                    onChange={(event) => onChange({ ...contact, email: event.target.value })}
                />
            </div>
            <label className={checkClassName}>
                <Checkbox checked={contact.confirmed} onCheckedChange={(confirmed) => onChange({ ...contact, confirmed })} />
                <span>{LocalizeText('help.cfh.unlawful_activity.confirm_label')}</span>
            </label>
        </>
    );
};
