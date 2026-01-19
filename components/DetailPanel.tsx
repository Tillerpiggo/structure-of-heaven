'use client';

import { usePatternStore } from '@/lib/store';
import { isAtomPattern, isSequencePattern, Pattern } from '@/lib/types';
import { useMemo } from 'react';
import { PatternBlock } from './PatternBlock';
import { getLevelColors } from '@/lib/levelColors';

// Draggable palette item using native drag
function PaletteItem({
  pattern,
  patterns,
}: {
  pattern: Pattern;
  patterns: Record<string, Pattern>;
}) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('patternId', pattern.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="cursor-grab active:cursor-grabbing w-fit transition-transform duration-150 hover:scale-[1.02]"
    >
      <PatternBlock
        pattern={pattern}
        patterns={patterns}
        showLabel={true}
        size="small"
      />
    </div>
  );
}

// Section header in the palette
function SectionHeader({ title, levelNumber }: { title: string; levelNumber?: number }) {
  const colors = getLevelColors(levelNumber ?? 0);

  return (
    <div className="flex items-center gap-2 mb-2 mt-4 first:mt-0">
      <span
        className="text-xs font-medium"
        style={{ color: levelNumber !== undefined ? colors.textMuted : 'rgba(140, 160, 200, 0.5)' }}
      >
        {title}
      </span>
      <div
        className="flex-1 h-px"
        style={{ background: levelNumber !== undefined ? colors.border : 'rgba(100, 140, 200, 0.15)' }}
      />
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
      <div
        className="w-64 p-4"
        style={{
          background: 'linear-gradient(to bottom, #141b29, #121925)',
          borderLeft: '1px solid rgba(100, 140, 200, 0.1)',
        }}
      >
        <div className="h-full flex items-center justify-center text-sm text-center">
          <div style={{ color: 'rgba(140, 160, 200, 0.5)' }}>
            <p className="mb-2">Pattern Palette</p>
            <p className="text-xs">Select a level to see available patterns</p>
          </div>
        </div>
      </div>
    );
  }

  const hasPatterns = groupedPatterns.levels.length > 0 || groupedPatterns.primitives.length > 0;

  return (
    <div
      className="w-64 flex flex-col"
      style={{
        background: 'linear-gradient(to bottom, #0a0f18, #080c14)',
        borderLeft: '1px solid rgba(100, 140, 200, 0.1)',
      }}
    >
      <div className="p-4" style={{ borderBottom: '1px solid rgba(100, 140, 200, 0.1)' }}>
        <h3 className="text-sm font-medium" style={{ color: 'rgba(200, 215, 240, 0.9)' }}>Pattern Palette</h3>
        <p className="text-xs mt-1" style={{ color: 'rgba(140, 160, 200, 0.5)' }}>
          Drag patterns into containers
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {!hasPatterns ? (
          <div className="text-center text-xs py-8" style={{ color: 'rgba(140, 160, 200, 0.4)' }}>
            <p className="mb-2">No patterns available</p>
            <p>Primitives will appear here</p>
          </div>
        ) : (
          <>
            {/* User-created patterns from lower levels (descending order) */}
            {groupedPatterns.levels.map(({ levelNumber, levelName, patterns: levelPatterns }) => (
              <div key={levelNumber}>
                <SectionHeader title={levelName} levelNumber={levelNumber} />
                <div className="flex flex-col gap-2">
                  {levelPatterns.map((pattern) => (
                    <PaletteItem key={pattern.id} pattern={pattern} patterns={patterns} />
                  ))}
                </div>
              </div>
            ))}

            {/* Primitives section at bottom */}
            {groupedPatterns.primitives.length > 0 && (
              <div>
                <SectionHeader title="Primitives" levelNumber={0} />
                <div className="flex flex-col gap-2">
                  {groupedPatterns.primitives.map((pattern) => (
                    <PaletteItem key={pattern.id} pattern={pattern} patterns={patterns} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Help text at bottom */}
      <div className="p-4" style={{ borderTop: '1px solid rgba(100, 140, 200, 0.08)', background: 'rgba(20, 30, 50, 0.2)' }}>
        <p className="text-xs" style={{ color: 'rgba(140, 160, 200, 0.4)' }}>
          Drag patterns into the containers on the left to build sequences.
        </p>
      </div>
    </div>
  );
}
