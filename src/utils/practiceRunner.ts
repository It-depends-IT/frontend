import { AppLanguage, DEFAULT_LANGUAGE, translate } from '../i18n/translations';
import {
  CourseAsset,
  CourseCase,
  CourseQuestion,
  QuestionType,
} from '../services/coursesService';
import { isRichTextEmpty } from './richText';
import { sanitizeAssetUrl } from './urlSecurity';

export type PracticeRouteMode = 'case' | 'exam';

export type PracticePhase = 'intro' | 'background' | 'question' | 'completed';

export type PracticeFeedback =
  | { outcome: 'next'; nextQuestion: CourseQuestion; explanation?: string }
  | { outcome: 'completed'; explanation?: string }
  | { outcome: 'failed'; explanation?: string };

export type AnsweredStep = {
  question: CourseQuestion;
  selectedOptionIds: string[];
  feedback: PracticeFeedback;
};

export type PracticeCopy = {
  defaultTitle: string;
  loadingLabel: string;
  errorFallback: string;
  introEyebrow: string;
  introFailedNotice: string;
  introCardHeading: string;
  introSteps: string[];
  introPrivacyNote: string;
  introMetaFallbackTitle: string;
  introMetaNote: string;
  introNextLabel: string;
  backgroundEyebrow: string;
  backgroundHeading: string;
  backgroundSubtitle: string;
  backgroundResumeLabel: string;
  backgroundStartLabel: string;
  reviewButtonLabel: string;
  interruptTitle: string;
  interruptHelper: string;
  interruptCancelLabel: string;
  completedHeading: string;
  completedSubtitle: string;
  completedBannerTitle: string;
  completedBannerText: string;
  completedRetryLabel: string;
};

export function getQuestionTypeLabel(
  type: QuestionType,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  switch (type) {
    case 'TRUE_FALSE':
      return translate(language, 'practice.questionTypeTrueFalse');
    case 'IMAGE':
      return translate(language, 'practice.questionTypeImage');
    case 'MULTIPLE_ANSWER':
      return translate(language, 'practice.questionTypeMultipleAnswer');
    default:
      return translate(language, 'practice.questionTypeDefault');
  }
}

export function isKnowledgeQuestionType(type: QuestionType): boolean {
  return type === 'TRUE_FALSE' || type === 'IMAGE' || type === 'MULTIPLE_ANSWER';
}

export function getPracticeAssetUrl(asset: CourseAsset | null | undefined): string | null {
  return sanitizeAssetUrl(asset?.url ?? asset?.path);
}

export function hasBackgroundText(caseData: CourseCase | null): boolean {
  return !isRichTextEmpty(caseData?.background_text);
}

export function getPracticeCopy(
  isExam: boolean,
  options: { hasBackground: boolean },
  language: AppLanguage = DEFAULT_LANGUAGE,
): PracticeCopy {
  if (isExam) {
    const introSteps = options.hasBackground
      ? [
          translate(language, 'practice.exam.introStepBackground'),
          translate(language, 'practice.exam.introStepQuestions'),
          translate(language, 'practice.exam.introStepCheck'),
          translate(language, 'practice.exam.introStepRetry'),
        ]
      : [
          translate(language, 'practice.exam.introStepQuestions'),
          translate(language, 'practice.exam.introStepCheck'),
          translate(language, 'practice.exam.introStepRetry'),
        ];

    return {
      defaultTitle: translate(language, 'practice.exam.defaultTitle'),
      loadingLabel: translate(language, 'practice.exam.loadingLabel'),
      errorFallback: translate(language, 'practice.exam.errorFallback'),
      introEyebrow: translate(language, 'practice.exam.introEyebrow'),
      introFailedNotice: translate(language, 'practice.exam.introFailedNotice'),
      introCardHeading: translate(language, 'practice.exam.introCardHeading'),
      introSteps,
      introPrivacyNote: translate(language, 'practice.exam.introPrivacyNote'),
      introMetaFallbackTitle: translate(language, 'practice.exam.introMetaFallbackTitle'),
      introMetaNote: translate(language, 'practice.exam.introMetaNote'),
      introNextLabel: options.hasBackground
        ? translate(language, 'common.next')
        : translate(language, 'practice.exam.introStartLabel'),
      backgroundEyebrow: translate(language, 'practice.exam.backgroundEyebrow'),
      backgroundHeading: translate(language, 'practice.exam.backgroundHeading'),
      backgroundSubtitle: translate(language, 'practice.exam.backgroundSubtitle'),
      backgroundResumeLabel: translate(language, 'practice.exam.backgroundResumeLabel'),
      backgroundStartLabel: translate(language, 'practice.exam.backgroundStartLabel'),
      reviewButtonLabel: translate(language, 'practice.exam.reviewButtonLabel'),
      interruptTitle: translate(language, 'practice.exam.interruptTitle'),
      interruptHelper: translate(language, 'practice.exam.interruptHelper'),
      interruptCancelLabel: translate(language, 'practice.exam.interruptCancelLabel'),
      completedHeading: translate(language, 'practice.exam.completedHeading'),
      completedSubtitle: translate(language, 'practice.exam.completedSubtitle'),
      completedBannerTitle: translate(language, 'practice.exam.completedBannerTitle'),
      completedBannerText: translate(language, 'practice.exam.completedBannerText'),
      completedRetryLabel: translate(language, 'practice.exam.completedRetryLabel'),
    };
  }

  return {
    defaultTitle: translate(language, 'practice.case.defaultTitle'),
    loadingLabel: translate(language, 'practice.case.loadingLabel'),
    errorFallback: translate(language, 'practice.case.errorFallback'),
    introEyebrow: translate(language, 'practice.case.introEyebrow'),
    introFailedNotice: translate(language, 'practice.case.introFailedNotice'),
    introCardHeading: translate(language, 'practice.case.introCardHeading'),
    introSteps: [
      translate(language, 'practice.case.introStep1'),
      translate(language, 'practice.case.introStep2'),
      translate(language, 'practice.case.introStep3'),
      translate(language, 'practice.case.introStep4'),
    ],
    introPrivacyNote: translate(language, 'practice.case.introPrivacyNote'),
    introMetaFallbackTitle: translate(language, 'practice.case.introMetaFallbackTitle'),
    introMetaNote: translate(language, 'practice.case.introMetaNote'),
    introNextLabel: translate(language, 'common.next'),
    backgroundEyebrow: translate(language, 'practice.case.backgroundEyebrow'),
    backgroundHeading: translate(language, 'practice.case.backgroundHeading'),
    backgroundSubtitle: translate(language, 'practice.case.backgroundSubtitle'),
    backgroundResumeLabel: translate(language, 'practice.case.backgroundResumeLabel'),
    backgroundStartLabel: translate(language, 'practice.case.backgroundStartLabel'),
    reviewButtonLabel: translate(language, 'practice.case.reviewButtonLabel'),
    interruptTitle: translate(language, 'practice.case.interruptTitle'),
    interruptHelper: translate(language, 'practice.case.interruptHelper'),
    interruptCancelLabel: translate(language, 'practice.case.interruptCancelLabel'),
    completedHeading: translate(language, 'practice.case.completedHeading'),
    completedSubtitle: translate(language, 'practice.case.completedSubtitle'),
    completedBannerTitle: translate(language, 'practice.case.completedBannerTitle'),
    completedBannerText: translate(language, 'practice.case.completedBannerText'),
    completedRetryLabel: translate(language, 'practice.case.completedRetryLabel'),
  };
}

