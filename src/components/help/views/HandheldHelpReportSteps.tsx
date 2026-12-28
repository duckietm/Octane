import type { FC, ReactNode } from 'react';
import { type IReporterContact, LocalizeText, localizeWithFallback } from '../../../api';
import { isSendableReportMessage, REPORT_MESSAGE_MAX_LENGTH } from '../../../api/help/ReportMessage';
import { BaseButton } from '../../../common/BaseButton';
import { Checkbox } from '../../../common/Checkbox';
import { LayoutAvatarImageView } from '../../../common/layout/LayoutAvatarImageView';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Radio } from '../../../common/Radio';
import { ToggleButton } from '../../../common/ToggleButton';
import { HandheldHelpButton, HandheldHelpChevron, HandheldHelpPage } from '../HandheldHelpParts';
import { ReporterContactFields } from './ReporterContactFields';

/** A head in a round frame, as the user rows show it. */
const Head: FC<{ figure: string }> = ({ figure }) => (
    <span className="octane-handheld-help__head">
        <LayoutAvatarImageView headOnly compactHead compactHeadPadding={0} compactHeadSize={30} direction={2} figure={figure ?? ''} />
    </span>
);

/** Back and the step's main action, in the bar at the bottom. */
const StepBar: FC<{ onBack: () => void; backDisabled?: boolean; onNext: () => void; nextDisabled: boolean; nextLabel: string; nextExtra?: ReactNode }> = ({
    onBack,
    backDisabled = false,
    onNext,
    nextDisabled,
    nextLabel,
    nextExtra = null
}) => (
    <>
        <HandheldHelpButton disabled={backDisabled} tone="secondary" onClick={onBack}>
            {LocalizeText('generic.back')}
        </HandheldHelpButton>
        <HandheldHelpButton className="is-wide" data-testid="help-step-next" disabled={nextDisabled} tone="primary" onClick={onNext}>
            <span>{nextLabel}</span>
            {nextExtra}
        </HandheldHelpButton>
    </>
);

export interface HandheldReportUser {
    id: number;
    username: string;
    look: string;
}

interface HandheldSelectReportedUserViewProps {
    title: string;
    lead: string | null;
    users: HandheldReportUser[];
    selectedUserId: number;
    submitLabel: string;
    onSelect: (userId: number) => void;
    onBack: () => void;
    onSubmit: () => void;
}

/** Who is it: the users of the chat as finger-sized rows, one of them picked (a second tap lets go of it). */
export const HandheldSelectReportedUserView: FC<HandheldSelectReportedUserViewProps> = ({
    title,
    lead,
    users,
    selectedUserId,
    submitLabel,
    onSelect,
    onBack,
    onSubmit
}) => (
    <NativeTextTree>
        <HandheldHelpPage
            actions={<StepBar nextDisabled={selectedUserId <= 0} nextLabel={submitLabel} onBack={onBack} onNext={onSubmit} />}
            lead={lead}
            testId="help-report-user"
            title={title}
        >
            {users.length === 0 && <p className="octane-handheld-help__empty">{LocalizeText('report.user.error.nolist')}</p>}
            {users.length > 0 && (
                <div className="octane-handheld-help__card is-list">
                    {users.map((user) => (
                        <ToggleButton
                            key={user.id}
                            className="octane-handheld-help__user"
                            data-testid={`help-user-${user.id}`}
                            pressed={selectedUserId === user.id}
                            onClick={() => onSelect(user.id)}
                        >
                            <Head figure={user.look} />
                            <span className="octane-handheld-help__user-name">{user.username}</span>
                            <span aria-hidden="true" className="octane-handheld-help__mark" />
                        </ToggleButton>
                    ))}
                </div>
            )}
        </HandheldHelpPage>
    </NativeTextTree>
);

export interface HandheldReportChat {
    id: number;
    text: string;
    selected: boolean;
}

interface HandheldSelectReportedChatsViewProps {
    reportedUser: { name: string; look: string } | null;
    canChangeUser: boolean;
    chats: HandheldReportChat[];
    selectedCount: number;
    backDisabled: boolean;
    onChangeUser: () => void;
    onToggle: (chatId: number) => void;
    onBack: () => void;
    onSubmit: () => void;
}

