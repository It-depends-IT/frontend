import {
  addBranchOrNextStep,
  buildCaseGraph,
  computeDagreLayout,
  deleteStep,
  deriveGroupedEdges,
  evaluatePublishReadiness,
  getReachableNodeIds,
  insertStepOnEdge,
  reattachOrphanStep,
  renameStep,
  SITUATION_NODE_ID,
  SourceOptionRecord,
  SourceQuestionRecord,
  swapNonStartSteps,
  truncateOptionLabel,
  unlinkEdge,
  wouldCreateCycle,
} from '../src/utils/caseGraph';
import {
  clearCaseEditorDraft,
  loadCaseEditorDraft,
  saveCaseEditorDraft,
} from '../src/utils/caseEditorDraftStorage';

const sampleQuestions: SourceQuestionRecord[] = [
  {
    uuid: 'q-1',
    case_uuid: 'case-1',
    title: 'Vraag 1',
    description: 'Eerste vraag',
    type: 'TRUE_FALSE',
    option_sort_type: 'INDEX',
    is_branching: false,
  },
  {
    uuid: 'q-2',
    case_uuid: 'case-1',
    title: 'Beslismoment 1',
    description: 'Kies beleid',
    type: 'MULTIPLE_CHOICE',
    option_sort_type: 'INDEX',
    is_branching: true,
  },
  {
    uuid: 'q-3',
    case_uuid: 'case-1',
    title: 'Vraag 2',
    description: 'Vervolg',
    type: 'IMAGE',
    option_sort_type: 'INDEX',
    is_branching: false,
  },
  {
    uuid: 'q-4',
    case_uuid: 'case-1',
    title: 'Beslismoment 2',
    description: 'Herstel of stop',
    type: 'MULTIPLE_CHOICE',
    option_sort_type: 'INDEX',
    is_branching: true,
  },
];

const sampleOptions: SourceOptionRecord[] = [
  {
    uuid: 'opt-1',
    question_uuid: 'q-1',
    next_question_uuid: 'q-2',
    ends_case: false,
    is_correct: true,
    explanation: null,
    text: 'Ja',
    image_uuid: null,
    sort_index: 0,
  },
  {
    uuid: 'opt-2',
    question_uuid: 'q-2',
    next_question_uuid: 'q-3',
    ends_case: false,
    is_correct: true,
    explanation: null,
    text: 'Direct oxytocine geven en arts bellen',
    image_uuid: null,
    sort_index: 0,
  },
  {
    uuid: 'opt-3',
    question_uuid: 'q-2',
    next_question_uuid: 'q-4',
    ends_case: false,
    is_correct: true,
    explanation: null,
    text: 'Eerst afwachten',
    image_uuid: null,
    sort_index: 1,
  },
  {
    uuid: 'opt-4',
    question_uuid: 'q-3',
    next_question_uuid: null,
    ends_case: true,
    is_correct: true,
    explanation: null,
    text: 'Juist gehandeld',
    image_uuid: null,
    sort_index: 0,
  },
  {
    uuid: 'opt-5',
    question_uuid: 'q-4',
    next_question_uuid: 'q-3',
    ends_case: false,
    is_correct: true,
    explanation: null,
    text: 'Alsnog arts bellen',
    image_uuid: null,
    sort_index: 0,
  },
  {
    uuid: 'opt-6',
    question_uuid: 'q-4',
    next_question_uuid: null,
    ends_case: true,
    is_correct: false,
    explanation: 'Te lang gewacht',
    text: 'Niets doen',
    image_uuid: null,
    sort_index: 1,
  },
];

