'use client';

import { useMemo } from 'react';
import { Pattern, isAtomPattern, isSequencePattern } from '@/lib/types';
import { flattenPattern, FlatAtom } from '@/lib/patternUtils';
import { getLevelColors } from '@/lib/levelColors';

interface BeatSquareProps {
  type: 'beat' | 'rest';
  length: number;
  isPlaying: boolean; // Currently being played
  size: 'small' | 'medium';
  levelNumber: number;
}

function BeatSquare({ type, length, isPlaying, size, levelNumber }: BeatSquareProps) {
  const unitSize = size === 'small' ? 16 : 28;
  const width = length * unitSize;
  const height = unitSize;

  const colors = useMemo(() => getLevelColors(levelNumber), [levelNumber]);

  // Get background color based on type and playing state
  const getBackgroundColor = () => {
    if (type === 'rest') {
      return isPlaying ? colors.restActive : colors.restBase;
    }
    return isPlaying ? colors.beatActive : colors.beatBase;
  };

  return (
    <div
      className="rounded-sm transition-colors duration-100"
      style={{
        width: Math.max(width, unitSize),
        height,
        minWidth: unitSize,
        backgroundColor: getBackgroundColor(),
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
  onPlay?: () => void;
}

export function PatternBlock({
  pattern,
  patterns,
  currentBeat,
  patternStartBeat = 0,
  showLabel = true,
  size = 'medium',
  className = '',
  onPlay,
}: PatternBlockProps) {
  // Flatten pattern to get sequence of atoms
  const atoms = useMemo(
    () => flattenPattern(pattern, patterns),
    [pattern, patterns]
  );

  const colors = useMemo(() => getLevelColors(pattern.level), [pattern.level]);

  // Calculate which atom is currently playing
  const getPlayingIndex = (): number => {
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

  const playingIndex = getPlayingIndex();

  // Get the color of the border based on pattern type
  const getBorderColor = () => {
    if (isAtomPattern(pattern)) {
      return pattern.atomType === 'beat'
        ? colors.border
        : 'rgba(80, 90, 110, 0.5)';
    }
    return colors.border;
  };

  const unitSize = size === 'small' ? 16 : 28;
  const gap = size === 'small' ? 1 : 2;

  // When showLabel is false (inside containers), render minimal - just the squares
  if (!showLabel) {
    return (
      <div className={`inline-flex items-center ${className}`} style={{ gap }}>
        {atoms.map((atom, index) => (
          <BeatSquare
            key={index}
            type={atom.atomType}
            length={atom.length}
            isPlaying={index === playingIndex}
            size={size}
            levelNumber={pattern.level}
          />
        ))}
      </div>
    );
  }

  // With label (in palette) - show wrapper with padding and border
  const padding = 6;

  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-md level-transition ${className}`}
      style={{
        padding,
        backgroundColor: colors.bgTint,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: getBorderColor(),
      }}
    >
      {/* Beat/Rest visualization */}
      <div className="flex items-center justify-center" style={{ gap }}>
        {atoms.map((atom, index) => (
          <BeatSquare
            key={index}
            type={atom.atomType}
            length={atom.length}
            isPlaying={index === playingIndex}
            size={size}
            levelNumber={pattern.level}
          />
        ))}
      </div>

      {/* Label */}
      <div className="flex justify-between items-center mt-1.5 w-full">
        <span
          className="text-[10px] truncate flex-1"
          style={{ color: colors.textMuted }}
        >
          {pattern.name}
        </span>
      </div>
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