/** Which messages: the user picked over the list (with the way to pick another), then each line with a 44 px check. */
export const HandheldSelectReportedChatsView: FC<HandheldSelectReportedChatsViewProps> = (props) => {
    const { reportedUser, canChangeUser, chats, selectedCount, backDisabled, onChangeUser, onToggle, onBack, onSubmit } = props;

    return (
        <NativeTextTree>
            <HandheldHelpPage
                actions={
                    <StepBar
                        backDisabled={backDisabled}
                        nextDisabled={selectedCount <= 0}
                        nextExtra={selectedCount > 0 ? <span className="octane-handheld-help__count">{selectedCount}</span> : null}
                        nextLabel={LocalizeText('help.emergency.main.submit.button')}
                        onBack={onBack}
                        onNext={onSubmit}
                    />
                }
                lead={LocalizeText('help.emergency.chat_report.description')}
                testId="help-report-chats"
                title={LocalizeText('help.emergency.chat_report.subtitle')}
            >
                {reportedUser && (
                    <div className="octane-handheld-help__picked">
                        <Head figure={reportedUser.look} />
                        <span className="octane-handheld-help__picked-text">
                            <span>{localizeWithFallback('help.cfh.selected_user.title', 'Selected user')}</span>
                            <b>{reportedUser.name}</b>
                        </span>
                        {canChangeUser && (
                            <BaseButton className="octane-handheld-help__chip" onClick={onChangeUser}>
                                {localizeWithFallback('help.cfh.selected_user.change', 'Select another user')}
                            </BaseButton>
                        )}
                    </div>
                )}
                {chats.length === 0 && <p className="octane-handheld-help__empty">{LocalizeText('help.cfh.error.no_user_data')}</p>}
                {chats.length > 0 && (
                    <div className="octane-handheld-help__card is-list">
                        {chats.map((chat) => (
                            <label key={chat.id} className="octane-handheld-help__check is-row" data-checked={chat.selected}>
                                <Checkbox checked={chat.selected} onCheckedChange={() => onToggle(chat.id)} />
                                <span className="octane-handheld-help__chat-text">{chat.text}</span>
                            </label>
                        ))}
                    </div>
                )}
            </HandheldHelpPage>
        </NativeTextTree>
    );
};

interface HandheldSelectTopicViewProps {
    categories: string[];
    selectedCategory: number;
    topics: string[];
    selectedTopic: number;
    backDisabled: boolean;
    onCategory: (index: number) => void;
    onChangeCategory: () => void;
    onTopic: (index: number) => void;
    onBack: () => void;
    onSubmit: () => void;
}

/** What is the problem: the categories as rows; a category opens its topics as radio rows, with the category above to change it. */
export const HandheldSelectTopicView: FC<HandheldSelectTopicViewProps> = (props) => {
    const { categories, selectedCategory, topics, selectedTopic, backDisabled, onCategory, onChangeCategory, onTopic, onBack, onSubmit } = props;
    const category = selectedCategory >= 0 ? categories[selectedCategory] : null;

    return (
        <NativeTextTree>
            <HandheldHelpPage
                actions={
                    <StepBar
                        backDisabled={backDisabled}
                        nextDisabled={selectedTopic < 0}
                        nextLabel={LocalizeText('help.emergency.main.submit.button')}
                        onBack={onBack}
                        onNext={onSubmit}
                    />
                }
                lead={LocalizeText('help.cfh.pick.topic')}
                testId="help-report-topic"
                title={LocalizeText('help.emergency.chat_report.subtitle')}
            >
                {category === null && (
                    <div className="octane-handheld-help__card is-list">
                        {categories.map((label, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: the rows are plain labels, and a category is picked by its position.
                            <BaseButton key={index} className="octane-handheld-help__row is-category" onClick={() => onCategory(index)}>
                                <span className="octane-handheld-help__row-text">
                                    <span className="octane-handheld-help__row-title">{label}</span>
                                </span>
                                <HandheldHelpChevron />
                            </BaseButton>
                        ))}
                    </div>
                )}
                {category !== null && (
                    <>
                        <div className="octane-handheld-help__picked is-category">
                            <span className="octane-handheld-help__picked-text">
                                <span>{localizeWithFallback('octane.handheld.help.category', 'Category')}</span>
                                <b>{category}</b>
                            </span>
                            <BaseButton className="octane-handheld-help__chip" data-testid="help-change-category" onClick={onChangeCategory}>
                                {localizeWithFallback('octane.handheld.help.category.change', 'Change')}
                            </BaseButton>
                        </div>
                        <div className="octane-handheld-help__card is-list">
                            {topics.map((label, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: the rows are plain labels, and a topic is picked by its position.
                                <label key={index} className="octane-handheld-help__check is-row" data-checked={selectedTopic === index}>
                                    <Radio
                                        aria-label={label}
                                        checked={selectedTopic === index}
                                        name="help-report-topic"
                                        onCheckedChange={() => onTopic(index)}
                                    />
                                    <span className="octane-handheld-help__chat-text">{label}</span>
                                </label>
                            ))}
                        </div>
                    </>
                )}
            </HandheldHelpPage>
        </NativeTextTree>
    );
};