describe('caseGraph utilities', () => {
  it('builds fixed Situatie, maps TRUE_FALSE/IMAGE as QUESTION, and creates virtual FINISH/RETRY cards', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);

    expect(graph.startNodeId).toBe(SITUATION_NODE_ID);
    expect(graph.startQuestionId).toBe('q-1');

    const startNode = graph.nodes.find((n) => n.id === SITUATION_NODE_ID);
    expect(startNode?.kind).toBe('SITUATION');
    expect(startNode?.isStart).toBe(true);

    const imageQuestion = graph.nodes.find((n) => n.id === 'q-3');
    expect(imageQuestion?.kind).toBe('QUESTION');

    expect(graph.nodes.some((n) => n.kind === 'FINISH')).toBe(true);
    expect(graph.nodes.some((n) => n.kind === 'RETRY')).toBe(true);

    const readiness = evaluatePublishReadiness(graph);
    expect(readiness.ready).toBe(true);
    expect(readiness.reasons).toEqual([]);
  });

  it('truncates long answer option labels and groups multiple answers targeting the same step', () => {
    expect(truncateOptionLabel('Kort', 19)).toBe('Kort');
    expect(truncateOptionLabel('Direct oxytocine geven en arts bellen', 19)).toBe(
      'Direct oxytocine g…',
    );

    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);
    const updated = addBranchOrNextStep(graph, 'q-2', {
      mode: 'existing',
      targetNodeId: 'q-4',
      newOptionText: 'Nog een suboptimale keuze',
    });

    const edges = deriveGroupedEdges(updated.graph);
    const groupedEdge = edges.find((e) => e.fromId === 'q-2' && e.toId === 'q-4');
    expect(groupedEdge?.optionIds).toHaveLength(2);
    expect(groupedEdge?.labels).toEqual(['Eerst afwachten', 'Nog een suboptimale keuze']);
  });

  it('blocks self-loops and ancestor cycles while allowing forward cross-branch merges', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);

    expect(wouldCreateCycle(graph, 'q-2', 'q-2')).toBe(true);
    expect(wouldCreateCycle(graph, 'q-4', 'q-1')).toBe(true);
    expect(wouldCreateCycle(graph, 'q-4', 'q-2')).toBe(true);
    expect(wouldCreateCycle(graph, 'q-4', 'q-3')).toBe(false);

    const blocked = addBranchOrNextStep(graph, 'q-4', {
      mode: 'existing',
      targetNodeId: 'q-1',
    });
    expect(blocked.targetNodeId).toBeNull();
  });

  it('inserts a non-terminal step on an edge while preserving the Beslismoment option text', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);
    const { graph: next, createdNodeId } = insertStepOnEdge(graph, 'q-2', 'q-3', 'MULTIPLE_CHOICE');

    expect(createdNodeId).toBeTruthy();
    const decision = next.nodes.find((n) => n.id === 'q-2');
    const firstOpt = decision?.options.find((o) => o.id === 'opt-2');
    expect(firstOpt?.text).toBe('Direct oxytocine geven en arts bellen');
    expect(firstOpt?.nextNodeId).toBe(createdNodeId);

    const inserted = next.nodes.find((n) => n.id === createdNodeId);
    expect(inserted?.options[0]?.nextNodeId).toBe('q-3');
  });

  it('unlinks a Beslismoment edge without deleting its written answer text and allows reusing it', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);
    const unlinked = unlinkEdge(graph, 'q-2', 'q-4', 'opt-3');

    const decision = unlinked.nodes.find((n) => n.id === 'q-2');
    const preservedOpt = decision?.options.find((o) => o.id === 'opt-3');
    expect(preservedOpt?.text).toBe('Eerst afwachten');
    expect(preservedOpt?.nextNodeId).toBeNull();

    const readiness = evaluatePublishReadiness(unlinked);
    expect(readiness.ready).toBe(false);
    expect(readiness.unlinkedOptionCount).toBe(1);
    expect(readiness.orphanNodeIds).toContain('q-4');

    // Calling addBranchOrNextStep without answer fields silently reuses the first unlinked option
    const reattached = addBranchOrNextStep(unlinked, 'q-2', {
      mode: 'existing',
      targetNodeId: 'q-4',
    });
    expect(evaluatePublishReadiness(reattached.graph).ready).toBe(true);
    const decisionAfter = reattached.graph.nodes.find((n) => n.id === 'q-2');
    expect(decisionAfter?.options).toHaveLength(2);
    expect(decisionAfter?.options.find((o) => o.id === 'opt-3')?.nextNodeId).toBe('q-4');
  });

  it('auto-bridges linear delete, disconnects downstream on Beslismoment delete, and allows reattaching orphans', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);

    // Deleting linear q-1 bridges Situatie directly to q-2
    const afterLinearDelete = deleteStep(graph, 'q-1');
    expect(afterLinearDelete.startQuestionId).toBe('q-2');
    expect(getReachableNodeIds(afterLinearDelete).has('q-2')).toBe(true);

    // Deleting branching q-2 disconnects q-3 and q-4 into Losgekoppeld without deleting them
    const afterBranchDelete = deleteStep(graph, 'q-2');
    expect(afterBranchDelete.nodes.some((n) => n.id === 'q-3')).toBe(true);
    expect(afterBranchDelete.nodes.some((n) => n.id === 'q-4')).toBe(true);
    expect(getReachableNodeIds(afterBranchDelete).has('q-3')).toBe(false);

    const reattached = reattachOrphanStep(afterBranchDelete, 'q-3', 'q-1');
    expect(getReachableNodeIds(reattached).has('q-3')).toBe(true);
  });

  it('ignores rename on fixed cards and preserves Beslismoment answers during cross-kind swap', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);

    const unchangedStart = renameStep(graph, SITUATION_NODE_ID, 'Andere naam');
    expect(unchangedStart.nodes.find((n) => n.id === SITUATION_NODE_ID)?.title).toBe('Situatie');

    const renamed = renameStep(graph, 'q-1', 'Eerste observatie');
    expect(renamed.nodes.find((n) => n.id === 'q-1')?.title).toBe('Eerste observatie');

    // Swapping linear q-1 with branching q-2 keeps q-2's written options intact while unlinking incompatible arrows
    const swapped = swapNonStartSteps(graph, 'q-1', 'q-2');
    expect(swapped.startQuestionId).toBe('q-2');
    const movedDecision = swapped.nodes.find((n) => n.id === 'q-2');
    expect(movedDecision?.options.map((o) => o.text)).toEqual([
      'Direct oxytocine geven en arts bellen',
      'Eerst afwachten',
    ]);
    expect(movedDecision?.options.every((o) => o.nextNodeId === null)).toBe(true);
  });

  it('computes deterministic Dagre layout positions including disconnected steps', () => {
    const graph = deleteStep(buildCaseGraph('q-1', sampleQuestions, sampleOptions), 'q-2');
    const layout = computeDagreLayout(graph);

    expect(Object.keys(layout.positions)).toHaveLength(graph.nodes.length);
    expect(layout.orderedIds).toHaveLength(graph.nodes.length);
    expect(layout.orderedIds[0]).toBe(SITUATION_NODE_ID);
    expect(layout.positions['q-3'].x).toBeGreaterThan(layout.positions['q-1'].x);
  });

  it('saves, loads, and clears local drafts in sessionStorage', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);
    window.sessionStorage.clear();

    expect(loadCaseEditorDraft('case-1')).toBeNull();
    saveCaseEditorDraft('case-1', graph);
    const loaded = loadCaseEditorDraft('case-1');
    expect(loaded?.graph.nodes).toHaveLength(graph.nodes.length);

    clearCaseEditorDraft('case-1');
    expect(loadCaseEditorDraft('case-1')).toBeNull();
  });
});
