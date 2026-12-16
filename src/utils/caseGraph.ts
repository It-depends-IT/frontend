import dagre from '@dagrejs/dagre';

export type ApiQuestionType = 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE';
export type ApiOptionSortType = 'INDEX' | 'RANDOM';
export type ClinicalRating = 'OPTIMAL' | 'APPROPRIATE' | 'AWKWARD' | 'UNSAFE';

export type EditorStepKind =
  | 'SITUATION'
  | 'QUESTION'
  | 'MULTIPLE_CHOICE'
  | 'DECISION'
  | 'FINISH'
  | 'RETRY';

export type AddableStepKey = 'QUESTION' | 'MULTIPLE_CHOICE' | 'DECISION' | 'FINISH' | 'RETRY';

export type AddStepChoice = {
  key: AddableStepKey;
  label: string;
  description: string;
  apiQuestionType?: ApiQuestionType;
  isBranching: boolean;
  isTerminal: boolean;
};

export type EditorOption = {
  id: string;
  text: string;
  isCorrect: boolean;
  assessment?: ClinicalRating | null;
  endsCase: boolean;
  nextNodeId: string | null;
  explanation: string | null;
  imageUuid: string | null;
  sortIndex: number;
};

export type EditorNode = {
  id: string;
  kind: EditorStepKind;
  apiQuestionType?: ApiQuestionType;
  optionSortType?: ApiOptionSortType;
  title: string;
  description: string | null;
  isStart: boolean;
  isBranching: boolean;
  options: EditorOption[];
};

export type CaseEditorGraph = {
  startNodeId: string;
  startQuestionId: string | null;
  nodes: EditorNode[];
};

export type GroupedEdge = {
  key: string;
  fromId: string;
  toId: string;
  optionIds: string[];
  labels: string[];
};

export type PublishReadiness = {
  ready: boolean;
  orphanNodeIds: string[];
  unlinkedOptionCount: number;
  hasReachableFinish: boolean;
  reasons: string[];
};

export type DagreLayoutResult = {
  positions: Record<string, { x: number; y: number }>;
  orderedIds: string[];
};

export type SourceQuestionRecord = {
  uuid: string;
  case_uuid: string;
  description: string | null;
  type: ApiQuestionType;
  option_sort_type: ApiOptionSortType;
  title?: string | null;
  instruction?: string | null;
  feedback_correct?: string | null;
  feedback_incorrect?: string | null;
  is_branching?: boolean | null;
};

export type SourceOptionRecord = {
  uuid: string;
  question_uuid: string;
  next_question_uuid: string | null;
  ends_case: boolean;
  is_correct: boolean;
  assessment?: ClinicalRating | null;
  explanation: string | null;
  text: string | null;
  image_uuid: string | null;
  sort_index: number;
};

export const INTRO_STEP_ID = 'introductie' as const;
export const SITUATION_NODE_ID = 'situation-start' as const;
export const GRAPH_NODE_WIDTH = 176;
export const GRAPH_NODE_HEIGHT = 56;

// Spec 21: exact 5 addable step types in the Stappen modal (Situatie is fixed to Case.background_text and never listed)
export const ADDABLE_STEP_CHOICES: AddStepChoice[] = [
  {
    key: 'QUESTION',
    label: 'Vraag',
    description: 'Een vraag voor de gebruiker',
    apiQuestionType: 'TRUE_FALSE',
    isBranching: false,
    isTerminal: false,
  },
  {
    key: 'MULTIPLE_CHOICE',
    label: 'Meerkeuzevraag',
    description: 'Vraag met meerdere antwoordopties',
    apiQuestionType: 'MULTIPLE_CHOICE',
    isBranching: false,
    isTerminal: false,
  },
  {
    key: 'DECISION',
    label: 'Beslismoment',
    description: 'Vraag met vertakkingen',
    apiQuestionType: 'MULTIPLE_CHOICE',
    isBranching: true,
    isTerminal: false,
  },
  {
    key: 'FINISH',
    label: 'Casus Afgerond',
    description: 'Casus succesvol voltooid',
    isBranching: false,
    isTerminal: true,
  },
  {
    key: 'RETRY',
    label: 'Casus Beëindigd',
    description: 'Casus voortijdig gestopt',
    isBranching: false,
    isTerminal: true,
  },
];

let tempIdCounter = 1;

// Generate a deterministic-safe client ID for unsaved steps and options before server persistence
export function createTempId(prefix: 'q' | 'opt' | 'end-finish' | 'end-retry'): string {
  tempIdCounter += 1;
  return `temp-${prefix}-${Date.now()}-${tempIdCounter}`;
}