export function getFeedbackContent(
  feedback: PracticeFeedback,
  questionType: QuestionType,
  isExam: boolean,
  language: AppLanguage = DEFAULT_LANGUAGE,
): { title: string; html: string; toneClass: string } {
  const isKnowledge = isKnowledgeQuestionType(questionType);

  if (feedback.outcome === 'failed') {
    if (isExam) {
      return {
        title: translate(language, 'practice.feedback.examFailedTitle'),
        html:
          feedback.explanation?.trim() ||
          translate(language, 'practice.feedback.examFailedBody'),
        toneClass: 'case-feedback case-feedback--error',
      };
    }

    return {
      title: isKnowledge
        ? translate(language, 'practice.feedback.caseKnowledgeFailedTitle')
        : translate(language, 'practice.feedback.caseDecisionFailedTitle'),
      html:
        feedback.explanation?.trim() ||
        translate(language, 'practice.feedback.caseFailedBody'),
      toneClass: 'case-feedback case-feedback--error',
    };
  }

  if (isExam) {
    if (feedback.outcome === 'completed') {
      return {
        title: translate(language, 'practice.feedback.examCompletedTitle'),
        html:
          feedback.explanation?.trim() ||
          translate(language, 'practice.feedback.examCompletedBody'),
        toneClass: 'case-feedback case-feedback--success',
      };
    }

    return {
      title: translate(language, 'practice.feedback.examNextTitle'),
      html: translate(language, 'practice.feedback.examNextBody'),
      toneClass: 'case-feedback case-feedback--success',
    };
  }

  if (isKnowledge) {
    return {
      title:
        feedback.outcome === 'completed'
          ? translate(language, 'practice.feedback.caseKnowledgeCompletedTitle')
          : translate(language, 'practice.feedback.caseKnowledgeNextTitle'),
      html:
        feedback.outcome === 'completed'
          ? feedback.explanation?.trim() ||
            translate(language, 'practice.feedback.caseKnowledgeCompletedBody')
          : feedback.explanation?.trim() ||
            translate(language, 'practice.feedback.caseKnowledgeNextBody'),
      toneClass: 'case-feedback case-feedback--success',
    };
  }

  return {
    title:
      feedback.outcome === 'completed'
        ? translate(language, 'practice.feedback.caseDecisionCompletedTitle')
        : translate(language, 'practice.feedback.caseDecisionNextTitle'),
    html:
      feedback.outcome === 'completed'
        ? feedback.explanation?.trim() ||
          translate(language, 'practice.feedback.caseDecisionCompletedBody')
        : feedback.explanation?.trim() ||
          translate(language, 'practice.feedback.caseDecisionNextBody'),
    toneClass:
      feedback.outcome === 'completed'
        ? 'case-feedback case-feedback--success'
        : 'case-feedback case-feedback--warning',
  };
}

export function getNextStepButtonLabel(
  feedback: PracticeFeedback | null,
  questionType: QuestionType,
  isExam: boolean,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  if (feedback?.outcome === 'completed') {
    return translate(language, 'practice.nextStep.viewCompletion');
  }
  if (
    !isExam &&
    feedback?.outcome === 'next' &&
    !isKnowledgeQuestionType(questionType)
  ) {
    return translate(language, 'practice.nextStep.viewFollowUp');
  }
  return translate(language, 'practice.nextStep.next');
}
