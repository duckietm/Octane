import { type FC, useState } from 'react';
import { EMPTY_REPORTER_CONTACT, isCompleteReporterContact, isUnlawfulReport, LocalizeText, ReportState } from '../../../api';
import { isSendableReportMessage, REPORT_MESSAGE_MAX_LENGTH, REPORT_MESSAGE_MIN_LENGTH } from '../../../api/help/ReportMessage';
import { Button, Flex, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp, useModTools } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldDescribeReportView } from './HandheldHelpReportSteps';
import { ReporterContactFields } from './ReporterContactFields';

export const DescribeReportView: FC = () => {
    const { activeReport = null, setActiveReport = null } = useHelp('activeReport', 'setActiveReport');
    const [message, setMessage] = useState(activeReport?.message ?? '');
    const [reporter, setReporter] = useState(activeReport?.reporter ?? EMPTY_REPORTER_CONTACT);
    const { cfhCategories = [] } = useModTools('cfhCategories');
    const isHandheld = useIsHandheld();
    const isUnlawful = isUnlawfulReport(cfhCategories[activeReport?.cfhCategory]?.name);
    const canSubmit = isSendableReportMessage(message) && (!isUnlawful || isCompleteReporterContact(reporter));
    const description = LocalizeText(isUnlawful ? 'help.cfh.unlawful_activity.reason_description' : 'help.cfh.input.text');

    const submitMessage = () => {
        if (!canSubmit) return;

        setActiveReport((prevValue) => {
            const currentStep = ReportState.REPORT_SUMMARY;

            return { ...prevValue, message, reporter, currentStep };
        });
    };

    const back = () => {
        setActiveReport((prevValue) => {
            return { ...prevValue, message, reporter, currentStep: prevValue.currentStep - 1 };
        });
    };

    if (isHandheld) {
        return (
            <HandheldDescribeReportView
                canSubmit={canSubmit}
                description={description}
                message={message}
                minimum={REPORT_MESSAGE_MIN_LENGTH}
                reporter={isUnlawful ? reporter : null}
                onBack={back}
                onMessage={setMessage}
                onReporter={setReporter}
                onSubmit={submitMessage}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text fontSize={4}>{LocalizeText('help.emergency.chat_report.subtitle')}</Text>
                <Text>{description}</Text>
            </div>
            <textarea
                aria-label={description}
                className="min-h-[calc(1.5em+ .5rem+2px)] px-2 py-1  rounded-[.2rem] h-full"
                maxLength={REPORT_MESSAGE_MAX_LENGTH}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
            />
            {isUnlawful && (
                <ReporterContactFields
                    checkClassName="flex cursor-pointer items-start gap-2"
                    className="grid grid-cols-2 gap-2"
                    contact={reporter}
                    fieldClassName="min-w-0 rounded-[.2rem] px-2 py-1 placeholder:text-[#5f6b73]"
                    onChange={setReporter}
                />
            )}
            <Flex gap={2} justifyContent="between">
                <Button variant="secondary" onClick={back}>
                    {LocalizeText('generic.back')}
                </Button>
                <Button disabled={!canSubmit} onClick={submitMessage}>
                    {LocalizeText('help.emergency.main.submit.button')}
                </Button>
            </Flex>
        </NativeTextTree>
    );
};
