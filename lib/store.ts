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

// Default primitive ID (Level 0)
export const PRIMITIVE_HIT_ID = 'primitive-hit';

// Create default primitive atom
function createPrimitiveAtom(id: string, name: string, duration: number): AtomPattern {
  return {
    id,
    name,
    level: 0,
    type: 'atom',
    atomType: 'hit',
    atomData: { velocity: 1, duration },
    length: duration,
    position: 0,
  };
}

// Default primitives at Level 0
const defaultPrimitives: AtomPattern[] = [
  createPrimitiveAtom(PRIMITIVE_HIT_ID, 'Hit', 1),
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
  removeFromSequence: (sequenceId: string, index: number) => void;
  reorderSequence: (sequenceId: string, fromIndex: number, toIndex: number) => void;
  setSequenceChildren: (sequenceId: string, children: SequenceChild[]) => void;
  toggleChildEnabled: (sequenceId: string, index: number) => void;

  // Actions - Arrangement
  addToArrangement: (patternId: string, startBeat: number, duration?: number, track?: number) => string;
  updateArrangementItem: (itemId: string, updates: Partial<ArrangementItem>) => void;
  removeFromArrangement: (itemId: string) => void;

  // Actions - Transport
  setPlaying: (isPlaying: boolean) => void;
  setBpm: (bpm: number) => void;
  setCurrentBeat: (beat: number) => void;
  toggleLoop: () => void;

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
        transport: { ...project.transport, isPlaying: false, currentBeat: 0 },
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

    const newChild: SequenceChild = { patternId, enabled: true };
    const newChildren = [...sequence.children];
    if (index !== undefined && index >= 0 && index <= newChildren.length) {
      newChildren.splice(index, 0, newChild);
    } else {
      newChildren.push(newChild);
    }

    // Recalculate length (sum of all children)
    const newLength = newChildren.reduce((sum, child) => {
      const p = patterns[child.patternId];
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
    get()._syncToProject();
  },

  removeFromSequence: (sequenceId, index) => {
    const { patterns } = get();
    const sequence = patterns[sequenceId];

    if (!sequence || !isSequencePattern(sequence)) return;
    if (index < 0 || index >= sequence.children.length) return;

    const newChildren = sequence.children.filter((_, i) => i !== index);

    // Recalculate length
    const newLength = newChildren.reduce((sum, child) => {
      const p = patterns[child.patternId];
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

    // Recalculate length
    const newLength = children.reduce((sum, child) => {
      const p = patterns[child.patternId];
      return sum + (p?.length || 0);
    }, 0);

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
      if (enabled) {
        events = [{
          time: pattern.position * pattern.length,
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
      // Compile sequence - concatenate all children sequentially
      let offset = 0;
      for (const child of pattern.children) {
        const childPattern = patterns[child.patternId];
        if (!childPattern) continue;

        // Pass enabled state to child compilation
        const childEvents = (get().compilePattern as (id: string, enabled?: boolean) => CompiledEvent[])(
          child.patternId,
          child.enabled
        );
        // Offset each event by current position
        for (const event of childEvents) {
          events.push({
            ...event,
            time: event.time + offset,
          });
        }
        offset += childPattern.length;
      }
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
