'use client';

import { usePatternStore, PRIMITIVE_BEAT_ID, PRIMITIVE_REST_ID } from '@/lib/store';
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
      return pattern.atomType === 'beat'
        ? 'bg-orange-500/30 border-orange-500 hover:bg-orange-500/40'
        : 'bg-zinc-500/30 border-zinc-500 hover:bg-zinc-500/40';
    }
    if (isSequencePattern(pattern)) {
      return 'bg-emerald-500/30 border-emerald-500 hover:bg-emerald-500/40';
    }
    return 'bg-violet-500/30 border-violet-500 hover:bg-violet-500/40';
  };

  const getIcon = () => {
    if (isAtomPattern(pattern)) {
      if (pattern.atomType === 'beat') {
        return (
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        );
      }
      // Rest
      return (
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    }
    // Sequence pattern
    return (
      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
        <rect x="3" y="8" width="4" height="8" rx="1" />
        <rect x="10" y="8" width="4" height="8" rx="1" />
        <rect x="17" y="8" width="4" height="8" rx="1" />
      </svg>
    );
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

// Section header in the palette
function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 mb-2 mt-4 first:mt-0">
      <span className="text-xs font-medium text-zinc-400">{title}</span>
      <div className="flex-1 h-px bg-zinc-700" />
    </div>
  );
}

export function DetailPanel() {
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const levels = usePatternStore((state) => state.levels);

  const selectedLevel = levels.find((l) => l.id === selection.selectedLevelId);

  // Get patterns from lower levels, grouped by level (highest first), then primitives at bottom
  const groupedPatterns = useMemo(() => {
    if (!selectedLevel || selectedLevel.number === 0) return { levels: [], primitives: [] };

    const levelGroups: { levelNumber: number; levelName: string; patterns: Pattern[] }[] = [];

    // Go from (selectedLevel - 1) down to 1 (user-created levels)
    for (let level = selectedLevel.number - 1; level >= 1; level--) {
      const levelInfo = levels.find(l => l.number === level);
      const patternsAtLevel = Object.values(patterns).filter(
        (p) => p.level === level && isSequencePattern(p)
      );
      if (patternsAtLevel.length > 0) {
        levelGroups.push({
          levelNumber: level,
          levelName: levelInfo?.name || `Level ${level}`,
          patterns: patternsAtLevel
        });
      }
    }

    // Primitives (Level 0) - always available
    const primitives = Object.values(patterns).filter(
      (p) => p.level === 0 && isAtomPattern(p)
    );

    return { levels: levelGroups, primitives };
  }, [selectedLevel, patterns, levels]);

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

  const hasPatterns = groupedPatterns.levels.length > 0 || groupedPatterns.primitives.length > 0;

  return (
    <div className="w-64 bg-zinc-900 border-l border-zinc-700 flex flex-col">
      <div className="p-4 border-b border-zinc-700">
        <h3 className="text-sm font-medium text-zinc-300">Pattern Palette</h3>
        <p className="text-xs text-zinc-500 mt-1">
          Drag patterns into containers
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {!hasPatterns ? (
          <div className="text-center text-zinc-500 text-xs py-8">
            <p className="mb-2">No patterns available</p>
            <p>Primitives will appear here</p>
          </div>
        ) : (
          <>
            {/* User-created patterns from lower levels (descending order) */}
            {groupedPatterns.levels.map(({ levelNumber, levelName, patterns: levelPatterns }) => (
              <div key={levelNumber}>
                <SectionHeader title={levelName} />
                <div className="grid grid-cols-1 gap-1.5">
                  {levelPatterns.map((pattern) => (
                    <PaletteItem key={pattern.id} pattern={pattern} />
                  ))}
                </div>
              </div>
            ))}

            {/* Primitives section at bottom */}
            {groupedPatterns.primitives.length > 0 && (
              <div>
                <SectionHeader title="Primitives" />
                <div className="grid grid-cols-2 gap-1.5">
                  {groupedPatterns.primitives.map((pattern) => (
                    <PaletteItem key={pattern.id} pattern={pattern} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Help text at bottom */}
      <div className="p-4 border-t border-zinc-700 bg-zinc-800/30">
        <p className="text-xs text-zinc-500">
          Drag patterns from here into the containers on the left to build sequences.
        </p>
      </div>
    </div>
  );
}
