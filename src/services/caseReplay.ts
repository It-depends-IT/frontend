import {
  CourseQuestion,
  QuestionType,
  SubmitQuestionResponse,
  UserCaseProgress,
} from './coursesService';

export type ReplaySessionState = {
  currentQuestionId: string;
  stepNumber: number;
};

type ReplayOption = {
  uuid: string;
  text: string;
  isCorrect: boolean;
  endsCase?: boolean;
  nextQuestionId?: string;
  explanation?: string;
};

type ReplayQuestion = {
  uuid: string;
  description: string;
  type: QuestionType;
  options: ReplayOption[];
};

type ReplayGraph = {
  startQuestionId: string;
  questions: Record<string, ReplayQuestion>;
};

const FLUXUS_EXPLANATION =
  "In Nederland wordt het bloedverlies pas gecategoriseerd als 'fluxus' bij >1000cc/24uur. Volgens de WHO is dit al bij >500cc/24uur. Mw C had 800cc bloedverlies.";

const ALONE_ON_PHONE =
  "Terwijl je belt sta je er alleen voor en blijft mw C vloeien. Het belangrijkste in zo'n situatie is meer handen en ogen op de situatie krijgen: druk op de assistentiebel.";

const MASSAGE_WRONG =
  'Bij deze positie masseer je de uterus niet goed en blijft mw C vloeien. Leg beide handen plat bovenop de buik, op de fundus uteri.';