// Check whether a step kind represents a virtual terminal outcome card (Casus Afgerond / Casus Beëindigd)
export function isTerminalStepKind(kind: EditorStepKind): boolean {
  return kind === 'FINISH' || kind === 'RETRY';
}

// Check whether a node has a fixed title that cannot be renamed in the editor (spec 21)
export function isFixedTitleNode(node: Pick<EditorNode, 'isStart' | 'kind'>): boolean {
  return node.isStart || node.kind === 'FINISH' || node.kind === 'RETRY';
}

// Return the literal Dutch display label for a step kind (spec 21)
export function getStepKindLabel(kind: EditorStepKind): string {
  switch (kind) {
    case 'SITUATION':
      return 'Situatie';
    case 'QUESTION':
      return 'Vraag';
    case 'MULTIPLE_CHOICE':
      return 'Meerkeuzevraag';
    case 'DECISION':
      return 'Beslismoment';
    case 'FINISH':
      return 'Casus Afgerond';
    case 'RETRY':
      return 'Casus Beëindigd';
  }
}

// Truncate long answer option text for single-line edge pills with ellipsis (spec 21: ~18-20 chars)
export function truncateOptionLabel(text: string, maxChars = 19): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxChars - 1).trimEnd()}…`;
}

// Deep-clone a CaseEditorGraph so every graph mutation stays immutable and undo snapshots stay isolated
function cloneGraph(graph: CaseEditorGraph): CaseEditorGraph {
  return {
    startNodeId: graph.startNodeId,
    startQuestionId: graph.startQuestionId,
    nodes: graph.nodes.map((node) => ({
      ...node,
      options: node.options.map((option) => ({ ...option })),
    })),
  };
}

// Remove any virtual FINISH/RETRY cards that are no longer targeted by any option
function pruneUnreferencedTerminalNodes(graph: CaseEditorGraph): CaseEditorGraph {
  const referencedTargets = new Set<string>();
  if (graph.startQuestionId) {
    referencedTargets.add(graph.startQuestionId);
  }
  for (const node of graph.nodes) {
    for (const option of node.options) {
      if (option.nextNodeId) {
        referencedTargets.add(option.nextNodeId);
      }
    }
  }

  return {
    ...graph,
    nodes: graph.nodes.filter(
      (node) => !isTerminalStepKind(node.kind) || referencedTargets.has(node.id),
    ),
  };
}

// Pick the next short placeholder label (Optie A, Optie B, ...) for a new Beslismoment branch
function getNextPlaceholderOptionText(existingCount: number): string {
  const alphabetIndex = existingCount % 26;
  const letter = String.fromCharCode(65 + alphabetIndex);
  return existingCount < 26 ? `Optie ${letter}` : `Optie ${existingCount + 1}`;
}

// Build an EditorNode graph from CMS Case, Question, and Option DTOs (spec 21)
export function buildCaseGraph(
  startQuestionUuid: string | null,
  questions: SourceQuestionRecord[],
  options: SourceOptionRecord[],
): CaseEditorGraph {
  const optionsByQuestion = new Map<string, SourceOptionRecord[]>();
  for (const option of options) {
    const existing = optionsByQuestion.get(option.question_uuid) ?? [];
    existing.push(option);
    optionsByQuestion.set(option.question_uuid, existing);
  }

  const questionIds = new Set(questions.map((q) => q.uuid));
  const nodes: EditorNode[] = [
    {
      id: SITUATION_NODE_ID,
      kind: 'SITUATION',
      title: 'Situatie',
      description: null,
      isStart: true,
      isBranching: false,
      options: [],
    },
  ];

  const counts: Record<'QUESTION' | 'MULTIPLE_CHOICE' | 'DECISION', number> = {
    QUESTION: 0,
    MULTIPLE_CHOICE: 0,
    DECISION: 0,
  };

  for (const question of questions) {
    const rawOptions = [...(optionsByQuestion.get(question.uuid) ?? [])].sort(
      (left, right) => left.sort_index - right.sort_index,
    );

    // Derive branching when is_branching is omitted by checking whether options target >= 2 distinct outcomes
    const distinctOutcomes = new Set<string>();
    for (const opt of rawOptions) {
      if (opt.next_question_uuid && questionIds.has(opt.next_question_uuid)) {
        distinctOutcomes.add(opt.next_question_uuid);
      } else if (opt.ends_case) {
        distinctOutcomes.add(opt.is_correct ? 'FINISH' : 'RETRY');
      }
    }

    const isBranching =
      typeof question.is_branching === 'boolean'
        ? question.is_branching
        : distinctOutcomes.size >= 2;

    const kind: EditorStepKind = isBranching
      ? 'DECISION'
      : question.type === 'MULTIPLE_CHOICE'
        ? 'MULTIPLE_CHOICE'
        : 'QUESTION';

    counts[kind] += 1;
    const defaultTitle = `${getStepKindLabel(kind)} ${counts[kind]}`;
    const trimmedTitle = question.title?.trim() ?? '';

    let finishCardId: string | null = null;
    let retryCardId: string | null = null;

    const mappedOptions: EditorOption[] = rawOptions.map((opt, index) => {
      let nextNodeId: string | null = null;

      if (opt.next_question_uuid && questionIds.has(opt.next_question_uuid)) {
        nextNodeId = opt.next_question_uuid;
      } else if (opt.ends_case) {
        if (opt.is_correct) {
          if (!finishCardId) {
            finishCardId = `end-finish-${question.uuid}`;
            nodes.push({
              id: finishCardId,
              kind: 'FINISH',
              title: 'Casus Afgerond',
              description: null,
              isStart: false,
              isBranching: false,
              options: [],
            });
          }
          nextNodeId = finishCardId;
        } else {
          if (!retryCardId) {
            retryCardId = `end-retry-${question.uuid}`;
            nodes.push({
              id: retryCardId,
              kind: 'RETRY',
              title: 'Casus Beëindigd',
              description: null,
              isStart: false,
              isBranching: false,
              options: [],
            });
          }
          nextNodeId = retryCardId;
        }
      }

      return {
        id: opt.uuid,
        text: opt.text?.trim() || getNextPlaceholderOptionText(index),
        isCorrect: opt.is_correct,
        assessment: opt.assessment ?? null,
        endsCase: opt.ends_case,
        nextNodeId,
        explanation: opt.explanation ?? null,
        imageUuid: opt.image_uuid ?? null,
        sortIndex: opt.sort_index,
      };
    });

    nodes.push({
      id: question.uuid,
      kind,
      apiQuestionType: question.type,
      optionSortType: question.option_sort_type,
      title: trimmedTitle.length > 0 ? trimmedTitle : defaultTitle,
      description: question.description ?? null,
      isStart: false,
      isBranching,
      options: mappedOptions,
    });
  }

  const validStartId =
    startQuestionUuid && questionIds.has(startQuestionUuid) ? startQuestionUuid : null;

  return {
    startNodeId: SITUATION_NODE_ID,
    startQuestionId: validStartId,
    nodes,
  };
}

// Derive grouped visual edges from Situatie -> startQuestionId and each question's options[] (spec 21)
export function deriveGroupedEdges(graph: CaseEditorGraph): GroupedEdge[] {
  const nodeIds = new Set(graph.nodes.map((node) => node.id));
  const grouped = new Map<string, GroupedEdge>();

  if (graph.startQuestionId && nodeIds.has(graph.startQuestionId)) {
    const key = `${graph.startNodeId}__${graph.startQuestionId}`;
    grouped.set(key, {
      key,
      fromId: graph.startNodeId,
      toId: graph.startQuestionId,
      optionIds: [],
      labels: [],
    });
  }

  for (const node of graph.nodes) {
    if (node.isStart || isTerminalStepKind(node.kind)) {
      continue;
    }

    for (const option of node.options) {
      if (!option.nextNodeId || !nodeIds.has(option.nextNodeId)) {
        continue;
      }

      const key = `${node.id}__${option.nextNodeId}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.optionIds.push(option.id);
        if (node.isBranching) {
          existing.labels.push(option.text);
        }
      } else {
        grouped.set(key, {
          key,
          fromId: node.id,
          toId: option.nextNodeId,
          optionIds: [option.id],
          labels: node.isBranching ? [option.text] : [],
        });
      }
    }
  }

  return Array.from(grouped.values());
}

