'use client';

import { useMemo } from 'react';
import { Pattern, AtomType, isAtomPattern, isSequencePattern } from '@/lib/types';
import { flattenPattern, flattenPatternByTrack, getTrackCount, FlatAtom } from '@/lib/patternUtils';
import { getLevelColors } from '@/lib/levelColors';

interface BeatSquareProps {
  enabled: boolean;
  length: number;
  isPlaying: boolean; // Currently being played
  size: 'small' | 'medium';
  levelNumber: number;
  atomType?: AtomType;
  onClick?: () => void;
}

function BeatSquare({ enabled, length, isPlaying, size, levelNumber, atomType = 'hit', onClick }: BeatSquareProps) {
  const unitSize = size === 'small' ? 16 : 28;
  const width = length * unitSize;
  const height = unitSize;

  const colors = useMemo(() => getLevelColors(levelNumber), [levelNumber]);

  // Get background color based on enabled state and playing state
  const getBackgroundColor = () => {
    if (!enabled) {
      return isPlaying ? colors.restActive : colors.restBase;
    }
    return isPlaying ? colors.beatActive : colors.beatBase;
  };

  // Get subdivision indicator style
  const getSubdivisionStyle = () => {
    if (atomType === 'hit') return {};

    const stripeColor = enabled ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.15)';
    const stripeCount = atomType === 'quad' ? 4 : atomType === 'triplet' ? 3 : 2;

    // Create diagonal stripe pattern
    return {
      backgroundImage: `repeating-linear-gradient(
        45deg,
        transparent,
        transparent ${height / stripeCount / 2}px,
        ${stripeColor} ${height / stripeCount / 2}px,
        ${stripeColor} ${height / stripeCount}px
      )`,
    };
  };

  // Get subdivision label
  const getSubdivisionLabel = () => {
    if (atomType === 'subdivide') return '2';
    if (atomType === 'triplet') return '3';
    if (atomType === 'quad') return '4';
    return null;
  };

  const subdivisionLabel = getSubdivisionLabel();

  return (
    <div
      className={`rounded-sm transition-colors duration-100 ${onClick ? 'cursor-pointer hover:opacity-80' : ''} relative overflow-hidden`}
      style={{
        width: Math.max(width, unitSize),
        height,
        minWidth: unitSize,
        backgroundColor: getBackgroundColor(),
        ...getSubdivisionStyle(),
      }}
      onClick={onClick}
    >
      {subdivisionLabel && (
        <span
          className="absolute inset-0 flex items-center justify-center text-xs font-bold"
          style={{
            color: enabled ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.3)',
            fontSize: size === 'small' ? '10px' : '12px',
          }}
        >
          {subdivisionLabel}×
        </span>
      )}
    </div>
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
  onHitClick?: (index: number) => void; // Callback when a hit is clicked
  enabled?: boolean; // Enabled state from parent sequence (defaults to true)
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
  onHitClick,
  enabled = true,
}: PatternBlockProps) {
  // Flatten pattern to get sequence of atoms
  const atoms = useMemo(
    () => flattenPattern(pattern, patterns, enabled),
    [pattern, patterns, enabled]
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
            enabled={atom.enabled}
            length={atom.length}
            isPlaying={index === playingIndex}
            size={size}
            levelNumber={pattern.level}
            atomType={atom.atomType}
            onClick={onHitClick ? () => onHitClick(index) : undefined}
          />
        ))}
      </div>
    );
  }

  // With label (in palette) - show wrapper with padding and border
  const padding = 6;

  // For multi-track patterns, get atoms grouped by track
  const trackCount = getTrackCount(pattern);
  const atomsByTrack = useMemo(() => {
    if (trackCount > 1) {
      return flattenPatternByTrack(pattern, patterns);
    }
    // Single track - use the existing atoms
    return new Map([[0, atoms]]);
  }, [pattern, patterns, trackCount, atoms]);

  // Get playing index for a specific track's atoms
  const getPlayingIndexForTrack = (trackAtoms: FlatAtom[]): number => {
    if (currentBeat === undefined) return -1;

    const relativeBeat = currentBeat - patternStartBeat;
    if (relativeBeat < 0 || relativeBeat >= pattern.length) return -1;

    let accumulatedBeat = 0;
    for (let i = 0; i < trackAtoms.length; i++) {
      if (relativeBeat >= accumulatedBeat && relativeBeat < accumulatedBeat + trackAtoms[i].length) {
        return i;
      }
      accumulatedBeat += trackAtoms[i].length;
    }
    return -1;
  };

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
      {/* Multi-track hit visualization */}
      <div className="flex flex-col" style={{ gap: gap }}>
        {Array.from({ length: trackCount }, (_, trackIndex) => {
          const trackAtoms = atomsByTrack.get(trackIndex) || [];
          const trackPlayingIndex = getPlayingIndexForTrack(trackAtoms);
          return (
            <div key={trackIndex} className="flex items-center justify-center" style={{ gap }}>
              {trackAtoms.length > 0 ? (
                trackAtoms.map((atom, index) => (
                  <BeatSquare
                    key={index}
                    enabled={atom.enabled}
                    length={atom.length}
                    isPlaying={index === trackPlayingIndex}
                    size={size}
                    levelNumber={pattern.level}
                    atomType={atom.atomType}
                  />
                ))
              ) : (
                <div
                  className="rounded-sm"
                  style={{
                    width: unitSize * 4,
                    height: unitSize,
                    backgroundColor: 'rgba(100, 140, 200, 0.1)',
                    border: '1px dashed rgba(100, 140, 200, 0.2)',
                  }}
                />
              )}
            </div>
          );
        })}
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
