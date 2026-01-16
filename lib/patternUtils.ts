import { Pattern, isAtomPattern, isSequencePattern } from './types';

// Represents a single beat or rest atom for visualization
export interface FlatAtom {
  atomType: 'beat' | 'rest';
  length: number;
}

/**
 * Flattens a pattern into a sequence of atoms for visualization.
 * For primitive patterns (Beat, Rest), returns a single atom.
 * For sequence patterns, recursively flattens all children.
 */
export function flattenPattern(
  pattern: Pattern,
  patterns: Record<string, Pattern>
): FlatAtom[] {
  if (isAtomPattern(pattern)) {
    return [{
      atomType: pattern.atomType as 'beat' | 'rest',
      length: pattern.length
    }];
  }

  if (isSequencePattern(pattern)) {
    const result: FlatAtom[] = [];
    for (const childId of pattern.children) {
      const child = patterns[childId];
      if (child) {
        result.push(...flattenPattern(child, patterns));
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
