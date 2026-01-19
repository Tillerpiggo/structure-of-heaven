// Core types for Pattern Music

// Atom types:
// - 'hit': produces a sound
// - 'subdivide': subdivides overlapping hits in tracks above into 2
// - 'triplet': subdivides overlapping hits in tracks above into 3
// - 'quad': subdivides overlapping hits in tracks above into 4
// - 'everyOther': gates hits above based on loop iteration (4 toggleable beats)
export type AtomType = 'hit' | 'subdivide' | 'triplet' | 'quad' | 'everyOther';

// Atom-specific data types
export interface HitData {
  velocity: number; // 0-1
  duration: number; // in beats
}

export type AtomData = HitData;

// Sequence child - stores patternId, enabled state, and track per instance
export interface SequenceChild {
  patternId: string;
  enabled: boolean;
  track: number;  // Track index within pattern (0-based)
  groupId?: string;  // Optional group ID for 4-packs (cells added together)
  everyOtherGates?: [boolean, boolean, boolean, boolean];  // Per-instance gate states for everyOther primitive
}

// Base pattern interface
export interface BasePattern {
  id: string;
  name: string;
  level: number;
  visualLength: number; // Width for rendering (in visual units)
}

// Atom pattern - primitive with no dependencies
export interface AtomPattern extends BasePattern {
  type: 'atom';
  atomType: AtomType;
  atomData: AtomData;
  position: number; // relative position within pattern (0-1)
  temporalLength?: number; // Override length for timing (visual uses length, audio uses temporalLength)
}

// Sequence pattern - ordered list of pattern references (sequential composition)
export interface SequencePattern extends BasePattern {
  type: 'sequence';
  children: SequenceChild[]; // Pattern refs with enabled state and track
  trackCount: number;  // Number of tracks (default 1)
}

// Legacy compound pattern - for backwards compatibility
export interface CompoundPattern extends BasePattern {
  type: 'compound';
  inputA: string; // Pattern ID
  inputB: string; // Pattern ID
  operator: string; // Pattern ID (must be an operator atom)
}

export type Pattern = AtomPattern | SequencePattern | CompoundPattern;

// Level - a container for patterns at a specific hierarchy level
export interface Level {
  id: string;
  number: number;
  name: string;
  isEditable: boolean; // Level 0 (operators) is not editable
}

// Arrangement placement - a pattern placed on the timeline
export interface ArrangementItem {
  id: string;
  patternId: string;
  startBeat: number; // absolute beat position
  duration: number; // in beats (can be longer than pattern.length for looping)
  track: number; // track index (0-based)
}

// Compiled event - the result of flattening a pattern for playback
export interface CompiledEvent {
  time: number; // absolute time in beats
  type: 'beat';
  track: number; // track index for instrument selection
  data: {
    velocity: number;
    duration: number;
  };
  gateCondition?: number[];  // Loop iterations (0-3) when this event should play
}

// Transport state
export interface TransportState {
  isPlaying: boolean;
  bpm: number;
  currentBeat: number;
  loopEnabled: boolean;
  currentLoopIteration: number;  // 0-3, cycles for everyOther gating
}

// Selection state
export interface SelectionState {
  selectedLevelId: string | null;
  selectedPatternId: string | null;
  focusedArea: 'canvas' | 'arrangement';
}

// Track state for mute/solo/volume control
export interface TrackState {
  id: string;
  name: string;
  muted: boolean;
  solo: boolean;
  volume: number;  // 0-1
  selected: boolean;
}

// Project - contains all data for a single project
export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  patterns: Record<string, Pattern>;
  levels: Level[];
  arrangement: ArrangementItem[];
  tracks: TrackState[];
  transport: TransportState;
}

// Project metadata for listing (without full data)
export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

// Helper type guards
export function isAtomPattern(pattern: Pattern): pattern is AtomPattern {
  return pattern.type === 'atom';
}

export function isSequencePattern(pattern: Pattern): pattern is SequencePattern {
  return pattern.type === 'sequence';
}

export function isCompoundPattern(pattern: Pattern): pattern is CompoundPattern {
  return pattern.type === 'compound';
}