// Compute the set of node IDs reachable from Situatie via BFS (spec 21)
export function getReachableNodeIds(graph: CaseEditorGraph): Set<string> {
  const reachable = new Set<string>([graph.startNodeId]);
  const edges = deriveGroupedEdges(graph);
  const queue: string[] = [graph.startNodeId];

  while (queue.length > 0) {
    const currentId = queue.shift() as string;
    for (const edge of edges) {
      if (edge.fromId === currentId && !reachable.has(edge.toId)) {
        reachable.add(edge.toId);
        queue.push(edge.toId);
      }
    }
  }

  return reachable;
}

// Return true when adding an arrow fromId -> toId would create a self-loop or cycle back to an ancestor (spec 21)
export function wouldCreateCycle(graph: CaseEditorGraph, fromId: string, toId: string): boolean {
  if (fromId === toId) {
    return true;
  }

  const edges = deriveGroupedEdges(graph);
  const visited = new Set<string>([toId]);
  const queue: string[] = [toId];

  while (queue.length > 0) {
    const currentId = queue.shift() as string;
    if (currentId === fromId) {
      return true;
    }
    for (const edge of edges) {
      if (edge.fromId === currentId && !visited.has(edge.toId)) {
        visited.add(edge.toId);
        queue.push(edge.toId);
      }
    }
  }

  return false;
}

