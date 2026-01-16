'use client';

import { useMemo } from 'react';
import { Pattern, isAtomPattern, isSequencePattern } from '@/lib/types';
import { flattenPattern, FlatAtom } from '@/lib/patternUtils';

// Pixels per beat - should match MainCanvas
const PIXELS_PER_BEAT = 60;

interface BeatSquareProps {
  type: 'beat' | 'rest';
  length: number;
  isHighlighted: boolean;
  size: 'small' | 'medium';
}

function BeatSquare({ type, length, isHighlighted, size }: BeatSquareProps) {
  // Make squares: same unit size for width and height
  const unitSize = size === 'small' ? 16 : 28;
  const width = length * unitSize;
  const height = unitSize;

  const baseColors = type === 'beat'
    ? 'bg-orange-500 border-orange-400'
    : 'bg-zinc-600 border-zinc-500';

  const highlightStyle = isHighlighted
    ? 'ring-2 ring-white ring-offset-1 ring-offset-zinc-900 scale-105 brightness-125'
    : '';

  return (
    <div
      className={`rounded-sm border transition-all duration-75 ${baseColors} ${highlightStyle}`}
      style={{
        width: Math.max(width, unitSize),
        height,
        minWidth: unitSize,
      }}
    />
  );
}

interface PatternBlockProps {
  pattern: Pattern;
  patterns: Record<string, Pattern>;
  currentBeat?: number; // For playback highlighting
  patternStartBeat?: number; // Where this pattern starts in playback context
  showLabel?: boolean;
  size?: 'small' | 'medium';
  className?: string;
}

export function PatternBlock({
  pattern,
  patterns,
  currentBeat,
  patternStartBeat = 0,
  showLabel = true,
  size = 'medium',
  className = '',
}: PatternBlockProps) {
  // Flatten pattern to get sequence of atoms
  const atoms = useMemo(
    () => flattenPattern(pattern, patterns),
    [pattern, patterns]
  );

  // Calculate which atom is currently playing
  const getHighlightedIndex = (): number => {
    if (currentBeat === undefined) return -1;

    const relativeBeat = currentBeat - patternStartBeat;
    if (relativeBeat < 0 || relativeBeat >= pattern.length) return -1;

    let accumulatedBeat = 0;
    for (let i = 0; i < atoms.length; i++) {
      if (relativeBeat >= accumulatedBeat && relativeBeat < accumulatedBeat + atoms[i].length) {
        return i;
      }
      accumulatedBeat += atoms[i].length;
    }
    return -1;
  };

  const highlightedIndex = getHighlightedIndex();

  // Get the color of the border based on pattern type
  const getBorderColor = () => {
    if (isAtomPattern(pattern)) {
      return pattern.atomType === 'beat'
        ? 'border-orange-500/50'
        : 'border-zinc-500/50';
    }
    return 'border-emerald-500/50';
  };

  // Calculate dimensions to make containers square for consistent look
  const unitSize = size === 'small' ? 16 : 28;
  const padding = 6; // p-1.5 = 6px
  const gap = size === 'small' ? 1 : 2;

  // Width: beats * unitSize + gaps + padding
  const contentWidth = atoms.length * unitSize + (atoms.length - 1) * gap;
  const containerWidth = contentWidth + padding * 2;

  // Height: single row of squares + padding (makes it square for 1-beat patterns)
  const containerHeight = unitSize + padding * 2;

  return (
    <div
      className={`flex flex-col justify-center rounded-md bg-zinc-800/50 border ${getBorderColor()} ${className}`}
      style={{
        width: containerWidth,
        height: containerHeight,
        padding,
      }}
    >
      {/* Beat/Rest visualization - PRIMARY */}
      <div className="flex items-center" style={{ gap }}>
        {atoms.map((atom, index) => (
          <BeatSquare
            key={index}
            type={atom.atomType}
            length={atom.length}
            isHighlighted={index === highlightedIndex}
            size={size}
          />
        ))}
      </div>

      {/* Label (secondary) */}
      {showLabel && (
        <div className="flex justify-between items-center mt-1.5 px-0.5">
          <span className="text-[10px] text-white/60 truncate max-w-[80%]">
            {pattern.name}
          </span>
          <span className="text-[9px] text-white/40">
            {pattern.length}b
          </span>
        </div>
      )}
    </div>
  );
}

// Compact version for palette
export function PatternBlockCompact({
  pattern,
  patterns,
}: {
  pattern: Pattern;
  patterns: Record<string, Pattern>;
}) {
  return (
    <PatternBlock
      pattern={pattern}
      patterns={patterns}
      showLabel={true}
      size="small"
    />
  );
}
