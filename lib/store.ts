import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import {
  Pattern,
  AtomPattern,
  CompoundPattern,
  SequencePattern,
  Level,
  ArrangementItem,
  TransportState,
  SelectionState,
  CompiledEvent,
  OperatorType,
  AtomType,
  isCompoundPattern,
  isSequencePattern,
  isAtomPattern,
  isOperatorData,
  isNoteData,
  isHitData,
} from './types';

// Default operator IDs (Level 0)
export const OPERATOR_ADD_ID = 'op-add';
export const OPERATOR_COMPOSE_ID = 'op-compose';
export const OPERATOR_SUBTRACT_ID = 'op-subtract';

// Create default operator atoms
function createOperatorAtom(id: string, name: string, operatorType: OperatorType): AtomPattern {
  return {
    id,
    name,
    level: 0,
    type: 'atom',
    atomType: 'operator',
    atomData: { operatorType },
    length: 0, // Operators don't have length
    position: 0,
  };
}

// Default operators at Level 0
const defaultOperators: AtomPattern[] = [
  createOperatorAtom(OPERATOR_ADD_ID, 'Add', 'add'),
  createOperatorAtom(OPERATOR_COMPOSE_ID, 'Compose', 'compose'),
  createOperatorAtom(OPERATOR_SUBTRACT_ID, 'Subtract', 'subtract'),
];

// Default Level 0
const operatorLevel: Level = {
  id: 'level-0',
  number: 0,
  name: 'Operators',
  isEditable: false,
};

interface PatternStore {
  // Data
  patterns: Record<string, Pattern>;
  levels: Level[];
  arrangement: ArrangementItem[];

  // Transport
  transport: TransportState;

  // Selection
  selection: SelectionState;

  // Compiled cache (pattern id -> compiled events)
  compiledCache: Record<string, CompiledEvent[]>;

  // Dependency graph (pattern id -> set of dependent pattern ids)
  dependencyGraph: Record<string, Set<string>>;

  // Actions - Levels
  addLevel: () => void;
  selectLevel: (levelId: string) => void;

  // Actions - Patterns
  createAtomPattern: (
    levelNumber: number,
    atomType: AtomType,
    name: string,
    data: Partial<{ pitch: number; velocity: number; duration: number; position: number }>
  ) => string;
  createSequencePattern: (levelNumber: number, name: string) => string;
  createCompoundPattern: (
    levelNumber: number,
    name: string,
    inputAId: string,
    inputBId: string,
    operatorId: string
  ) => string;
  updatePattern: (patternId: string, updates: Partial<Pattern>) => void;
  deletePattern: (patternId: string) => void;
  selectPattern: (patternId: string | null) => void;

  // Actions - Sequence editing
  addToSequence: (sequenceId: string, patternId: string, index?: number) => void;
  removeFromSequence: (sequenceId: string, index: number) => void;
  reorderSequence: (sequenceId: string, fromIndex: number, toIndex: number) => void;

  // Actions - Arrangement
  addToArrangement: (patternId: string, startBeat: number, duration?: number) => string;
  updateArrangementItem: (itemId: string, updates: Partial<ArrangementItem>) => void;
  removeFromArrangement: (itemId: string) => void;

  // Actions - Transport
  setPlaying: (isPlaying: boolean) => void;
  setBpm: (bpm: number) => void;
  setCurrentBeat: (beat: number) => void;
  toggleLoop: () => void;

  // Actions - Focus
  setFocusedArea: (area: 'canvas' | 'arrangement') => void;

  // Computed
  getPatternsForLevel: (levelNumber: number) => Pattern[];
  getAvailablePatternsForLevel: (levelNumber: number) => Pattern[];
  getOperators: () => AtomPattern[];
  compilePattern: (patternId: string) => CompiledEvent[];
  compileArrangement: () => CompiledEvent[];
  getDependents: (patternId: string) => string[];

  // Internal
  invalidateCache: (patternId: string) => void;
  rebuildDependencyGraph: () => void;
}

