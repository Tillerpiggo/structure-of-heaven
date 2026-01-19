import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import {
  Pattern,
  AtomPattern,
  SequencePattern,
  SequenceChild,
  Level,
  ArrangementItem,
  TransportState,
  SelectionState,
  CompiledEvent,
  TrackState,
  Project,
  ProjectMeta,
  isCompoundPattern,
  isSequencePattern,
  isAtomPattern,
} from './types';

// localStorage keys
const STORAGE_KEY_PROJECTS = 'pattern-music-projects';
const STORAGE_KEY_CURRENT = 'pattern-music-current-project';

// Default primitive IDs (Level 0)
export const PRIMITIVE_HIT_ID = 'primitive-hit';
export const PRIMITIVE_SUBDIVIDE_ID = 'primitive-subdivide';
export const PRIMITIVE_TRIPLET_ID = 'primitive-triplet';
export const PRIMITIVE_QUAD_ID = 'primitive-quad';
export const PRIMITIVE_EVERY_OTHER_ID = 'primitive-every-other';

// Create default primitive atom
// visualLength controls rendering width, temporalLength controls audio timing
function createPrimitiveAtom(
  id: string,
  name: string,
  visualLength: number,
  temporalLength: number,
  atomType: AtomPattern['atomType'] = 'hit'
): AtomPattern {
  return {
    id,
    name,
    level: 0,
    type: 'atom',
    atomType,
    atomData: { velocity: 1, duration: temporalLength },
    length: visualLength,
    temporalLength,
    position: 0,
  };
}

// Default primitives at Level 0
// Visual length is 4 (looks good), temporal length is 1 (plays fast)
// Dragging adds 4 copies as a "4-pack"
const defaultPrimitives: AtomPattern[] = [
  createPrimitiveAtom(PRIMITIVE_HIT_ID, 'Hit', 4, 1, 'hit'),
  createPrimitiveAtom(PRIMITIVE_SUBDIVIDE_ID, 'Subdivide (2x)', 4, 1, 'subdivide'),
  createPrimitiveAtom(PRIMITIVE_TRIPLET_ID, 'Triplet (3x)', 4, 1, 'triplet'),
  createPrimitiveAtom(PRIMITIVE_QUAD_ID, 'Quad (4x)', 4, 1, 'quad'),
  createPrimitiveAtom(PRIMITIVE_EVERY_OTHER_ID, 'Every Other', 4, 1, 'everyOther'),
];

// Default Level 0
const primitivesLevel: Level = {
  id: 'level-0',
  number: 0,
  name: 'Primitives',
  isEditable: false,
};

// Default track names (matching TRACK_INSTRUMENTS in audioEngine.ts)
const DEFAULT_TRACK_NAMES = ['Kick', 'Snare', 'HiHat', 'Tom', 'Clap', 'Rim', 'Cowbell', 'Cymbal'];

// Create default tracks
function createDefaultTracks(): TrackState[] {
  return DEFAULT_TRACK_NAMES.map((name, index) => ({
    id: `track-${index}`,
    name,
    muted: false,
    solo: false,
    volume: 1,
    selected: false,
  }));
}

// Create a new empty project
function createNewProject(name: string): Project {
  const now = Date.now();
  return {
    id: uuidv4(),
    name,
    createdAt: now,
    updatedAt: now,
    patterns: Object.fromEntries(defaultPrimitives.map(p => [p.id, p])),
    levels: [primitivesLevel],
    arrangement: [],
    tracks: createDefaultTracks(),
    transport: {
      isPlaying: false,
      bpm: 120,
      currentBeat: 0,
      loopEnabled: true,
      currentLoopIteration: 0,
    },
  };
}

// Load projects from localStorage
function loadProjectsFromStorage(): Record<string, Project> {
  if (typeof window === 'undefined') return {};
  try {
    const data = localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Failed to load projects from storage:', e);
  }
  return {};
}

// Save projects to localStorage
function saveProjectsToStorage(projects: Record<string, Project>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
  } catch (e) {
    console.error('Failed to save projects to storage:', e);
  }
}

// Load current project ID from localStorage
function loadCurrentProjectId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEY_CURRENT);
  } catch (e) {
    return null;
  }
}

// Save current project ID to localStorage
function saveCurrentProjectId(id: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEY_CURRENT, id);
    } else {
      localStorage.removeItem(STORAGE_KEY_CURRENT);
    }
  } catch (e) {
    console.error('Failed to save current project ID:', e);
  }
}

type ViewMode = 'projects' | 'editor';

interface PatternStore {
  // View state
  view: ViewMode;

  // Project management
  projects: Record<string, Project>;
  currentProjectId: string | null;

  // Current project data (for convenience)
  patterns: Record<string, Pattern>;
  levels: Level[];
  arrangement: ArrangementItem[];
  tracks: TrackState[];
  transport: TransportState;
  selection: SelectionState;