// Check whether a case graph is structurally complete and ready to publish (spec 21)
export function evaluatePublishReadiness(graph: CaseEditorGraph): PublishReadiness {
  const reachable = getReachableNodeIds(graph);
  const orphanNodeIds = graph.nodes
    .filter((node) => !reachable.has(node.id))
    .map((node) => node.id);

  let unlinkedOptionCount = 0;
  for (const node of graph.nodes) {
    if (!node.isBranching) {
      continue;
    }
    for (const option of node.options) {
      if (!option.nextNodeId && !option.endsCase) {
        unlinkedOptionCount += 1;
      }
    }
  }

  const hasReachableFinish = graph.nodes.some(
    (node) => node.kind === 'FINISH' && reachable.has(node.id),
  );

  const reasons: string[] = [];
  if (orphanNodeIds.length > 0) {
    reasons.push(
      `${orphanNodeIds.length} losgekoppelde ${orphanNodeIds.length === 1 ? 'stap' : 'stappen'}`,
    );
  }
  if (unlinkedOptionCount > 0) {
    reasons.push(
      `${unlinkedOptionCount} niet-gekoppelde ${unlinkedOptionCount === 1 ? 'antwoordoptie' : 'antwoordopties'}`,
    );
  }
  if (!hasReachableFinish) {
    reasons.push('geen bereikbare Casus Afgerond');
  }

  return {
    ready: reasons.length === 0,
    orphanNodeIds,
    unlinkedOptionCount,
    hasReachableFinish,
    reasons,
  };
}

// Check whether a non-terminal linear node (or Situatie) currently has any outgoing connection
export function hasOutgoingConnection(graph: CaseEditorGraph, nodeId: string): boolean {
  if (nodeId === graph.startNodeId) {
    return graph.startQuestionId !== null;
  }
  const node = graph.nodes.find((item) => item.id === nodeId);
  if (!node) {
    return false;
  }
  return node.options.some((option) => option.nextNodeId !== null || option.endsCase);
}

// Create a fresh EditorNode matching one of the 5 addable choices in the Stappen modal (spec 21)
function buildNewNode(graph: CaseEditorGraph, choiceKey: AddableStepKey): EditorNode {
  const choice = ADDABLE_STEP_CHOICES.find((item) => item.key === choiceKey) ?? ADDABLE_STEP_CHOICES[0];

  if (choice.isTerminal) {
    const prefix = choice.key === 'FINISH' ? 'end-finish' : 'end-retry';
    return {
      id: createTempId(prefix),
      kind: choice.key,
      title: choice.label,
      description: null,
      isStart: false,
      isBranching: false,
      options: [],
    };
  }

  const existingSameKind = graph.nodes.filter((item) => item.kind === choice.key).length;
  return {
    id: createTempId('q'),
    kind: choice.key,
    apiQuestionType: choice.apiQuestionType ?? 'TRUE_FALSE',
    optionSortType: 'INDEX',
    title: `${choice.label} ${existingSameKind + 1}`,
    description: null,
    isStart: false,
    isBranching: choice.isBranching,
    options: [],
  };
}

// Ensure a linear question has a default correct option wired to targetId (or endsCase for virtual end cards)
function wireLinearQuestionToTarget(
  node: EditorNode,
  targetNode: EditorNode,
): void {
  const isFinish = targetNode.kind === 'FINISH';
  const isRetry = targetNode.kind === 'RETRY';
  const endsCase = isFinish || isRetry;
  const isCorrect = !isRetry;

  if (node.options.length === 0) {
    node.options.push({
      id: createTempId('opt'),
      text: 'Antwoord',
      isCorrect,
      endsCase,
      nextNodeId: targetNode.id,
      explanation: null,
      imageUuid: null,
      sortIndex: 0,
    });
    return;
  }

  // Update the first correct option (or first option if none are correct) to carry the linear transition
  const targetOption = node.options.find((opt) => opt.isCorrect) ?? node.options[0];
  targetOption.nextNodeId = targetNode.id;
  targetOption.endsCase = endsCase;
  targetOption.isCorrect = isCorrect;
}

