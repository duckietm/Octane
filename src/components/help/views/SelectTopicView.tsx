import { type FC, useState } from 'react';
import { getHelpReportFirstStep, LocalizeText, ReportState } from '../../../api';
import { Button, Column, Flex, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp, useModTools } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldSelectTopicView } from './HandheldHelpReportSteps';

export const SelectTopicView: FC = () => {
    const { activeReport = null, setActiveReport = null } = useHelp('activeReport', 'setActiveReport');
    const { cfhCategories = [] } = useModTools('cfhCategories');
    const [selectedCategory, setSelectedCategory] = useState(() => (cfhCategories[activeReport?.cfhCategory] ? activeReport.cfhCategory : -1));
    const [selectedTopic, setSelectedTopic] = useState(
        () => cfhCategories[selectedCategory]?.topics.findIndex((topic) => topic.id === activeReport.cfhTopic) ?? -1
    );
    const isHandheld = useIsHandheld();

    const submitTopic = () => {
        if (selectedCategory < 0 || selectedTopic < 0) return;

        setActiveReport((prevValue) => {
            return {
                ...prevValue,
                cfhCategory: selectedCategory,
                cfhTopic: cfhCategories[selectedCategory].topics[selectedTopic].id,
                currentStep: ReportState.INPUT_REPORT_MESSAGE
            };
        });
    };

    const showCategories = () => {
        setSelectedTopic(-1);
        setSelectedCategory(-1);
    };

    const isFirstStep = activeReport?.currentStep === getHelpReportFirstStep(activeReport?.reportType);
    const backDisabled = isFirstStep && selectedCategory < 0;

    /** One step back: from the topics to the categories, from there to the step before. */
    const back = () => {
        if (selectedCategory >= 0) {
            showCategories();
            return;
        }

        if (isFirstStep) return;

        setActiveReport((prevValue) => {
            return { ...prevValue, currentStep: prevValue.currentStep - 1 };
        });
    };

    if (isHandheld) {
        return (
            <HandheldSelectTopicView
                backDisabled={backDisabled}
                categories={cfhCategories.map((category) => LocalizeText(`help.cfh.reason.${category.name}`))}
                selectedCategory={selectedCategory}
                selectedTopic={selectedTopic}
                topics={selectedCategory >= 0 ? (cfhCategories[selectedCategory]?.topics ?? []).map((topic) => LocalizeText(`help.cfh.topic.${topic.id}`)) : []}
                onBack={back}
                onCategory={setSelectedCategory}
                onChangeCategory={showCategories}
                onSubmit={submitTopic}
                onTopic={setSelectedTopic}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text fontSize={4}>{LocalizeText('help.emergency.chat_report.subtitle')}</Text>
                <Text>{LocalizeText('help.cfh.pick.topic')}</Text>
            </div>
            <Column gap={1} overflow="auto">
                {selectedCategory < 0 &&
                    cfhCategories.map((category, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a category carries only a name, and the report names it by its position.
                        <Button key={index} variant="danger" onClick={() => setSelectedCategory(index)}>
                            {LocalizeText(`help.cfh.reason.${category.name}`)}
                        </Button>
                    ))}
                {selectedCategory >= 0 &&
                    cfhCategories[selectedCategory].topics.map((topic, index) => (
                        <Button key={topic.id} active={selectedTopic === index} variant="danger" onClick={() => setSelectedTopic(index)}>
                            {LocalizeText(`help.cfh.topic.${topic.id}`)}
                        </Button>
                    ))}
            </Column>
            <Flex gap={2} justifyContent="between">
                <Button disabled={backDisabled} variant="secondary" onClick={back}>
                    {LocalizeText('generic.back')}
                </Button>
                <Button disabled={selectedTopic < 0} onClick={submitTopic}>
                    {LocalizeText('help.emergency.main.submit.button')}
                </Button>
            </Flex>
        </NativeTextTree>
    );
};