export const usePatternStore = create<PatternStore>((set, get) => ({
  // Initial state
  patterns: Object.fromEntries(defaultOperators.map(op => [op.id, op])),
  levels: [operatorLevel],
  arrangement: [],

  transport: {
    isPlaying: false,
    bpm: 120,
    currentBeat: 0,
    loopEnabled: true,
  },

  selection: {
    selectedLevelId: null,
    selectedPatternId: null,
    focusedArea: 'canvas',
  },

  compiledCache: {},
  dependencyGraph: {},

  // Level actions
  addLevel: () => {
    const levels = get().levels;
    const newLevelNumber = levels.length;
    const newLevel: Level = {
      id: `level-${newLevelNumber}`,
      number: newLevelNumber,
      name: `Level ${newLevelNumber}`,
      isEditable: true,
    };
    set({
      levels: [...levels, newLevel],
      selection: { ...get().selection, selectedLevelId: newLevel.id }
    });
  },

  selectLevel: (levelId: string) => {
    set({
      selection: {
        ...get().selection,
        selectedLevelId: levelId,
        selectedPatternId: null,
      }
    });
  },

  // Pattern actions
  createAtomPattern: (levelNumber, atomType, name, data) => {
    const id = uuidv4();
    let atomData;
    let length = 1;
    let position = data.position ?? 0;

    switch (atomType) {
      case 'hit':
        atomData = {
          velocity: data.velocity ?? 1,
          duration: data.duration ?? 0.1,
        };
        length = data.duration ?? 1;
        break;
      case 'note':
        atomData = {
          pitch: data.pitch ?? 60, // Middle C
          velocity: data.velocity ?? 1,
          duration: data.duration ?? 1,
        };
        length = data.duration ?? 1;
        break;
      case 'rest':
        atomData = {
          duration: data.duration ?? 1,
        };
        length = data.duration ?? 1;
        break;
      default:
        throw new Error(`Cannot create atom of type: ${atomType}`);
    }

    const pattern: AtomPattern = {
      id,
      name,
      level: levelNumber,
      type: 'atom',
      atomType,
      atomData,
      length,
      position,
    };

    set({
      patterns: { ...get().patterns, [id]: pattern },
    });

    return id;
  },

  createSequencePattern: (levelNumber, name) => {
    const id = uuidv4();
    const pattern: SequencePattern = {
      id,
      name,
      level: levelNumber,
      type: 'sequence',
      children: [],
      length: 0,
    };

    set({
      patterns: { ...get().patterns, [id]: pattern },
    });

    return id;
  },

  createCompoundPattern: (levelNumber, name, inputAId, inputBId, operatorId) => {
    const { patterns } = get();
    const inputA = patterns[inputAId];
    const inputB = patterns[inputBId];
    const operator = patterns[operatorId];

    if (!inputA || !inputB || !operator) {
      throw new Error('Invalid input or operator reference');
    }

    if (inputA.level >= levelNumber || inputB.level >= levelNumber) {
      throw new Error('Inputs must be from lower levels');
    }

    if (!isAtomPattern(operator) || operator.atomType !== 'operator') {
      throw new Error('Operator must be an operator atom');
    }

    // Calculate length based on operator type
    let length: number;
    const opData = operator.atomData;
    if (isOperatorData(opData)) {
      switch (opData.operatorType) {
        case 'compose':
          length = inputA.length + inputB.length;
          break;
        case 'add':
        case 'subtract':
        default:
          length = Math.max(inputA.length, inputB.length);
          break;
      }
    } else {
      length = Math.max(inputA.length, inputB.length);
    }

    const id = uuidv4();
    const pattern: CompoundPattern = {
      id,
      name,
      level: levelNumber,
      type: 'compound',
      inputA: inputAId,
      inputB: inputBId,
      operator: operatorId,
      length,
    };

    set({
      patterns: { ...get().patterns, [id]: pattern },
    });

    // Rebuild dependency graph and invalidate cache
    get().rebuildDependencyGraph();

    return id;
  },

  updatePattern: (patternId, updates) => {
    const pattern = get().patterns[patternId];
    if (!pattern) return;

    // Don't allow updating level 0 operators
    if (pattern.level === 0) return;

    const updatedPattern = { ...pattern, ...updates } as Pattern;

    set({
      patterns: { ...get().patterns, [patternId]: updatedPattern },
    });

    // Invalidate this pattern and all dependents
    get().invalidateCache(patternId);
  },

  deletePattern: (patternId) => {
    const pattern = get().patterns[patternId];
    if (!pattern || pattern.level === 0) return;

    // Check if any other patterns depend on this one
    const dependents = get().getDependents(patternId);
    if (dependents.length > 0) {
      console.warn('Cannot delete pattern with dependents');
      return;
    }

    const { [patternId]: _, ...remainingPatterns } = get().patterns;

    // Remove from arrangement
    const arrangement = get().arrangement.filter(item => item.patternId !== patternId);

    set({
      patterns: remainingPatterns,
      arrangement,
      selection: get().selection.selectedPatternId === patternId
        ? { ...get().selection, selectedPatternId: null }
        : get().selection,
    });

    get().rebuildDependencyGraph();
  },

  selectPattern: (patternId) => {
    set({
      selection: { ...get().selection, selectedPatternId: patternId },
    });
  },

  // Sequence editing actions
  addToSequence: (sequenceId, patternId, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];
    const child = patterns[patternId];

    if (!sequence || !isSequencePattern(sequence)) {
      console.warn('Not a sequence pattern');
      return;
    }
    if (!child) {
      console.warn('Child pattern not found');
      return;
    }
    if (child.level >= sequence.level) {
      console.warn('Child must be from a lower level');
      return;
    }

    const newChildren = [...sequence.children];
    if (index !== undefined && index >= 0 && index <= newChildren.length) {
      newChildren.splice(index, 0, patternId);
    } else {
      newChildren.push(patternId);
    }

    // Recalculate length (sum of all children)
    const newLength = newChildren.reduce((sum, id) => {
      const p = patterns[id];
      return sum + (p?.length || 0);
    }, 0);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      length: newLength,
    };

    set({
      patterns: { ...patterns, [sequenceId]: updatedSequence },
    });

    get().invalidateCache(sequenceId);
    get().rebuildDependencyGraph();
  },

  removeFromSequence: (sequenceId, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if (index < 0 || index >= sequence.children.length) return;

    const newChildren = sequence.children.filter((_, i) => i !== index);

    // Recalculate length
    const newLength = newChildren.reduce((sum, id) => {
      const p = patterns[id];
      return sum + (p?.length || 0);
    }, 0);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      length: newLength,
    };

    set({
      patterns: { ...patterns, [sequenceId]: updatedSequence },
    });

    get().invalidateCache(sequenceId);
    get().rebuildDependencyGraph();
  },

  reorderSequence: (sequenceId, fromIndex, toIndex) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if (fromIndex < 0 || fromIndex >= sequence.children.length) return;
    if (toIndex < 0 || toIndex >= sequence.children.length) return;
    if (fromIndex === toIndex) return;

    const newChildren = [...sequence.children];
    const [moved] = newChildren.splice(fromIndex, 1);
    newChildren.splice(toIndex, 0, moved);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
    };

    set({
      patterns: { ...patterns, [sequenceId]: updatedSequence },
    });

    get().invalidateCache(sequenceId);
  },

  // Arrangement actions
  addToArrangement: (patternId, startBeat, duration) => {
    const pattern = get().patterns[patternId];
    if (!pattern) throw new Error('Pattern not found');

    const id = uuidv4();
    const item: ArrangementItem = {
      id,
      patternId,
      startBeat,
      duration: duration ?? pattern.length,
    };

    set({
      arrangement: [...get().arrangement, item],
    });

    return id;
  },

  updateArrangementItem: (itemId, updates) => {
    set({
      arrangement: get().arrangement.map(item =>
        item.id === itemId ? { ...item, ...updates } : item
      ),
    });
  },

  removeFromArrangement: (itemId) => {
    set({
      arrangement: get().arrangement.filter(item => item.id !== itemId),
    });
  },

  // Transport actions
  setPlaying: (isPlaying) => {
    set({
      transport: { ...get().transport, isPlaying },
    });
  },

  setBpm: (bpm) => {
    set({
      transport: { ...get().transport, bpm: Math.max(20, Math.min(300, bpm)) },
    });
  },

  setCurrentBeat: (beat) => {
    set({
      transport: { ...get().transport, currentBeat: beat },
    });
  },

  toggleLoop: () => {
    set({
      transport: { ...get().transport, loopEnabled: !get().transport.loopEnabled },
    });
  },

  // Focus actions
  setFocusedArea: (area) => {
    set({
      selection: { ...get().selection, focusedArea: area },
    });
  },

  // Computed getters
  getPatternsForLevel: (levelNumber) => {
    return Object.values(get().patterns).filter(p => p.level === levelNumber);
  },

  getAvailablePatternsForLevel: (levelNumber) => {
    return Object.values(get().patterns).filter(p =>
      p.level < levelNumber && !(isAtomPattern(p) && p.atomType === 'operator')
    );
  },

  getOperators: () => {
    return Object.values(get().patterns).filter(
      (p): p is AtomPattern => isAtomPattern(p) && p.atomType === 'operator'
    );
  },

  compilePattern: (patternId) => {
    const { patterns, compiledCache } = get();

    // Check cache
    if (compiledCache[patternId]) {
      return compiledCache[patternId];
    }

    const pattern = patterns[patternId];
    if (!pattern) return [];

    let events: CompiledEvent[] = [];

    if (isAtomPattern(pattern)) {
      // Compile atom
      if (pattern.atomType === 'hit' && isHitData(pattern.atomData)) {
        events = [{
          time: pattern.position * pattern.length,
          type: 'hit',
          data: {
            velocity: pattern.atomData.velocity,
            duration: pattern.atomData.duration,
          },
        }];
      } else if (pattern.atomType === 'note' && isNoteData(pattern.atomData)) {
        events = [{
          time: pattern.position * pattern.length,
          type: 'note',
          data: {
            pitch: pattern.atomData.pitch,
            velocity: pattern.atomData.velocity,
            duration: pattern.atomData.duration,
          },
        }];
      }
      // Rest atoms produce no events
    } else if (isSequencePattern(pattern)) {
      // Compile sequence - concatenate all children sequentially
      let offset = 0;
      for (const childId of pattern.children) {
        const child = patterns[childId];
        if (!child) continue;

        const childEvents = get().compilePattern(childId);
        // Offset each event by current position
        for (const event of childEvents) {
          events.push({
            ...event,
            time: event.time + offset,
          });
        }
        offset += child.length;
      }
    } else if (isCompoundPattern(pattern)) {
      // Compile compound (legacy)
      const eventsA = get().compilePattern(pattern.inputA);
      const eventsB = get().compilePattern(pattern.inputB);
      const operator = patterns[pattern.operator];

      if (operator && isAtomPattern(operator) && isOperatorData(operator.atomData)) {
        const opType = operator.atomData.operatorType;
        const inputA = patterns[pattern.inputA];
        const inputB = patterns[pattern.inputB];

        if (!inputA || !inputB) return [];

        switch (opType) {
          case 'add':
            // Combine events, looping shorter pattern
            const maxLen = pattern.length;
            const scaledA = eventsA.map(e => ({
              ...e,
              time: (e.time / inputA.length) * maxLen,
            }));
            const scaledB = eventsB.map(e => ({
              ...e,
              time: (e.time / inputB.length) * maxLen,
            }));
            events = [...scaledA, ...scaledB];
            break;

          case 'compose':
            // Concatenate B after A
            const offsetB = inputA.length;
            events = [
              ...eventsA,
              ...eventsB.map(e => ({ ...e, time: e.time + offsetB })),
            ];
            break;

          case 'subtract':
            // Events in A that don't coincide with B (within tolerance)
            const tolerance = 0.01;
            events = eventsA.filter(eA =>
              !eventsB.some(eB => Math.abs(eA.time - eB.time) < tolerance)
            );
            break;
        }
      }
    }

    // Sort events by time
    events.sort((a, b) => a.time - b.time);

    // Cache result - use queueMicrotask to avoid setState during render
    queueMicrotask(() => {
      const currentCache = get().compiledCache;
      if (!currentCache[patternId]) {
        set({
          compiledCache: { ...currentCache, [patternId]: events },
        });
      }
    });

    return events;
  },

  compileArrangement: () => {
    const { arrangement } = get();
    const allEvents: CompiledEvent[] = [];

    for (const item of arrangement) {
      const patternEvents = get().compilePattern(item.patternId);
      const pattern = get().patterns[item.patternId];
      if (!pattern) continue;

      // Handle looping
      const numLoops = Math.ceil(item.duration / pattern.length);

      for (let loop = 0; loop < numLoops; loop++) {
        for (const event of patternEvents) {
          const absoluteTime = item.startBeat + (loop * pattern.length) + event.time;

          // Only include if within the arrangement item's duration
          if (absoluteTime < item.startBeat + item.duration) {
            allEvents.push({
              ...event,
              time: absoluteTime,
            });
          }
        }
      }
    }

    return allEvents.sort((a, b) => a.time - b.time);
  },

  getDependents: (patternId) => {
    const { dependencyGraph } = get();
    const dependents: Set<string> = new Set();

    // BFS to find all dependents
    const queue = [patternId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const directDependents = dependencyGraph[current];
      if (directDependents) {
        for (const dep of directDependents) {
          if (!dependents.has(dep)) {
            dependents.add(dep);
            queue.push(dep);
          }
        }
      }
    }

    return Array.from(dependents);
  },

  // Internal methods
  invalidateCache: (patternId) => {
    const { compiledCache } = get();
    const dependents = get().getDependents(patternId);

    // Remove from cache: the pattern and all its dependents
    const toInvalidate = [patternId, ...dependents];
    const newCache = { ...compiledCache };
    for (const id of toInvalidate) {
      delete newCache[id];
    }

    set({ compiledCache: newCache });
  },

  rebuildDependencyGraph: () => {
    const { patterns } = get();
    const graph: Record<string, Set<string>> = {};

    // Initialize empty sets for all patterns
    for (const id of Object.keys(patterns)) {
      graph[id] = new Set();
    }

    // Build reverse dependency graph (pattern -> patterns that depend on it)
    for (const pattern of Object.values(patterns)) {
      if (isSequencePattern(pattern)) {
        for (const childId of pattern.children) {
          if (graph[childId]) {
            graph[childId].add(pattern.id);
          }
        }
      } else if (isCompoundPattern(pattern)) {
        if (graph[pattern.inputA]) {
          graph[pattern.inputA].add(pattern.id);
        }
        if (graph[pattern.inputB]) {
          graph[pattern.inputB].add(pattern.id);
        }
        if (graph[pattern.operator]) {
          graph[pattern.operator].add(pattern.id);
        }
      }
    }

    set({ dependencyGraph: graph });
  },
}));
