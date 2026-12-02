import { FC, useState } from 'react';
import { LocalizeText, ReportState, ReportType } from '../../../api';
import { Button, Flex, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldDescribeReportView } from './HandheldHelpReportSteps';

/** The fewest characters a description of a report may have. */
const MINIMUM_MESSAGE_LENGTH = 15;

export const DescribeReportView: FC<{}> = (props) => {
    const [message, setMessage] = useState('');
    const { activeReport = null, setActiveReport = null } = useHelp('activeReport', 'setActiveReport');
    const isHandheld = useIsHandheld();

    const submitMessage = () => {
        if (message.length < MINIMUM_MESSAGE_LENGTH) return;

        setActiveReport((prevValue) => {
            const currentStep = ReportState.REPORT_SUMMARY;

            return { ...prevValue, message, currentStep };
        });
    };

    const back = () => {
        setActiveReport((prevValue) => {
            return { ...prevValue, currentStep: prevValue.currentStep - 1 };
        });
    };

    if (isHandheld) {
        return (
            <HandheldDescribeReportView
                backDisabled={!(activeReport.reportType === ReportType.BULLY || activeReport.reportType === ReportType.EMERGENCY)}
                message={message}
                minimum={MINIMUM_MESSAGE_LENGTH}
                onBack={back}
                onMessage={setMessage}
                onSubmit={submitMessage}
            />
        );
    }

    return (
        <NativeTextTree>
            <>
                <div className="flex flex-col gap-1">
                    <Text fontSize={4}>{LocalizeText('help.emergency.chat_report.subtitle')}</Text>
                    <Text>{LocalizeText('help.cfh.input.text')}</Text>
                </div>
                <textarea
                    className="min-h-[calc(1.5em+ .5rem+2px)] px-[.5rem] py-[.25rem]  rounded-[.2rem] h-full"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                />
                <Flex gap={2} justifyContent="between">
                    <Button
                        disabled={!(activeReport.reportType === ReportType.BULLY || activeReport.reportType === ReportType.EMERGENCY)}
                        variant="secondary"
                        onClick={back}
                    >
                        {LocalizeText('generic.back')}
                    </Button>
                    <Button disabled={message.length < MINIMUM_MESSAGE_LENGTH} onClick={submitMessage}>
                        {LocalizeText('help.emergency.main.submit.button')}
                    </Button>
                </Flex>
            </>
        </NativeTextTree>
    );
};
