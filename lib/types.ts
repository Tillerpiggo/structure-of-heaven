// Core types for Pattern Music

export type OperatorType = 'add' | 'compose' | 'subtract';

export type AtomType = 'hit' | 'note' | 'rest' | 'operator';

// Atom-specific data types
export interface HitData {
  velocity: number; // 0-1
  duration: number; // in beats
}

export interface NoteData {
  pitch: number; // MIDI note number (0-127)
  velocity: number; // 0-1
  duration: number; // in beats
}

export interface RestData {
  duration: number; // in beats
}

export interface OperatorData {
  operatorType: OperatorType;
}

export type AtomData = HitData | NoteData | RestData | OperatorData;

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
}

// Compiled event - the result of flattening a pattern for playback
export interface CompiledEvent {
  time: number; // absolute time in beats
  type: 'hit' | 'note';
  data: {
    pitch?: number;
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

export function isHitData(data: AtomData): data is HitData {
  return 'velocity' in data && 'duration' in data && !('pitch' in data) && !('operatorType' in data);
}

export function isNoteData(data: AtomData): data is NoteData {
  return 'pitch' in data;
}

export function isRestData(data: AtomData): data is RestData {
  return 'duration' in data && !('velocity' in data) && !('operatorType' in data);
}

export function isOperatorData(data: AtomData): data is OperatorData {
  return 'operatorType' in data;
}