const PPH_GRAPH: ReplayGraph = {
  startQuestionId: 'pph-fluxus',
  questions: {
    'pph-fluxus': {
      uuid: 'pph-fluxus',
      description: 'Heeft mw C een fluxus gehad?',
      type: 'TRUE_FALSE',
      options: [
        {
          uuid: 'pph-fluxus-ja',
          text: 'Ja',
          isCorrect: false,
          explanation: FLUXUS_EXPLANATION,
        },
        {
          uuid: 'pph-fluxus-nee',
          text: 'Nee',
          isCorrect: true,
          nextQuestionId: 'pph-bleeding',
        },
      ],
    },
    'pph-bleeding': {
      uuid: 'pph-bleeding',
      description:
        'Mw C belt. Als je de kamer binnenloopt zie je haar wat bleek in bed liggen. Ze geeft aan dat ze wat warms voelt tussen haar benen. Je trekt de dekens aan de kant en ziet veel bloed liggen. Je ziet dat mw nog actief aan het vloeien is. Wat doe je?',
      type: 'MULTIPLE_CHOICE',
      options: [
        {
          uuid: 'pph-bleeding-massage',
          text: 'Je geeft uterusmassage en wacht 10 seconden om te kijken of het stopt.',
          isCorrect: true,
          nextQuestionId: 'pph-massage',
        },
        {
          uuid: 'pph-bleeding-controls',
          text: 'Je gaat de controles doen.',
          isCorrect: true,
          nextQuestionId: 'pph-slow-controls',
        },
        {
          uuid: 'pph-bleeding-bell',
          text: 'Je drukt op de assistentiebel.',
          isCorrect: true,
          endsCase: true,
        },
        {
          uuid: 'pph-bleeding-call',
          text: 'Je belt de verloskundige.',
          isCorrect: false,
          explanation: ALONE_ON_PHONE,
        },
      ],
    },
    'pph-massage': {
      uuid: 'pph-massage',
      description: 'Je wil een uterusmassage geven. Welke positie met de hand(en) neem je aan?',
      type: 'IMAGE',
      options: [
        {
          uuid: 'pph-massage-fundus',
          text: 'Beide handen plat bovenop de buik, op de fundus uteri',
          isCorrect: true,
          nextQuestionId: 'pph-after-massage',
        },
        {
          uuid: 'pph-massage-low',
          text: 'Beide handen laag op de onderbuik, net boven het schaambeen',
          isCorrect: false,
          explanation: MASSAGE_WRONG,
        },
        {
          uuid: 'pph-massage-navel',
          text: 'Beide handen in een kom rond de navel',
          isCorrect: false,
          explanation: MASSAGE_WRONG,
        },
      ],
    },
    'pph-after-massage': {
      uuid: 'pph-after-massage',
      description:
        'De uterusmassage heeft gewerkt! Het vloeien neemt wat af. De spanning is van de situatie af. Wat doe je nu? Let op: er zijn meerdere antwoorden juist.',
      type: 'MULTIPLE_CHOICE',
      options: [
        {
          uuid: 'pph-after-iv',
          text: 'Je sluit het infuus van mw aan en geeft extra vocht.',
          isCorrect: false,
          explanation:
            'Extra vocht geef je alleen in overleg met de verloskundige of arts. Doe eerst de controles, meet het bloedverlies en bel de verloskundige.',
        },
        {
          uuid: 'pph-after-controls',
          text: 'Je gaat de controles doen.',
          isCorrect: true,
          endsCase: true,
        },
        {
          uuid: 'pph-after-weigh',
          text: 'Je weegt het matje onder mw om bloedverlies te meten.',
          isCorrect: true,
          endsCase: true,
        },
        {
          uuid: 'pph-after-call',
          text: 'Je belt de verloskundige.',
          isCorrect: true,
          endsCase: true,
        },
      ],
    },
    'pph-slow-controls': {
      uuid: 'pph-slow-controls',
      description:
        'Je doet de controles, maar het duurt toch wel lang voordat de bloeddruk klaar is. Mw is tegelijkertijd nog steeds aan het vloeien en wordt steeds bleker. Haar hartslag is 122/min. Wat doe je?',
      type: 'MULTIPLE_CHOICE',
      options: [
        {
          uuid: 'pph-slow-wait',
          text: 'Je wacht nog even tot de bloeddruk klaar is, die informatie is nodig indien een arts komt.',
          isCorrect: false,
          explanation:
            "Helaas! Mw is nu al minutenlang aan het vloeien zonder interventie. Voordat er nu een interventie ingezet kan worden en mw bijvoorbeeld op de OK ligt, is zij in kritische toestand gekomen. Het belangrijkste in zo'n situatie is meer handen en ogen op de situatie krijgen. Probeer het scenario opnieuw!",
        },
        {
          uuid: 'pph-slow-bell',
          text: 'Je drukt toch op de assistentiebel.',
          isCorrect: true,
          endsCase: true,
        },
        {
          uuid: 'pph-slow-call',
          text: 'Je belt toch de verloskundige.',
          isCorrect: false,
          explanation: ALONE_ON_PHONE,
        },
      ],
    },
  },
};

const BLS_GRAPH: ReplayGraph = {
  startQuestionId: 'bls-q1',
  questions: {
    'bls-q1': {
      uuid: 'bls-q1',
      description: 'What is your first action?',
      type: 'MULTIPLE_CHOICE',
      options: [
        {
          uuid: 'bls-q1-check',
          text: 'Check responsiveness and breathing, call for help',
          isCorrect: true,
          nextQuestionId: 'bls-q2',
        },
        {
          uuid: 'bls-q1-water',
          text: 'Give the patient a glass of water',
          isCorrect: false,
          explanation:
            "An unresponsive patient can't swallow safely and may choke. First check responsiveness and breathing, and call for help.",
        },
        {
          uuid: 'bls-q1-wait',
          text: 'Wait for a doctor to arrive',
          isCorrect: false,
          explanation:
            'Every minute without action lowers the chance of survival. Check responsiveness and breathing yourself and call for help.',
        },
      ],
    },
    'bls-q2': {
      uuid: 'bls-q2',
      description:
        'The patient is not breathing normally. Should you start chest compressions?',
      type: 'TRUE_FALSE',
      options: [
        {
          uuid: 'bls-q2-true',
          text: 'True',
          isCorrect: true,
          endsCase: true,
        },
        {
          uuid: 'bls-q2-false',
          text: 'False',
          isCorrect: false,
          explanation:
            'A patient who is unresponsive and not breathing normally is in cardiac arrest. Start chest compressions immediately.',
        },
      ],
    },
  },
};

