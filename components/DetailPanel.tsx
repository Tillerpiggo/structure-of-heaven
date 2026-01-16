'use client';

import { usePatternStore } from '@/lib/store';
import { isAtomPattern, isSequencePattern, Pattern } from '@/lib/types';
import { DragEvent, useMemo } from 'react';

// Small draggable pattern item for the palette
function PaletteItem({ pattern }: { pattern: Pattern }) {
  const handleDragStart = (e: DragEvent) => {
    e.dataTransfer.setData('patternId', pattern.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const getColor = () => {
    if (isAtomPattern(pattern)) {
      switch (pattern.atomType) {
        case 'hit':
          return 'bg-orange-500/30 border-orange-500 hover:bg-orange-500/40';
        case 'note':
          return 'bg-blue-500/30 border-blue-500 hover:bg-blue-500/40';
        case 'rest':
          return 'bg-zinc-500/30 border-zinc-500 hover:bg-zinc-500/40';
        case 'operator':
          return 'bg-purple-500/30 border-purple-500';
      }
    }
    if (isSequencePattern(pattern)) {
      return 'bg-emerald-500/30 border-emerald-500 hover:bg-emerald-500/40';
    }
    return 'bg-violet-500/30 border-violet-500 hover:bg-violet-500/40';
  };

  const getIcon = () => {
    if (isAtomPattern(pattern)) {
      switch (pattern.atomType) {
        case 'hit':
          return (
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          );
        case 'note':
          return (
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
          );
        case 'rest':
          return (
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          );
      }
    }
    return null;
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={`px-2 py-1.5 rounded border cursor-grab active:cursor-grabbing transition-colors ${getColor()}`}
    >
      <div className="flex items-center gap-1.5">
        <span className="text-white/70">{getIcon()}</span>
        <span className="text-xs text-white font-medium truncate">{pattern.name}</span>
      </div>
      <div className="text-[10px] text-white/50 mt-0.5">{pattern.length}b</div>
    </div>
  );
}

// Level section in the palette
function LevelSection({ levelNumber, patterns }: { levelNumber: number; patterns: Pattern[] }) {
  if (patterns.length === 0) return null;

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-medium text-zinc-400">Level {levelNumber}</span>
        <div className="flex-1 h-px bg-zinc-700" />
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {patterns.map((pattern) => (
          <PaletteItem key={pattern.id} pattern={pattern} />
        ))}
      </div>
    </div>
  );
}

export function DetailPanel() {
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const levels = usePatternStore((state) => state.levels);

  const selectedLevel = levels.find((l) => l.id === selection.selectedLevelId);
  const selectedPattern = selection.selectedPatternId
    ? patterns[selection.selectedPatternId]
    : null;

  // Get patterns from lower levels, grouped by level (highest first)
  const lowerLevelPatterns = useMemo(() => {
    if (!selectedLevel) return [];

    const result: { levelNumber: number; patterns: Pattern[] }[] = [];

    // Go from (selectedLevel - 1) down to 1 (skip 0 which is operators)
    for (let level = selectedLevel.number - 1; level >= 1; level--) {
      const patternsAtLevel = Object.values(patterns).filter(
        (p) => p.level === level && !(isAtomPattern(p) && p.atomType === 'operator')
      );
      if (patternsAtLevel.length > 0) {
        result.push({ levelNumber: level, patterns: patternsAtLevel });
      }
    }

    return result;
  }, [selectedLevel, patterns]);

  // If viewing level 1, show instructions
  const isAtomLevel = selectedLevel?.number === 1;

  // If no level selected or viewing level 0
  if (!selectedLevel || selectedLevel.number === 0) {
    return (
      <div className="w-64 bg-zinc-900 border-l border-zinc-700 p-4">
        <div className="h-full flex items-center justify-center text-zinc-500 text-sm text-center">
          <div>
            <p className="mb-2">Pattern Palette</p>
            <p className="text-xs">Select a level to see available patterns</p>
          </div>
        </div>
      </div>
    );
  }

  // If viewing level 1 (atoms), no palette needed
  if (isAtomLevel) {
    return (
      <div className="w-64 bg-zinc-900 border-l border-zinc-700 p-4">
        <h3 className="text-sm font-medium text-zinc-300 mb-3">Building Blocks</h3>
        <div className="text-xs text-zinc-500 space-y-3">
          <div className="flex items-start gap-2">
            <div className="w-4 h-4 rounded bg-orange-500/30 border border-orange-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-zinc-400 font-medium">Hit</p>
              <p>A drum/percussion strike</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-4 h-4 rounded bg-blue-500/30 border border-blue-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-zinc-400 font-medium">Note</p>
              <p>A melodic note with pitch</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-4 h-4 rounded bg-zinc-500/30 border border-zinc-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-zinc-400 font-medium">Rest</p>
              <p>A silence of specified duration</p>
            </div>
          </div>
        </div>
        <div className="mt-6 pt-4 border-t border-zinc-700">
          <p className="text-xs text-zinc-500">
            Create atoms here, then go to Level 2 to compose them into sequences.
          </p>
        </div>
      </div>
    );
  }

  // Level 2+: Show palette of lower level patterns
  return (
    <div className="w-64 bg-zinc-900 border-l border-zinc-700 flex flex-col">
      <div className="p-4 border-b border-zinc-700">
        <h3 className="text-sm font-medium text-zinc-300">Pattern Palette</h3>
        <p className="text-xs text-zinc-500 mt-1">
          Drag patterns into your sequence
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {lowerLevelPatterns.length === 0 ? (
          <div className="text-center text-zinc-500 text-xs py-8">
            <p className="mb-2">No patterns available</p>
            <p>Create patterns at lower levels first</p>
          </div>
        ) : (
          lowerLevelPatterns.map(({ levelNumber, patterns: levelPatterns }) => (
            <LevelSection key={levelNumber} levelNumber={levelNumber} patterns={levelPatterns} />
          ))
        )}
      </div>

      {/* Current selection info */}
      {selectedPattern && isSequencePattern(selectedPattern) && (
        <div className="p-4 border-t border-zinc-700 bg-zinc-800/50">
          <p className="text-xs text-zinc-400">
            Editing: <span className="text-white">{selectedPattern.name}</span>
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {selectedPattern.children.length} items, {selectedPattern.length} beats
          </p>
        </div>
      )}
    </div>
  );
}