interface HandheldDescribeReportViewProps {
    message: string;
    description: string;
    minimum: number;
    /** Who reports, for the unlawful category; null for every other. */
    reporter: IReporterContact | null;
    canSubmit: boolean;
    onMessage: (message: string) => void;
    onReporter: (reporter: IReporterContact) => void;
    onBack: () => void;
    onSubmit: () => void;
}

/** In your own words: a 16 px text box and how many letters are still needed. */
export const HandheldDescribeReportView: FC<HandheldDescribeReportViewProps> = ({
    message,
    description,
    minimum,
    reporter,
    canSubmit,
    onMessage,
    onReporter,
    onBack,
    onSubmit
}) => {
    // Counted without the blanks around it, as the emulator counts it.
    const length = message.trim().length;
    const enough = length >= minimum && isSendableReportMessage(message);

    return (
        <NativeTextTree>
            <HandheldHelpPage
                actions={<StepBar nextDisabled={!canSubmit} nextLabel={LocalizeText('help.emergency.main.submit.button')} onBack={onBack} onNext={onSubmit} />}
                lead={description}
                testId="help-report-describe"
                title={LocalizeText('help.emergency.chat_report.subtitle')}
            >
                <textarea
                    aria-label={description}
                    className="octane-handheld-help__textarea"
                    maxLength={REPORT_MESSAGE_MAX_LENGTH}
                    value={message}
                    onChange={(event) => onMessage(event.target.value)}
                />
                <p className="octane-handheld-help__hint" data-enough={enough}>
                    {enough
                        ? localizeWithFallback('octane.handheld.help.describe.enough', '%length% characters', ['length'], [String(length)])
                        : localizeWithFallback(
                              'octane.handheld.help.describe.minimum',
                              'At least %minimum% characters (%length% so far)',
                              ['minimum', 'length'],
                              [String(minimum), String(length)]
                          )}
                </p>
                {reporter && (
                    <ReporterContactFields
                        checkClassName="octane-handheld-help__check"
                        className="octane-handheld-help__contact"
                        contact={reporter}
                        fieldClassName="octane-handheld-help__field"
                        onChange={onReporter}
                    />
                )}
            </HandheldHelpPage>
        </NativeTextTree>
    );
};

interface HandheldReportSummaryViewProps {
    /** What will be sent: a label and its value per line (empty values are left out). */
    lines: [label: string, value: string][];
    onSubmit: () => void;
}

/** The last step: a card of what goes to the moderators and the red Send in the bar. */
export const HandheldReportSummaryView: FC<HandheldReportSummaryViewProps> = ({ lines, onSubmit }) => (
    <NativeTextTree>
        <HandheldHelpPage
            actions={
                <HandheldHelpButton className="is-wide" data-testid="help-report-send" tone="danger" onClick={onSubmit}>
                    {LocalizeText('guide.help.request.emergency.submit.button')}
                </HandheldHelpButton>
            }
            lead={LocalizeText('help.main.summary')}
            testId="help-report-summary"
            title={LocalizeText('help.cfh.button.send')}
        >
            <div className="octane-handheld-help__card is-summary">
                {lines
                    .filter(([, value]) => !!value)
                    .map(([label, value]) => (
                        <div key={label} className="octane-handheld-help__summary-line">
                            <span className="octane-handheld-help__summary-label">{label}</span>
                            <span className="octane-handheld-help__summary-value">{value}</span>
                        </div>
                    ))}
            </div>
        </HandheldHelpPage>
    </NativeTextTree>
);