// Insert a new non-terminal step between fromId and toId while preserving branch labels on fromId (spec 21)
export function insertStepOnEdge(
  graph: CaseEditorGraph,
  fromId: string,
  toId: string,
  choiceKey: Exclude<AddableStepKey, 'FINISH' | 'RETRY'>,
): { graph: CaseEditorGraph; createdNodeId: string } {
  const next = cloneGraph(graph);
  const targetNode = next.nodes.find((item) => item.id === toId);
  if (!targetNode) {
    return { graph, createdNodeId: '' };
  }

  const created = buildNewNode(next, choiceKey);
  next.nodes.push(created);

  // Wire fromId -> created
  if (fromId === next.startNodeId) {
    next.startQuestionId = created.id;
  } else {
    const fromNode = next.nodes.find((item) => item.id === fromId);
    if (fromNode) {
      for (const option of fromNode.options) {
        if (option.nextNodeId === toId) {
          option.nextNodeId = created.id;
          option.endsCase = false;
          option.isCorrect = true;
        }
      }
    }
  }

  // Wire created -> toId
  if (created.isBranching) {
    const isFinish = targetNode.kind === 'FINISH';
    const isRetry = targetNode.kind === 'RETRY';
    created.options.push({
      id: createTempId('opt'),
      text: 'Optie A',
      isCorrect: !isRetry,
      endsCase: isFinish || isRetry,
      nextNodeId: targetNode.id,
      explanation: null,
      imageUuid: null,
      sortIndex: 0,
    });
  } else {
    wireLinearQuestionToTarget(created, targetNode);
  }

  return { graph: next, createdNodeId: created.id };
}

export type AddBranchPayload =
  | {
      mode: 'new';
      stepKey: AddableStepKey;
      existingOptionId?: string | null;
      newOptionText?: string;
    }
  | {
      mode: 'existing';
      targetNodeId: string;
      existingOptionId?: string | null;
      newOptionText?: string;
    };

// Add a branch from a Beslismoment or next step from Situatie / unconnected linear node (spec 21)
export function addBranchOrNextStep(
  graph: CaseEditorGraph,
  fromId: string,
  payload: AddBranchPayload,
): { graph: CaseEditorGraph; targetNodeId: string | null } {
  const next = cloneGraph(graph);
  const fromNode = next.nodes.find((item) => item.id === fromId);
  if (!fromNode || isTerminalStepKind(fromNode.kind)) {
    return { graph, targetNodeId: null };
  }

  let targetNode: EditorNode | undefined;

  if (payload.mode === 'existing') {
    if (
      payload.targetNodeId === next.startNodeId ||
      wouldCreateCycle(next, fromId, payload.targetNodeId)
    ) {
      return { graph, targetNodeId: null };
    }
    targetNode = next.nodes.find((item) => item.id === payload.targetNodeId);
    if (!targetNode) {
      return { graph, targetNodeId: null };
    }
  } else {
    // Situatie cannot point directly to a virtual FINISH/RETRY without at least one question
    if (fromNode.isStart && (payload.stepKey === 'FINISH' || payload.stepKey === 'RETRY')) {
      return { graph, targetNodeId: null };
    }
    targetNode = buildNewNode(next, payload.stepKey);
    next.nodes.push(targetNode);
  }

  if (fromNode.isStart) {
    next.startQuestionId = targetNode.id;
    return { graph: next, targetNodeId: targetNode.id };
  }

  if (!fromNode.isBranching) {
    wireLinearQuestionToTarget(fromNode, targetNode);
    return { graph: next, targetNodeId: targetNode.id };
  }

  const isFinish = targetNode.kind === 'FINISH';
  const isRetry = targetNode.kind === 'RETRY';
  const endsCase = isFinish || isRetry;
  const isCorrect = !isRetry;

  // Reuse a specified or first unlinked Beslismoment option silently, otherwise create a placeholder option
  const trimmedText = payload.newOptionText?.trim() ?? '';
  const reusableOption = payload.existingOptionId
    ? fromNode.options.find((opt) => opt.id === payload.existingOptionId)
    : payload.existingOptionId === undefined && trimmedText.length === 0
      ? fromNode.options.find((opt) => !opt.nextNodeId && !opt.endsCase)
      : undefined;

  if (reusableOption) {
    reusableOption.nextNodeId = targetNode.id;
    reusableOption.endsCase = endsCase;
    reusableOption.isCorrect = isCorrect;
  } else {
    const optionText =
      trimmedText.length > 0
        ? trimmedText
        : getNextPlaceholderOptionText(fromNode.options.length);
    fromNode.options.push({
      id: createTempId('opt'),
      text: optionText,
      isCorrect,
      endsCase,
      nextNodeId: targetNode.id,
      explanation: null,
      imageUuid: null,
      sortIndex: fromNode.options.length,
    });
  }

  return { graph: next, targetNodeId: targetNode.id };
}

