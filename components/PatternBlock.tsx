'use client';

import { useMemo } from 'react';
import { Pattern, AtomType, isAtomPattern, isSequencePattern, getPatternTemporalLength } from '@/lib/types';
import { flattenPattern, flattenPatternByTrack, getTrackCount, FlatAtom } from '@/lib/patternUtils';
import { getLevelColors } from '@/lib/levelColors';

// EveryOther component - shows 4 toggleable gate squares
interface EveryOtherSquareProps {
  gateStates: [boolean, boolean, boolean, boolean];
  isPlaying: boolean;
  currentLoopIndex?: number;
  size: 'small' | 'medium';
  levelNumber: number;
  onToggleGate?: (index: number) => void;
}

export function EveryOtherSquare({
  gateStates,
  isPlaying,
  currentLoopIndex,
  size,
  levelNumber,
  onToggleGate,
}: EveryOtherSquareProps) {
  const unitSize = size === 'small' ? 16 : 28;
  const width = 4 * unitSize; // Same width as a 4-length hit
  const height = unitSize;
  const miniSquareSize = (width - 6) / 4; // 4 squares with small gaps

  const colors = useMemo(() => getLevelColors(levelNumber), [levelNumber]);

  return (
    <div
      className="rounded-sm flex items-center justify-center gap-0.5 px-0.5"
      style={{
        width,
        height,
        backgroundColor: 'rgba(100, 80, 160, 0.2)', // Distinct purple tint for everyOther
        border: '1px solid rgba(140, 120, 200, 0.3)',
      }}
    >
      {gateStates.map((isOn, index) => {
        const isCurrentLoop = isPlaying && currentLoopIndex === index;
        return (
          <div
            key={index}
            className={`rounded-sm transition-all duration-100 ${onToggleGate ? 'cursor-pointer hover:opacity-80' : ''}`}
            style={{
              width: miniSquareSize,
              height: height - 4,
              backgroundColor: isOn
                ? (isCurrentLoop ? colors.beatActive : colors.beatBase)
                : (isCurrentLoop ? 'rgba(140, 120, 200, 0.4)' : 'rgba(100, 80, 160, 0.15)'),
              boxShadow: isCurrentLoop ? `0 0 6px ${colors.primary}` : 'none',
            }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleGate?.(index);
            }}
          />
        );
      })}
    </div>
  );
}

interface BeatSquareProps {
  enabled: boolean;
  length: number;
  isPlaying: boolean; // Currently being played
  size: 'small' | 'medium';
  levelNumber: number;
  atomType?: AtomType;
  onClick?: () => void;
  // EveryOther specific props
  everyOtherGates?: [boolean, boolean, boolean, boolean];
  currentLoopIndex?: number;
  onEveryOtherGateToggle?: (index: number) => void;
}

function BeatSquare({
  enabled,
  length,
  isPlaying,
  size,
  levelNumber,
  atomType = 'hit',
  onClick,
  everyOtherGates,
  currentLoopIndex,
  onEveryOtherGateToggle,
}: BeatSquareProps) {
  const unitSize = size === 'small' ? 16 : 28;
  const width = length * unitSize;
  const height = unitSize;

  const colors = useMemo(() => getLevelColors(levelNumber), [levelNumber]);

  // Render EveryOtherSquare for everyOther atom type
  if (atomType === 'everyOther') {
    return (
      <EveryOtherSquare
        gateStates={everyOtherGates ?? [true, true, true, true]}
        isPlaying={isPlaying}
        currentLoopIndex={currentLoopIndex}
        size={size}
        levelNumber={levelNumber}
        onToggleGate={onEveryOtherGateToggle}
      />
    );
  }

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
  viewLevel?: number; // The level we're viewing FROM (for miniature rendering)
  // EveryOther specific props (for when this block is an everyOther primitive)
  everyOtherGates?: [boolean, boolean, boolean, boolean];
  currentLoopIndex?: number;
  onEveryOtherGateToggle?: (gateIndex: number) => void;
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
  viewLevel,
  everyOtherGates,
  currentLoopIndex,
  onEveryOtherGateToggle,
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

  // Check if we should render in miniature mode
  // Only miniaturize sequence patterns, not primitives (Level 0 atoms should always render full size)
  const shouldRenderMiniature = viewLevel !== undefined &&
    viewLevel > pattern.level &&
    isSequencePattern(pattern);
  const levelDifference = shouldRenderMiniature ? viewLevel - pattern.level : 0;
  const scaleFactor = shouldRenderMiniature ? Math.pow(2, levelDifference) : 1;

  // When showLabel is false (inside containers), render minimal - just the squares
  if (!showLabel) {
    // Miniature mode: render compressed pattern with tiny rectangles inside
    if (shouldRenderMiniature && scaleFactor > 1) {
      // The visual width should be pattern.length / scaleFactor * unitSize
      // For a 16-beat L1 pattern viewed from L2: 16/4 = 4 beats wide
      const miniWidth = (pattern.length / scaleFactor) * unitSize;
      const miniHeight = unitSize;

      // Get the flattened atoms to show in miniature
      const miniAtoms = flattenPattern(pattern, patterns, enabled, 0);

      return (
        <div
          className={`inline-flex items-center justify-center rounded-sm ${className}`}
          style={{
            width: Math.max(miniWidth, unitSize),
            height: miniHeight,
            backgroundColor: colors.bgTint,
            border: `1px solid ${colors.border}`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Render mini rectangles representing the pattern structure - no gaps for proper alignment */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              width: '100%',
              height: '100%',
            }}
          >
            {miniAtoms.map((atom, i) => (
              <div
                key={i}
                style={{
                  flex: atom.length,
                  height: '100%',
                  backgroundColor: atom.enabled ? colors.beatBase : colors.bgTint,
                  borderRight: i < miniAtoms.length - 1 ? `1px solid ${colors.border}` : 'none',
                }}
              />
            ))}
          </div>
        </div>
      );
    }

    // Normal rendering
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
            // EveryOther specific props
            everyOtherGates={atom.atomType === 'everyOther' ? everyOtherGates : undefined}
            currentLoopIndex={atom.atomType === 'everyOther' ? currentLoopIndex : undefined}
            onEveryOtherGateToggle={atom.atomType === 'everyOther' ? onEveryOtherGateToggle : undefined}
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
                    // EveryOther: show default gates in palette view
                    everyOtherGates={atom.atomType === 'everyOther' ? [true, true, true, true] : undefined}
                    currentLoopIndex={atom.atomType === 'everyOther' ? currentLoopIndex : undefined}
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
