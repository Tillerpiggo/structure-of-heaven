'use client';

import { usePatternStore } from '@/lib/store';
import { isAtomPattern, isSequencePattern, Pattern } from '@/lib/types';
import { useMemo, useCallback, useState } from 'react';
import { PatternBlock } from './PatternBlock';
import { audioEngine } from '@/lib/audioEngine';

// Draggable palette item using native drag
function PaletteItem({
  pattern,
  patterns,
  onPlay,
}: {
  pattern: Pattern;
  patterns: Record<string, Pattern>;
  onPlay: (patternId: string) => void;
}) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('patternId', pattern.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="cursor-grab active:cursor-grabbing w-fit"
    >
      <PatternBlock
        pattern={pattern}
        patterns={patterns}
        showLabel={true}
        size="small"
        onPlay={() => onPlay(pattern.id)}
      />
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
  const transport = usePatternStore((state) => state.transport);
  const compilePattern = usePatternStore((state) => state.compilePattern);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);

  const [audioInitialized, setAudioInitialized] = useState(false);

  const selectedLevel = levels.find((l) => l.id === selection.selectedLevelId);

  // Play a specific pattern
  const handlePlayPattern = useCallback(async (patternId: string) => {
    // Initialize audio if needed
    if (!audioInitialized) {
      await audioEngine.initialize();
      audioEngine.setBpm(transport.bpm);
      audioEngine.setCurrentBeatCallback(setCurrentBeat);
      setAudioInitialized(true);
    }

    const pattern = patterns[patternId];
    if (!pattern) return;

    const events = compilePattern(patternId);
    audioEngine.scheduleEvents(events, pattern.length, true);
    audioEngine.play();
    setPlaying(true);
  }, [audioInitialized, transport.bpm, patterns, compilePattern, setPlaying, setCurrentBeat]);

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

  // Flatten all patterns for the droppable
  const allPalettePatterns = useMemo(() => {
    const result: Pattern[] = [];
    for (const group of groupedPatterns.levels) {
      result.push(...group.patterns);
    }
    result.push(...groupedPatterns.primitives);
    return result;
  }, [groupedPatterns]);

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
                <div className="flex flex-col gap-2">
                  {levelPatterns.map((pattern) => (
                    <PaletteItem key={pattern.id} pattern={pattern} patterns={patterns} onPlay={handlePlayPattern} />
                  ))}
                </div>
              </div>
            ))}

            {/* Primitives section at bottom */}
            {groupedPatterns.primitives.length > 0 && (
              <div>
                <SectionHeader title="Primitives" />
                <div className="flex flex-col gap-2">
                  {groupedPatterns.primitives.map((pattern) => (
                    <PaletteItem key={pattern.id} pattern={pattern} patterns={patterns} onPlay={handlePlayPattern} />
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
          Drag patterns into the containers on the left to build sequences.
        </p>
      </div>
    </div>
  );
}
