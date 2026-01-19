// Core types for Pattern Music

export type AtomType = 'beat' | 'rest';

// Atom-specific data types
export interface BeatData {
  velocity: number; // 0-1
  duration: number; // in beats
}

export interface RestData {
  duration: number; // in beats
}

export type AtomData = BeatData | RestData;

// Base pattern interface
export interface BasePattern {
  id: string;
  name: string;
  level: number;
  length: number; // in abstract beats
}

// Atom pattern - primitive with no dependencies
export interface AtomPattern extends BasePattern {
  type: 'atom';
  atomType: AtomType;
  atomData: AtomData;
  position: number; // relative position within pattern (0-1)
}

// Sequence pattern - ordered list of pattern references (sequential composition)
export interface SequencePattern extends BasePattern {
  type: 'sequence';
  children: string[]; // Pattern IDs in order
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
}

// Transport state
export interface TransportState {
  isPlaying: boolean;
  bpm: number;
  currentBeat: number;
  loopEnabled: boolean;
}

// Selection state
export interface SelectionState {
  selectedLevelId: string | null;
  selectedPatternId: string | null;
  focusedArea: 'canvas' | 'arrangement';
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

export function isBeatData(data: AtomData): data is BeatData {
  return 'velocity' in data && 'duration' in data;
}

export function isRestData(data: AtomData): data is RestData {
  return 'duration' in data && !('velocity' in data);
}