// Remove an arrow link without deleting either step or any written Beslismoment answer text (spec 21)
export function unlinkEdge(
  graph: CaseEditorGraph,
  fromId: string,
  toId: string,
  optionIdOrAll: string | 'ALL' = 'ALL',
): CaseEditorGraph {
  const next = cloneGraph(graph);

  if (fromId === next.startNodeId) {
    if (next.startQuestionId === toId) {
      next.startQuestionId = null;
    }
    return pruneUnreferencedTerminalNodes(next);
  }

  const fromNode = next.nodes.find((item) => item.id === fromId);
  if (!fromNode) {
    return graph;
  }

  for (const option of fromNode.options) {
    const matchesTarget = option.nextNodeId === toId;
    const matchesOption = optionIdOrAll === 'ALL' || option.id === optionIdOrAll;
    if (matchesTarget && matchesOption) {
      option.nextNodeId = null;
      option.endsCase = false;
    }
  }

  return pruneUnreferencedTerminalNodes(next);
}

// Check whether adding a directed connection from sourceId to targetId satisfies strict-DAG and outgoing-edge rules (spec 21)
export function canConnectNodes(
  graph: CaseEditorGraph,
  sourceId: string,
  targetId: string,
): boolean {
  if (sourceId === targetId) {
    return false;
  }
  const sourceNode = graph.nodes.find((item) => item.id === sourceId);
  const targetNode = graph.nodes.find((item) => item.id === targetId);
  if (!sourceNode || !targetNode || targetNode.isStart || isTerminalStepKind(sourceNode.kind)) {
    return false;
  }
  if (sourceNode.isStart && isTerminalStepKind(targetNode.kind)) {
    return false;
  }
  if (!sourceNode.isBranching && hasOutgoingConnection(graph, sourceNode.id)) {
    return false;
  }
  return !wouldCreateCycle(graph, sourceNode.id, targetNode.id);
}

// Return reachable nodes that can adopt a disconnected (Losgekoppeld) step without creating a cycle (spec 21)
export function getReattachCandidates(
  graph: CaseEditorGraph,
  orphanNode: EditorNode,
): EditorNode[] {
  const reachableIds = getReachableNodeIds(graph);
  return graph.nodes.filter(
    (candidate) => reachableIds.has(candidate.id) && canConnectNodes(graph, candidate.id, orphanNode.id),
  );
}

// Reattach a disconnected (Losgekoppeld) step to an eligible reachable parent without creating a cycle (spec 21)
export function reattachOrphanStep(
  graph: CaseEditorGraph,
  orphanId: string,
  parentId: string,
): CaseEditorGraph {
  if (orphanId === graph.startNodeId || wouldCreateCycle(graph, parentId, orphanId)) {
    return graph;
  }

  const parentNode = graph.nodes.find((item) => item.id === parentId);
  if (!parentNode) {
    return graph;
  }

  const firstUnlinked = parentNode.isBranching
    ? parentNode.options.find((opt) => !opt.nextNodeId && !opt.endsCase)
    : undefined;

  return addBranchOrNextStep(graph, parentId, {
    mode: 'existing',
    targetNodeId: orphanId,
    existingOptionId: firstUnlinked?.id ?? null,
  }).graph;
}

// Rename any non-fixed question step (Situatie, Casus Afgerond, Casus Beëindigd stay fixed) (spec 21)
export function renameStep(graph: CaseEditorGraph, nodeId: string, nextTitle: string): CaseEditorGraph {
  const trimmed = nextTitle.trim();
  if (trimmed.length === 0) {
    return graph;
  }

  const next = cloneGraph(graph);
  const target = next.nodes.find((item) => item.id === nodeId);
  if (!target || isFixedTitleNode(target)) {
    return graph;
  }

  target.title = trimmed;
  return next;
}