function getReplayGraph(caseName: string | null | undefined): ReplayGraph | null {
  const normalized = (caseName ?? '').trim().toLowerCase();
  if (normalized === 'haemorrhagia postpartum') {
    return PPH_GRAPH;
  }
  if (normalized === 'unresponsive patient') {
    return BLS_GRAPH;
  }
  return null;
}

function toCourseQuestion(caseUuid: string, question: ReplayQuestion): CourseQuestion {
  return {
    uuid: question.uuid,
    case_uuid: caseUuid,
    description: question.description,
    type: question.type,
    options: question.options.map((opt) => ({
      uuid: opt.uuid,
      text: opt.text,
    })),
  };
}

function getReplayStorageKey(moduleId: string, caseId: string): string {
  return `umcg_case_replay_${moduleId}_${caseId}`;
}

export function readReplayState(moduleId: string, caseId: string): ReplaySessionState | null {
  try {
    const raw = window.localStorage.getItem(getReplayStorageKey(moduleId, caseId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ReplaySessionState>;
    if (typeof parsed.currentQuestionId === 'string' && typeof parsed.stepNumber === 'number') {
      return {
        currentQuestionId: parsed.currentQuestionId,
        stepNumber: parsed.stepNumber,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveReplayState(
  moduleId: string,
  caseId: string,
  state: ReplaySessionState,
): void {
  try {
    window.localStorage.setItem(getReplayStorageKey(moduleId, caseId), JSON.stringify(state));
  } catch {
    return;
  }
}

export function clearReplayState(moduleId: string, caseId: string): void {
  try {
    window.localStorage.removeItem(getReplayStorageKey(moduleId, caseId));
  } catch {
    return;
  }
}

export function getLocalReplayStartQuestion(
  caseName: string | null | undefined,
  caseUuid: string,
): CourseQuestion | null {
  const graph = getReplayGraph(caseName);
  if (!graph) {
    return null;
  }
  const startQuestion = graph.questions[graph.startQuestionId];
  return startQuestion ? toCourseQuestion(caseUuid, startQuestion) : null;
}

export function getLocalReplayQuestion(
  caseName: string | null | undefined,
  caseUuid: string,
  questionId: string,
): CourseQuestion | null {
  const graph = getReplayGraph(caseName);
  if (!graph) {
    return null;
  }
  const question = graph.questions[questionId];
  return question ? toCourseQuestion(caseUuid, question) : null;
}

export function submitLocalReplayAnswer(
  caseName: string | null | undefined,
  caseUuid: string,
  questionId: string,
  optionUuid: string,
  baseProgress: UserCaseProgress,
): SubmitQuestionResponse | null {
  const graph = getReplayGraph(caseName);
  if (!graph) {
    return null;
  }
  const question = graph.questions[questionId];
  if (!question) {
    return null;
  }
  const option = question.options.find((item) => item.uuid === optionUuid);
  if (!option) {
    return null;
  }

  if (!option.isCorrect) {
    return {
      progress: {
        ...baseProgress,
        status: 'FAILED',
        current_question_uuid: null,
      },
      correct: false,
      explanation: option.explanation,
    };
  }

  if (option.endsCase || !option.nextQuestionId) {
    return {
      progress: {
        ...baseProgress,
        status: 'COMPLETED',
        current_question_uuid: null,
      },
      correct: true,
    };
  }

  const nextQuestion = graph.questions[option.nextQuestionId];
  if (!nextQuestion) {
    return {
      progress: {
        ...baseProgress,
        status: 'COMPLETED',
        current_question_uuid: null,
      },
      correct: true,
    };
  }

  return {
    progress: {
      ...baseProgress,
      status: 'DOING',
      current_question_uuid: nextQuestion.uuid,
    },
    next_question: toCourseQuestion(caseUuid, nextQuestion),
  };
}
