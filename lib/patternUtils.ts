import { Pattern, SequenceChild, SequencePattern, AtomType, isAtomPattern, isSequencePattern } from './types';

// Represents a single hit for visualization and playback
export interface FlatAtom {
  enabled: boolean;
  length: number;  // Visual length for rendering
  temporalLength: number;  // Temporal length for audio timing (in beats)
  track: number;  // Track index within pattern
  atomType: AtomType;  // Type of atom (hit, subdivide, triplet, quad)
}

/**
 * Flattens a pattern into a sequence of atoms for visualization (single track).
 * For primitive patterns (Hit), returns a single atom (enabled by default).
 * For sequence patterns, recursively flattens all children with their enabled state.
 */
export function flattenPattern(
  pattern: Pattern,
  patterns: Record<string, Pattern>,
  enabled: boolean = true, // enabled state from parent sequence
  track: number = 0 // track index
): FlatAtom[] {
  if (isAtomPattern(pattern)) {
    return [{
      enabled,
      length: pattern.length,
      track,
      atomType: pattern.atomType,
    }];
  }

  if (isSequencePattern(pattern)) {
    const result: FlatAtom[] = [];
    for (const child of pattern.children) {
      const childPattern = patterns[child.patternId];
      if (childPattern) {
        result.push(...flattenPattern(childPattern, patterns, child.enabled, child.track ?? 0));
      }
    }
    return result;
  }

  // Fallback for unknown pattern types
  return [];
}

/**
 * Flattens a pattern grouped by track for multi-track visualization.
 * Returns a map of track index to flat atoms for that track.
 */
export function flattenPatternByTrack(
  pattern: Pattern,
  patterns: Record<string, Pattern>
): Map<number, FlatAtom[]> {
  const result = new Map<number, FlatAtom[]>();

  if (isAtomPattern(pattern)) {
    result.set(0, [{ enabled: true, length: pattern.length, track: 0, atomType: pattern.atomType }]);
    return result;
  }

  if (isSequencePattern(pattern)) {
    // Group children by track
    const childrenByTrack = new Map<number, typeof pattern.children>();
    for (const child of pattern.children) {
      const track = child.track ?? 0;
      if (!childrenByTrack.has(track)) {
        childrenByTrack.set(track, []);
      }
      childrenByTrack.get(track)!.push(child);
    }

    // Flatten each track separately
    for (const [track, trackChildren] of childrenByTrack) {
      const trackAtoms: FlatAtom[] = [];
      for (const child of trackChildren) {
        const childPattern = patterns[child.patternId];
        if (childPattern) {
          const childAtoms = flattenPattern(childPattern, patterns, child.enabled, track);
          trackAtoms.push(...childAtoms);
        }
      }
      result.set(track, trackAtoms);
    }

    return result;
  }

  // Fallback for unknown pattern types
  return result;
}

/**
 * Gets track count from a sequence pattern, with fallback for legacy patterns.
 */
export function getTrackCount(pattern: Pattern): number {
  if (isSequencePattern(pattern)) {
    return pattern.trackCount ?? 1;
  }
  return 1;
}

/**
 * Calculates the total length of a flat atom array in beats.
 */
export function getTotalLength(atoms: FlatAtom[]): number {
  return atoms.reduce((sum, atom) => sum + atom.length, 0);
}