// Swap any two non-start steps while preserving Beslismoment written answers and unlinking incompatible arrows (spec 21)
export function swapNonStartSteps(
  graph: CaseEditorGraph,
  idA: string,
  idB: string,
): CaseEditorGraph {
  if (idA === idB || idA === graph.startNodeId || idB === graph.startNodeId) {
    return graph;
  }

  const next = cloneGraph(graph);
  const nodeA = next.nodes.find((item) => item.id === idA);
  const nodeB = next.nodes.find((item) => item.id === idB);
  if (!nodeA || !nodeB) {
    return graph;
  }

  // Trade incoming pointers everywhere in the graph
  if (next.startQuestionId === idA) {
    next.startQuestionId = idB;
  } else if (next.startQuestionId === idB) {
    next.startQuestionId = idA;
  }

  for (const node of next.nodes) {
    for (const option of node.options) {
      if (option.nextNodeId === idA) {
        option.nextNodeId = idB;
      } else if (option.nextNodeId === idB) {
        option.nextNodeId = idA;
      }
    }
  }

  // Keep each step's own written options; swap outgoing targets only when both steps share the same structural kind
  const sameKind =
    nodeA.isBranching === nodeB.isBranching &&
    isTerminalStepKind(nodeA.kind) === isTerminalStepKind(nodeB.kind);

  if (sameKind && !isTerminalStepKind(nodeA.kind)) {
    const aTargets = nodeA.options.map((opt) => ({
      nextNodeId: opt.nextNodeId,
      endsCase: opt.endsCase,
      isCorrect: opt.isCorrect,
    }));
    const bTargets = nodeB.options.map((opt) => ({
      nextNodeId: opt.nextNodeId,
      endsCase: opt.endsCase,
      isCorrect: opt.isCorrect,
    }));

    nodeA.options.forEach((opt, index) => {
      const swapped = bTargets[index];
      opt.nextNodeId = swapped ? swapped.nextNodeId : null;
      opt.endsCase = swapped ? swapped.endsCase : false;
      if (swapped) {
        opt.isCorrect = swapped.isCorrect;
      }
    });
    nodeB.options.forEach((opt, index) => {
      const swapped = aTargets[index];
      opt.nextNodeId = swapped ? swapped.nextNodeId : null;
      opt.endsCase = swapped ? swapped.endsCase : false;
      if (swapped) {
        opt.isCorrect = swapped.isCorrect;
      }
    });
  } else if (!sameKind) {
    // Incompatible step types swapped: unlink outgoing connections cleanly while preserving written option text
    for (const node of [nodeA, nodeB]) {
      for (const option of node.options) {
        option.nextNodeId = null;
        option.endsCase = false;
      }
    }
  }

  // Strip any accidental self-loops and remove orphaned terminal cards
  for (const node of next.nodes) {
    for (const option of node.options) {
      if (option.nextNodeId === node.id) {
        option.nextNodeId = null;
        option.endsCase = false;
      }
    }
  }

  // Ensure Situatie does not point to a terminal card after swapping a question with a terminal card
  if (next.startQuestionId) {
    const startTarget = next.nodes.find((item) => item.id === next.startQuestionId);
    if (startTarget && isTerminalStepKind(startTarget.kind)) {
      next.startQuestionId = null;
    }
  }

  return pruneUnreferencedTerminalNodes(next);
}

// Delete a non-start step: auto-bridge linear steps, disconnect downstream of Beslismoment, or clear terminal end flags (spec 21)
export function deleteStep(graph: CaseEditorGraph, nodeId: string): CaseEditorGraph {
  if (nodeId === graph.startNodeId) {
    return graph;
  }

  const next = cloneGraph(graph);
  const target = next.nodes.find((item) => item.id === nodeId);
  if (!target) {
    return graph;
  }

  // Linear non-terminal step with 1 outgoing target auto-bridges incoming pointers to that next target
  let bridgeTargetId: string | null = null;
  let bridgeTargetIsTerminal = false;
  let bridgeTargetIsRetry = false;

  if (!target.isBranching && !isTerminalStepKind(target.kind)) {
    const outgoingTargets = Array.from(
      new Set(target.options.map((opt) => opt.nextNodeId).filter((id): id is string => id !== null)),
    );
    if (outgoingTargets.length === 1) {
      const candidate = next.nodes.find((item) => item.id === outgoingTargets[0]);
      if (candidate) {
        bridgeTargetId = candidate.id;
        bridgeTargetIsTerminal = isTerminalStepKind(candidate.kind);
        bridgeTargetIsRetry = candidate.kind === 'RETRY';
      }
    }
  }

  // Update Situatie -> startQuestionId (do not bridge Situatie directly to a terminal card)
  if (next.startQuestionId === nodeId) {
    next.startQuestionId = bridgeTargetId && !bridgeTargetIsTerminal ? bridgeTargetId : null;
  }

  // Update incoming options on all remaining questions while keeping written Beslismoment answers intact
  for (const node of next.nodes) {
    if (node.id === nodeId) {
      continue;
    }
    for (const option of node.options) {
      if (option.nextNodeId !== nodeId) {
        continue;
      }
      if (bridgeTargetId && bridgeTargetId !== node.id) {
        option.nextNodeId = bridgeTargetId;
        option.endsCase = bridgeTargetIsTerminal;
        option.isCorrect = !bridgeTargetIsRetry;
      } else {
        option.nextNodeId = null;
        option.endsCase = false;
      }
    }
  }

  next.nodes = next.nodes.filter((item) => item.id !== nodeId);
  return pruneUnreferencedTerminalNodes(next);
}