  // Compiled cache (pattern id -> compiled events)
  compiledCache: Record<string, CompiledEvent[]>;

  // Dependency graph (pattern id -> set of dependent pattern ids)
  dependencyGraph: Record<string, Set<string>>;

  // Initialization
  initialize: () => void;

  // View actions
  setView: (view: ViewMode) => void;

  // Project actions
  createProject: (name: string) => string;
  openProject: (projectId: string) => void;
  closeProject: () => void;
  deleteProject: (projectId: string) => void;
  renameProject: (projectId: string, name: string) => void;
  duplicateProject: (projectId: string) => string;
  getProjectList: () => ProjectMeta[];
  saveCurrentProject: () => void;

  // Actions - Levels
  addLevel: () => void;
  selectLevel: (levelId: string) => void;

  // Actions - Patterns
  createAtomPattern: (
    levelNumber: number,
    name: string,
    data: Partial<{ velocity: number; duration: number; position: number }>
  ) => string;
  createSequencePattern: (levelNumber: number, name: string) => string;
  updatePattern: (patternId: string, updates: Partial<Pattern>) => void;
  deletePattern: (patternId: string) => void;
  selectPattern: (patternId: string | null) => void;

  // Actions - Sequence editing
  addToSequence: (sequenceId: string, patternId: string, index?: number) => void;
  addToSequenceAtTrack: (sequenceId: string, patternId: string, track: number, index?: number) => void;
  removeFromSequence: (sequenceId: string, index: number) => void;
  removeFromSequenceAtTrack: (sequenceId: string, track: number, index: number) => void;
  removeGroupFromSequenceAtTrack: (sequenceId: string, track: number, index: number) => void;
  getGroupIndicesAtTrack: (sequenceId: string, track: number, index: number) => number[];
  reorderSequence: (sequenceId: string, fromIndex: number, toIndex: number) => void;
  reorderSequenceTrack: (sequenceId: string, track: number, fromIndex: number, toIndex: number) => void;
  setSequenceChildren: (sequenceId: string, children: SequenceChild[]) => void;
  setSequenceTrackChildren: (sequenceId: string, track: number, children: SequenceChild[]) => void;
  toggleChildEnabled: (sequenceId: string, index: number) => void;
  toggleChildEnabledAtTrack: (sequenceId: string, track: number, index: number) => void;
  addTrackToSequence: (sequenceId: string) => void;
  removeTrackFromSequence: (sequenceId: string, trackIndex: number) => void;

  // Actions - Arrangement
  addToArrangement: (patternId: string, startBeat: number, duration?: number, track?: number) => string;
  updateArrangementItem: (itemId: string, updates: Partial<ArrangementItem>) => void;
  removeFromArrangement: (itemId: string) => void;

  // Actions - Transport
  setPlaying: (isPlaying: boolean) => void;
  setBpm: (bpm: number) => void;
  setCurrentBeat: (beat: number) => void;
  toggleLoop: () => void;
  setCurrentLoopIteration: (iteration: number) => void;

  // Actions - Every Other (loop-based gating)
  toggleEveryOtherGate: (sequenceId: string, childIndex: number, gateIndex: number) => void;
  toggleEveryOtherGateAtTrack: (sequenceId: string, track: number, trackChildIndex: number, gateIndex: number) => void;

  // Actions - Focus
  setFocusedArea: (area: 'canvas' | 'arrangement') => void;

  // Actions - Tracks
  setTrackMuted: (trackIndex: number, muted: boolean) => void;
  setTrackSolo: (trackIndex: number, solo: boolean) => void;
  setTrackVolume: (trackIndex: number, volume: number) => void;
  setTrackSelected: (trackIndex: number) => void;
  ensureTrackCount: (count: number) => void;
  getEffectiveTrackStates: () => { muted: boolean; volume: number }[];

  // Computed
  getPatternsForLevel: (levelNumber: number) => Pattern[];
  getAvailablePatternsForLevel: (levelNumber: number) => Pattern[];
  getPrimitives: () => AtomPattern[];
  compilePattern: (patternId: string) => CompiledEvent[];
  compileArrangement: () => CompiledEvent[];
  getDependents: (patternId: string) => string[];

  // Internal
  invalidateCache: (patternId: string) => void;
  rebuildDependencyGraph: () => void;
  _syncToProject: () => void;
}

// Debounce helper for auto-save
let saveTimeout: ReturnType<typeof setTimeout> | null = null;
function debouncedSave(fn: () => void, delay: number = 500) {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(fn, delay);
}

// Get the temporal length of a pattern (for timing calculations)
// Uses temporalLength if available, otherwise falls back to visualLength
function getTemporalLength(pattern: Pattern | undefined): number {
  if (!pattern) return 0;
  if (isAtomPattern(pattern) && pattern.temporalLength !== undefined) {
    return pattern.temporalLength;
  }
  return pattern.visualLength;
}

