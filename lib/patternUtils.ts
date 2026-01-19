import { Pattern, SequenceChild, isAtomPattern, isSequencePattern } from './types';

// Represents a single hit for visualization
export interface FlatAtom {
  enabled: boolean;
  length: number;
}

/**
 * Flattens a pattern into a sequence of atoms for visualization.
 * For primitive patterns (Hit), returns a single atom (enabled by default).
 * For sequence patterns, recursively flattens all children with their enabled state.
 */
export function flattenPattern(
  pattern: Pattern,
  patterns: Record<string, Pattern>,
  enabled: boolean = true // enabled state from parent sequence
): FlatAtom[] {
  if (isAtomPattern(pattern)) {
    return [{
      enabled,
      length: pattern.length
    }];
  }

  if (isSequencePattern(pattern)) {
    const result: FlatAtom[] = [];
    for (const child of pattern.children) {
      const childPattern = patterns[child.patternId];
      if (childPattern) {
        result.push(...flattenPattern(childPattern, patterns, child.enabled));
      }
    }
    return result;
  }

  // Fallback for unknown pattern types
  return [];
}

/**
 * Calculates the total length of a flat atom array in beats.
 */
export function getTotalLength(atoms: FlatAtom[]): number {
  return atoms.reduce((sum, atom) => sum + atom.length, 0);
}