// Compute deterministic left-to-right node coordinates using Dagre, placing disconnected steps neatly to the right (spec 21)
export function computeDagreLayout(graph: CaseEditorGraph): DagreLayoutResult {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    rankdir: 'LR',
    nodesep: 56,
    ranksep: 96,
    marginx: 32,
    marginy: 48,
  });

  const reachable = getReachableNodeIds(graph);
  const edges = deriveGroupedEdges(graph);

  for (const node of graph.nodes) {
    if (reachable.has(node.id)) {
      dagreGraph.setNode(node.id, { width: GRAPH_NODE_WIDTH, height: GRAPH_NODE_HEIGHT });
    }
  }
  for (const edge of edges) {
    if (reachable.has(edge.fromId) && reachable.has(edge.toId)) {
      dagreGraph.setEdge(edge.fromId, edge.toId);
    }
  }

  dagre.layout(dagreGraph);

  const positions: Record<string, { x: number; y: number }> = {};
  let maxReachableX = 32;

  for (const node of graph.nodes) {
    if (!reachable.has(node.id)) {
      continue;
    }
    const positioned = dagreGraph.node(node.id);
    const x = Math.round(positioned.x - GRAPH_NODE_WIDTH / 2);
    const y = Math.round(positioned.y - GRAPH_NODE_HEIGHT / 2);
    positions[node.id] = { x, y };
    maxReachableX = Math.max(maxReachableX, x + GRAPH_NODE_WIDTH);
  }

  // Lay out disconnected (Losgekoppeld) steps cleanly to the right of the main flowchart
  const orphans = graph.nodes.filter((node) => !reachable.has(node.id));
  if (orphans.length > 0) {
    const orphanGraph = new dagre.graphlib.Graph();
    orphanGraph.setDefaultEdgeLabel(() => ({}));
    orphanGraph.setGraph({
      rankdir: 'LR',
      nodesep: 52,
      ranksep: 88,
      marginx: 0,
      marginy: 48,
    });

    const orphanIds = new Set(orphans.map((node) => node.id));
    for (const orphan of orphans) {
      orphanGraph.setNode(orphan.id, { width: GRAPH_NODE_WIDTH, height: GRAPH_NODE_HEIGHT });
    }
    for (const edge of edges) {
      if (orphanIds.has(edge.fromId) && orphanIds.has(edge.toId)) {
        orphanGraph.setEdge(edge.fromId, edge.toId);
      }
    }

    dagre.layout(orphanGraph);
    const offsetX = maxReachableX + 120;
    for (const orphan of orphans) {
      const positioned = orphanGraph.node(orphan.id);
      positions[orphan.id] = {
        x: Math.round(offsetX + positioned.x - GRAPH_NODE_WIDTH / 2),
        y: Math.round(positioned.y - GRAPH_NODE_HEIGHT / 2),
      };
    }
  }

  // Order IDs left-to-right, then top-to-bottom for mobile outline and predictable keyboard traversal
  const orderedIds = [...graph.nodes]
    .sort((left, right) => {
      const posA = positions[left.id] ?? { x: 0, y: 0 };
      const posB = positions[right.id] ?? { x: 0, y: 0 };
      if (posA.x !== posB.x) {
        return posA.x - posB.x;
      }
      return posA.y - posB.y;
    })
    .map((node) => node.id);

  return { positions, orderedIds };
}

export type OrderedStepNavItem = {
  stepId: string;
  kind: 'INTRO' | EditorStepKind;
  title: string;
};

// Build deterministic step sequence (Introductie first, then Dagre left-to-right order) for bottom paging (spec 23)
export function buildOrderedStepSequence(graph: CaseEditorGraph): OrderedStepNavItem[] {
  const { orderedIds } = computeDagreLayout(graph);
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const items: OrderedStepNavItem[] = [
    {
      stepId: INTRO_STEP_ID,
      kind: 'INTRO',
      title: 'Introductie',
    },
  ];

  for (const nodeId of orderedIds) {
    const node = nodeById.get(nodeId);
    if (node) {
      items.push({
        stepId: node.id,
        kind: node.kind,
        title: node.title,
      });
    }
  }

  return items;
}