// Calculate pattern length as max of all track lengths (parallel tracks)
// Uses temporal length for timing calculations
function calculateParallelLength(children: SequenceChild[], patterns: Record<string, Pattern>): number {
  const trackLengths = new Map<number, number>();
  for (const child of children) {
    const track = child.track ?? 0;
    const len = getTemporalLength(patterns[child.patternId]);
    trackLengths.set(track, (trackLengths.get(track) ?? 0) + len);
  }
  return Math.max(0, ...trackLengths.values());
}

export const usePatternStore = create<PatternStore>((set, get) => ({
  // Initial state
  view: 'projects',
  projects: {},
  currentProjectId: null,

  patterns: Object.fromEntries(defaultPrimitives.map(p => [p.id, p])),
  levels: [primitivesLevel],
  arrangement: [],
  tracks: createDefaultTracks(),

  transport: {
    isPlaying: false,
    bpm: 120,
    currentBeat: 0,
    loopEnabled: true,
    currentLoopIteration: 0,
  },

  selection: {
    selectedLevelId: null,
    selectedPatternId: null,
    focusedArea: 'canvas',
  },

  compiledCache: {},
  dependencyGraph: {},

  // Initialize from localStorage
  initialize: () => {
    const projects = loadProjectsFromStorage();
    const currentId = loadCurrentProjectId();

    // If there's a current project, load it
    if (currentId && projects[currentId]) {
      const project = projects[currentId];
      set({
        projects,
        currentProjectId: currentId,
        view: 'editor',
        patterns: project.patterns,
        levels: project.levels,
        arrangement: project.arrangement,
        tracks: project.tracks,
        transport: { ...project.transport, isPlaying: false, currentBeat: 0, currentLoopIteration: 0 },
      });
    } else {
      set({
        projects,
        currentProjectId: null,
        view: 'projects',
      });
    }
  },

  // View actions
  setView: (view) => {
    set({ view });
  },

  // Project actions
  createProject: (name) => {
    const project = createNewProject(name);
    const projects = { ...get().projects, [project.id]: project };

    saveProjectsToStorage(projects);
    saveCurrentProjectId(project.id);

    set({
      projects,
      currentProjectId: project.id,
      view: 'editor',
      patterns: project.patterns,
      levels: project.levels,
      arrangement: project.arrangement,
      tracks: project.tracks,
      transport: project.transport,
      selection: {
        selectedLevelId: null,
        selectedPatternId: null,
        focusedArea: 'canvas',
      },
      compiledCache: {},
      dependencyGraph: {},
    });

    return project.id;
  },

  openProject: (projectId) => {
    const project = get().projects[projectId];
    if (!project) return;

    // Save current project first
    get().saveCurrentProject();

    saveCurrentProjectId(projectId);

    set({
      currentProjectId: projectId,
      view: 'editor',
      patterns: project.patterns,
      levels: project.levels,
      arrangement: project.arrangement,
      tracks: project.tracks,
      transport: { ...project.transport, isPlaying: false, currentBeat: 0 },
      selection: {
        selectedLevelId: null,
        selectedPatternId: null,
        focusedArea: 'canvas',
      },
      compiledCache: {},
      dependencyGraph: {},
    });
  },

  closeProject: () => {
    get().saveCurrentProject();
    saveCurrentProjectId(null);

    set({
      currentProjectId: null,
      view: 'projects',
      patterns: Object.fromEntries(defaultPrimitives.map(p => [p.id, p])),
      levels: [primitivesLevel],
      arrangement: [],
      tracks: createDefaultTracks(),
      transport: {
        isPlaying: false,
        bpm: 120,
        currentBeat: 0,
        loopEnabled: true,
        currentLoopIteration: 0,
      },
      selection: {
        selectedLevelId: null,
        selectedPatternId: null,
        focusedArea: 'canvas',
      },
      compiledCache: {},
      dependencyGraph: {},
    });
  },

  deleteProject: (projectId) => {
    const { projects, currentProjectId } = get();
    const { [projectId]: _, ...remainingProjects } = projects;

    saveProjectsToStorage(remainingProjects);

    if (currentProjectId === projectId) {
      saveCurrentProjectId(null);
      set({
        projects: remainingProjects,
        currentProjectId: null,
        view: 'projects',
        patterns: Object.fromEntries(defaultPrimitives.map(p => [p.id, p])),
        levels: [primitivesLevel],
        arrangement: [],
        tracks: createDefaultTracks(),
      });
    } else {
      set({ projects: remainingProjects });
    }
  },

  renameProject: (projectId, name) => {
    const project = get().projects[projectId];
    if (!project) return;

    const updatedProject = { ...project, name, updatedAt: Date.now() };
    const projects = { ...get().projects, [projectId]: updatedProject };

    saveProjectsToStorage(projects);
    set({ projects });
  },

  duplicateProject: (projectId) => {
    const project = get().projects[projectId];
    if (!project) return '';

    const now = Date.now();
    const newProject: Project = {
      ...project,
      id: uuidv4(),
      name: `${project.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };

    const projects = { ...get().projects, [newProject.id]: newProject };
    saveProjectsToStorage(projects);
    set({ projects });

    return newProject.id;
  },

  getProjectList: () => {
    return Object.values(get().projects)
      .map(p => ({ id: p.id, name: p.name, createdAt: p.createdAt, updatedAt: p.updatedAt }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },

  saveCurrentProject: () => {
    const { currentProjectId, projects, patterns, levels, arrangement, tracks, transport } = get();
    if (!currentProjectId) return;

    const project = projects[currentProjectId];
    if (!project) return;

    const updatedProject: Project = {
      ...project,
      patterns,
      levels,
      arrangement,
      tracks,
      transport: { ...transport, isPlaying: false, currentBeat: 0 },
      updatedAt: Date.now(),
    };

    const updatedProjects = { ...projects, [currentProjectId]: updatedProject };
    saveProjectsToStorage(updatedProjects);
    set({ projects: updatedProjects });
  },

  // Sync current state to project (internal, called after state changes)
  _syncToProject: () => {
    debouncedSave(() => {
      get().saveCurrentProject();
    });
  },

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

    // Create a default container (sequence pattern) for this level
    const containerId = uuidv4();
    const defaultContainer: SequencePattern = {
      id: containerId,
      name: 'Pattern 1',
      level: newLevelNumber,
      type: 'sequence',
      children: [],
      length: 0,
      trackCount: 1,
    };

    set({
      levels: [...levels, newLevel],
      patterns: { ...get().patterns, [containerId]: defaultContainer },
      selection: { ...get().selection, selectedLevelId: newLevel.id }
    });

    get()._syncToProject();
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
  createAtomPattern: (levelNumber, name, data) => {
    const id = uuidv4();
    const duration = data.duration ?? 1;
    const position = data.position ?? 0;

    const pattern: AtomPattern = {
      id,
      name,
      level: levelNumber,
      type: 'atom',
      atomType: 'hit',
      atomData: { velocity: data.velocity ?? 1, duration },
      length: duration,
      position,
    };

    set({
      patterns: { ...get().patterns, [id]: pattern },
    });

    get()._syncToProject();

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
      trackCount: 1,
    };

    set({
      patterns: { ...get().patterns, [id]: pattern },
    });

    get()._syncToProject();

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
    get()._syncToProject();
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
    get()._syncToProject();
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

    // If this is a Level 0 primitive, add 4 copies as a "4-pack"
    const repeatCount = child.level === 0 ? 4 : 1;
    const groupId = repeatCount > 1 ? uuidv4() : undefined;
    const newChildren = [...sequence.children];

    // Check if this is an everyOther primitive - initialize gate states
    const isEveryOther = isAtomPattern(child) && child.atomType === 'everyOther';

    for (let i = 0; i < repeatCount; i++) {
      const newChild: SequenceChild = {
        patternId,
        enabled: false,
        track: 0,
        groupId,
        // Initialize everyOtherGates for everyOther primitives
        ...(isEveryOther ? { everyOtherGates: [true, true, true, true] as [boolean, boolean, boolean, boolean] } : {}),
      };
      if (index !== undefined && index >= 0 && index <= newChildren.length) {
        newChildren.splice(index + i, 0, newChild);
      } else {
        newChildren.push(newChild);
      }
    }

    // Recalculate length (max of all track lengths)
    const newLength = calculateParallelLength(newChildren, patterns);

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
    get()._syncToProject();
  },

  removeFromSequence: (sequenceId, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if (index < 0 || index >= sequence.children.length) return;

    const newChildren = sequence.children.filter((_, i) => i !== index);

    // Recalculate length (max of all track lengths)
    const newLength = calculateParallelLength(newChildren, patterns);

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
    get()._syncToProject();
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
    get()._syncToProject();
  },

  setSequenceChildren: (sequenceId, children) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    // Recalculate length (max of all track lengths)
    const newLength = calculateParallelLength(children, patterns);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children,
      length: newLength,
    };

    set({
      patterns: { ...patterns, [sequenceId]: updatedSequence },
    });

    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  toggleChildEnabled: (sequenceId, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if (index < 0 || index >= sequence.children.length) return;

    const newChildren = [...sequence.children];
    newChildren[index] = {
      ...newChildren[index],
      enabled: !newChildren[index].enabled,
    };

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
    };

    set({
      patterns: { ...patterns, [sequenceId]: updatedSequence },
    });

    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  // Add to specific track
  addToSequenceAtTrack: (sequenceId, patternId, track, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];
    const child = patterns[patternId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if (!child) return;
    if (child.level >= sequence.level) return;

    // If this is a Level 0 primitive, add 4 copies as a "4-pack"
    const repeatCount = child.level === 0 ? 4 : 1;
    const groupId = repeatCount > 1 ? uuidv4() : undefined;

    // Check if this is an everyOther primitive - initialize gate states
    const isEveryOther = isAtomPattern(child) && child.atomType === 'everyOther';

    // Get children for this track
    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    const otherChildren = sequence.children.filter(c => (c.track ?? 0) !== track);

    // Insert copies at index within track
    for (let i = 0; i < repeatCount; i++) {
      const newChild: SequenceChild = {
        patternId,
        enabled: false,
        track,
        groupId,
        // Initialize everyOtherGates for everyOther primitives
        ...(isEveryOther ? { everyOtherGates: [true, true, true, true] as [boolean, boolean, boolean, boolean] } : {}),
      };
      if (index !== undefined && index >= 0 && index <= trackChildren.length) {
        trackChildren.splice(index + i, 0, newChild);
      } else {
        trackChildren.push(newChild);
      }
    }

    // Combine all children
    const newChildren = [...otherChildren, ...trackChildren];
    const newLength = calculateParallelLength(newChildren, patterns);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      length: newLength,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get().rebuildDependencyGraph();
    get()._syncToProject();
  },

  // Remove from specific track
  removeFromSequenceAtTrack: (sequenceId, track, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    // Get children for this track and filter out the one at index
    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    if (index < 0 || index >= trackChildren.length) return;

    trackChildren.splice(index, 1);
    const otherChildren = sequence.children.filter(c => (c.track ?? 0) !== track);
    const newChildren = [...otherChildren, ...trackChildren];
    const newLength = calculateParallelLength(newChildren, patterns);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      length: newLength,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get().rebuildDependencyGraph();
    get()._syncToProject();
  },

  // Remove all items in the same group (4-pack) from a track
  removeGroupFromSequenceAtTrack: (sequenceId, track, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    if (index < 0 || index >= trackChildren.length) return;

    const targetChild = trackChildren[index];
    const groupId = targetChild.groupId;

    // If no groupId, just remove the single item
    if (!groupId) {
      get().removeFromSequenceAtTrack(sequenceId, track, index);
      return;
    }

    // Remove all children with the same groupId from this track
    const newTrackChildren = trackChildren.filter(c => c.groupId !== groupId);
    const otherChildren = sequence.children.filter(c => (c.track ?? 0) !== track);
    const newChildren = [...otherChildren, ...newTrackChildren];
    const newLength = calculateParallelLength(newChildren, patterns);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      length: newLength,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get().rebuildDependencyGraph();
    get()._syncToProject();
  },

  // Get all indices in a group at a specific track
  getGroupIndicesAtTrack: (sequenceId, track, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return [index];

    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    if (index < 0 || index >= trackChildren.length) return [index];

    const targetChild = trackChildren[index];
    const groupId = targetChild.groupId;

    // If no groupId, return just this index
    if (!groupId) return [index];

    // Return all indices with the same groupId
    return trackChildren
      .map((c, i) => c.groupId === groupId ? i : -1)
      .filter(i => i !== -1);
  },

  // Reorder within a track
  reorderSequenceTrack: (sequenceId, track, fromIndex, toIndex) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    if (fromIndex < 0 || fromIndex >= trackChildren.length) return;
    if (toIndex < 0 || toIndex >= trackChildren.length) return;
    if (fromIndex === toIndex) return;

    const [moved] = trackChildren.splice(fromIndex, 1);
    trackChildren.splice(toIndex, 0, moved);

    const otherChildren = sequence.children.filter(c => (c.track ?? 0) !== track);
    const newChildren = [...otherChildren, ...trackChildren];

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  // Set children for a specific track
  setSequenceTrackChildren: (sequenceId, track, children) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    // Ensure all provided children have the correct track
    const trackChildren = children.map(c => ({ ...c, track }));
    const otherChildren = sequence.children.filter(c => (c.track ?? 0) !== track);
    const newChildren = [...otherChildren, ...trackChildren];
    const newLength = calculateParallelLength(newChildren, patterns);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      length: newLength,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  // Toggle enabled at specific track
  toggleChildEnabledAtTrack: (sequenceId, track, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    if (index < 0 || index >= trackChildren.length) return;

    // Find the actual index in the full children array
    let trackIndex = 0;
    const newChildren = sequence.children.map(child => {
      if ((child.track ?? 0) === track) {
        if (trackIndex === index) {
          trackIndex++;
          return { ...child, enabled: !child.enabled };
        }
        trackIndex++;
      }
      return child;
    });

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  // Add a new track to sequence
  addTrackToSequence: (sequenceId) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;

    const updatedSequence: SequencePattern = {
      ...sequence,
      trackCount: (sequence.trackCount ?? 1) + 1,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get()._syncToProject();
  },

  // Remove a track from sequence
  removeTrackFromSequence: (sequenceId, trackIndex) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if ((sequence.trackCount ?? 1) <= 1) return; // Can't remove last track

    // Remove children from this track and reassign higher tracks
    const newChildren = sequence.children
      .filter(c => (c.track ?? 0) !== trackIndex)
      .map(c => ({
        ...c,
        track: (c.track ?? 0) > trackIndex ? (c.track ?? 0) - 1 : (c.track ?? 0),
      }));

    const newLength = calculateParallelLength(newChildren, patterns);

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
      trackCount: (sequence.trackCount ?? 1) - 1,
      length: newLength,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get().rebuildDependencyGraph();
    get()._syncToProject();
  },

  // Arrangement actions
  addToArrangement: (patternId, startBeat, duration, track = 0) => {
    const pattern = get().patterns[patternId];
    if (!pattern) throw new Error('Pattern not found');

    const id = uuidv4();
    const item: ArrangementItem = {
      id,
      patternId,
      startBeat,
      duration: duration ?? pattern.length,
      track,
    };

    set({
      arrangement: [...get().arrangement, item],
    });

    get()._syncToProject();

    return id;
  },

  updateArrangementItem: (itemId, updates) => {
    set({
      arrangement: get().arrangement.map(item =>
        item.id === itemId ? { ...item, ...updates } : item
      ),
    });

    get()._syncToProject();
  },

  removeFromArrangement: (itemId) => {
    set({
      arrangement: get().arrangement.filter(item => item.id !== itemId),
    });

    get()._syncToProject();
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
    get()._syncToProject();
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
    get()._syncToProject();
  },

  setCurrentLoopIteration: (iteration) => {
    set({
      transport: { ...get().transport, currentLoopIteration: iteration },
    });
  },

  // Every Other (loop-based gating) actions
  toggleEveryOtherGate: (sequenceId, childIndex, gateIndex) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];
    if (!sequence || !isSequencePattern(sequence)) return;
    if (childIndex < 0 || childIndex >= sequence.children.length) return;
    if (gateIndex < 0 || gateIndex > 3) return;

    const child = sequence.children[childIndex];
    const currentGates = child.everyOtherGates ?? [true, true, true, true];
    const newGates: [boolean, boolean, boolean, boolean] = [...currentGates];
    newGates[gateIndex] = !newGates[gateIndex];

    const newChildren = [...sequence.children];
    newChildren[childIndex] = { ...child, everyOtherGates: newGates };

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  // Toggle everyOther gate at a specific track and track-local index
  toggleEveryOtherGateAtTrack: (sequenceId, track, trackChildIndex, gateIndex) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];
    if (!sequence || !isSequencePattern(sequence)) return;
    if (gateIndex < 0 || gateIndex > 3) return;

    const trackChildren = sequence.children.filter(c => (c.track ?? 0) === track);
    if (trackChildIndex < 0 || trackChildIndex >= trackChildren.length) return;

    // Find the actual index in the full children array and update
    let currentTrackIndex = 0;
    const newChildren = sequence.children.map(child => {
      if ((child.track ?? 0) === track) {
        if (currentTrackIndex === trackChildIndex) {
          currentTrackIndex++;
          const currentGates = child.everyOtherGates ?? [true, true, true, true];
          const newGates: [boolean, boolean, boolean, boolean] = [...currentGates];
          newGates[gateIndex] = !newGates[gateIndex];
          return { ...child, everyOtherGates: newGates };
        }
        currentTrackIndex++;
      }
      return child;
    });

    const updatedSequence: SequencePattern = {
      ...sequence,
      children: newChildren,
    };

    set({ patterns: { ...patterns, [sequenceId]: updatedSequence } });
    get().invalidateCache(sequenceId);
    get()._syncToProject();
  },

  // Focus actions
  setFocusedArea: (area) => {
    set({
      selection: { ...get().selection, focusedArea: area },
    });
  },

  // Track actions
  setTrackMuted: (trackIndex, muted) => {
    const { tracks } = get();
    if (trackIndex < 0 || trackIndex >= tracks.length) return;

    const newTracks = [...tracks];
    newTracks[trackIndex] = { ...newTracks[trackIndex], muted };
    set({ tracks: newTracks });
    get()._syncToProject();
  },

  setTrackSolo: (trackIndex, solo) => {
    const { tracks } = get();
    if (trackIndex < 0 || trackIndex >= tracks.length) return;

    const newTracks = [...tracks];
    newTracks[trackIndex] = { ...newTracks[trackIndex], solo };
    set({ tracks: newTracks });
    get()._syncToProject();
  },

  setTrackVolume: (trackIndex, volume) => {
    const { tracks } = get();
    if (trackIndex < 0 || trackIndex >= tracks.length) return;

    const newTracks = [...tracks];
    newTracks[trackIndex] = { ...newTracks[trackIndex], volume: Math.max(0, Math.min(1, volume)) };
    set({ tracks: newTracks });
    get()._syncToProject();
  },

  setTrackSelected: (trackIndex) => {
    const { tracks } = get();
    const newTracks = tracks.map((track, i) => ({
      ...track,
      selected: i === trackIndex,
    }));
    set({ tracks: newTracks });
  },

  ensureTrackCount: (count) => {
    const { tracks } = get();
    if (count <= tracks.length) return;

    const newTracks = [...tracks];
    for (let i = tracks.length; i < count; i++) {
      const name = DEFAULT_TRACK_NAMES[i % DEFAULT_TRACK_NAMES.length];
      newTracks.push({
        id: `track-${i}`,
        name: i < DEFAULT_TRACK_NAMES.length ? name : `${name} ${Math.floor(i / DEFAULT_TRACK_NAMES.length) + 1}`,
        muted: false,
        solo: false,
        volume: 1,
        selected: false,
      });
    }
    set({ tracks: newTracks });
    get()._syncToProject();
  },

  getEffectiveTrackStates: () => {
    const { tracks } = get();
    const anySoloed = tracks.some(t => t.solo);

    return tracks.map(track => ({
      muted: anySoloed ? !track.solo : track.muted,
      volume: track.volume,
    }));
  },

  // Computed getters
  getPatternsForLevel: (levelNumber) => {
    return Object.values(get().patterns).filter(p => p.level === levelNumber);
  },

  getAvailablePatternsForLevel: (levelNumber) => {
    return Object.values(get().patterns).filter(p => p.level < levelNumber);
  },

  getPrimitives: () => {
    return Object.values(get().patterns).filter(
      (p): p is AtomPattern => isAtomPattern(p) && p.level === 0
    );
  },

  compilePattern: (patternId, enabled: boolean = true) => {
    const { patterns, compiledCache } = get();

    // Check cache (only for enabled patterns at top level)
    const cacheKey = patternId;
    if (enabled && compiledCache[cacheKey]) {
      return compiledCache[cacheKey];
    }

    const pattern = patterns[patternId];
    if (!pattern) return [];

    let events: CompiledEvent[] = [];

    if (isAtomPattern(pattern)) {
      // Compile atom - only produce events if enabled
      // Use temporalLength for timing if available
      const temporalLen = pattern.temporalLength ?? pattern.length;
      if (enabled) {
        events = [{
          time: pattern.position * temporalLen,
          type: 'beat',
          track: 0, // Default track, will be overridden by compileArrangement
          data: {
            velocity: pattern.atomData.velocity,
            duration: pattern.atomData.duration,
          },
        }];
      }
      // Disabled atoms produce no events (but still occupy time)
    } else if (isSequencePattern(pattern)) {
      // Compile sequence - group by track, compile each track sequentially
      // Different tracks play in parallel (same start time)
      const childrenByTrack = new Map<number, typeof pattern.children>();
      for (const child of pattern.children) {
        const track = child.track ?? 0;
        if (!childrenByTrack.has(track)) {
          childrenByTrack.set(track, []);
        }
        childrenByTrack.get(track)!.push(child);
      }

      // Internal structure to track events with their source track and time range
      interface InternalEvent {
        event: CompiledEvent;
        sourceTrack: number;  // Track within this sequence pattern
        startTime: number;
        endTime: number;
        atomType: 'hit' | 'subdivide' | 'triplet' | 'quad' | 'everyOther';
        everyOtherGates?: [boolean, boolean, boolean, boolean];  // Gate states for everyOther
      }

      const internalEvents: InternalEvent[] = [];

      // Compile each track's children sequentially
      for (const [trackNum, trackChildren] of childrenByTrack) {
        let offset = 0;
        for (const child of trackChildren) {
          const childPattern = patterns[child.patternId];
          if (!childPattern) continue;

          // Get atom type if this is an atom pattern
          const atomType = isAtomPattern(childPattern) ? childPattern.atomType : 'hit';
          // Use temporal length for timing calculations
          const childTemporalLength = getTemporalLength(childPattern);

          // For everyOther atoms, we always add them to internalEvents (even if not enabled)
          // so they can gate hits on lower tracks
          if (atomType === 'everyOther') {
            internalEvents.push({
              event: {
                time: offset,
                type: 'beat',
                track: 0,
                data: { velocity: 0, duration: childTemporalLength },
              },
              sourceTrack: trackNum,
              startTime: offset,
              endTime: offset + childTemporalLength,
              atomType: 'everyOther',
              everyOtherGates: child.everyOtherGates ?? [true, true, true, true],
            });
          } else if (child.enabled) {
            // Pass enabled state to child compilation
            const childEvents = (get().compilePattern as (id: string, enabled?: boolean) => CompiledEvent[])(
              child.patternId,
              true
            );
            // Add each event with track info
            for (const event of childEvents) {
              internalEvents.push({
                event: {
                  ...event,
                  time: event.time + offset,
                },
                sourceTrack: trackNum,
                startTime: offset,
                endTime: offset + childTemporalLength,
                atomType,
              });
            }
          }
          offset += childTemporalLength;
        }
      }

      // Apply subdivisions: subdivision atoms on higher tracks affect hits on lower tracks
      const subdivisions = internalEvents.filter(e =>
        e.atomType === 'subdivide' || e.atomType === 'triplet' || e.atomType === 'quad'
      );

      // Apply everyOther gating: everyOther atoms on higher tracks gate hits on lower tracks
      const everyOtherGates = internalEvents.filter(e => e.atomType === 'everyOther');

      // Process each subdivision
      const processedEvents: CompiledEvent[] = [];
      const hitEvents = internalEvents.filter(e => e.atomType === 'hit');

      for (const hitEvent of hitEvents) {
        // Find any subdivisions that overlap this hit (on higher track numbers)
        const overlappingSubdivisions = subdivisions.filter(sub =>
          sub.sourceTrack > hitEvent.sourceTrack &&
          sub.startTime < hitEvent.endTime &&
          sub.endTime > hitEvent.startTime
        );

        // Find any everyOther gates that overlap this hit (on higher track numbers)
        const overlappingGates = everyOtherGates.filter(gate =>
          gate.sourceTrack > hitEvent.sourceTrack &&
          gate.startTime < hitEvent.endTime &&
          gate.endTime > hitEvent.startTime
        );

        // Compute gate condition from overlapping everyOther atoms
        // If multiple gates overlap, combine them (AND logic - only play if all gates allow)
        let gateCondition: number[] | undefined;
        if (overlappingGates.length > 0) {
          // Start with all loop iterations allowed
          let allowedIterations = [0, 1, 2, 3];
          for (const gate of overlappingGates) {
            const gates = gate.everyOtherGates ?? [true, true, true, true];
            // Filter to only iterations where this gate is ON
            allowedIterations = allowedIterations.filter(i => gates[i]);
          }
          if (allowedIterations.length < 4) {
            gateCondition = allowedIterations;
          }
        }

        if (overlappingSubdivisions.length === 0) {
          // No subdivisions, add the event (possibly with gate condition)
          processedEvents.push({
            ...hitEvent.event,
            ...(gateCondition ? { gateCondition } : {}),
          });
        } else {
          // Apply the subdivision with the highest multiplier
          let multiplier = 1;
          for (const sub of overlappingSubdivisions) {
            const subMult = sub.atomType === 'quad' ? 4 : sub.atomType === 'triplet' ? 3 : 2;
            multiplier = Math.max(multiplier, subMult);
          }

          // Generate subdivided events
          const originalDuration = hitEvent.event.data.duration;
          const subdividedDuration = originalDuration / multiplier;
          const timeStep = originalDuration / multiplier;

          for (let i = 0; i < multiplier; i++) {
            processedEvents.push({
              ...hitEvent.event,
              time: hitEvent.event.time + (i * timeStep),
              data: {
                ...hitEvent.event.data,
                duration: subdividedDuration,
              },
              ...(gateCondition ? { gateCondition } : {}),
            });
          }
        }
      }

      events = processedEvents;
    }
    // Note: CompoundPattern compilation removed - simplified model uses only sequences

    // Sort events by time
    events.sort((a, b) => a.time - b.time);

    // Cache result - use queueMicrotask to avoid setState during render
    // Only cache if enabled (top-level pattern)
    if (enabled) {
      queueMicrotask(() => {
        const currentCache = get().compiledCache;
        if (!currentCache[cacheKey]) {
          set({
            compiledCache: { ...currentCache, [cacheKey]: events },
          });
        }
      });
    }

    return events;
  },

  compileArrangement: () => {
    const { arrangement } = get();
    const allEvents: CompiledEvent[] = [];

    for (const item of arrangement) {
      const patternEvents = get().compilePattern(item.patternId);
      const pattern = get().patterns[item.patternId];
      if (!pattern) continue;

      const trackIndex = item.track ?? 0;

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
              track: trackIndex, // Use the arrangement item's track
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
        for (const child of pattern.children) {
          if (graph[child.patternId]) {
            graph[child.patternId].add(pattern.id);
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
